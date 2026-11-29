import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import yaml from 'js-yaml';
import { checkRegistry, parseVersion, readRegistry, validateKit, validateRelease, verifyArtifact } from '../scripts/release.mjs';

const repository = 'plusplusoneplusplus/tiptap-react';
const manifest = { ...JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')), version: '0.1.0' };
const bytes = Buffer.from('validated tarball');
const artifact = {
    name: manifest.name, version: manifest.version, filename: 'tiptap-react-0.1.0.tgz',
    sha: 'abc123', integrity: `sha512-${createHash('sha512').update(bytes).digest('base64')}`,
};

test('tags match package versions and select stable or prerelease dist-tags', () => {
    assert.equal(validateRelease('v0.1.0', manifest, repository), 'latest');
    for (const suffix of ['alpha.0', 'beta.1', 'rc.2']) {
        const version = `0.2.0-${suffix}`;
        assert.equal(validateRelease(`v${version}`, { ...manifest, version }, repository), 'next');
    }
    assert.throws(() => validateRelease('v0.2.0', manifest, repository), /exactly match/);
    for (const version of ['01.0.0', '0.1', '0.1.0-beta.01', '0.1.0+build', '0.1.0;echo bad', '../main']) {
        assert.throws(() => parseVersion(version), /Invalid release version/);
    }
});

test('release identity rejects forks, private packages, and other registries', () => {
    assert.throws(() => validateRelease('v0.1.0', manifest, 'someone/tiptap-react'), /restricted/);
    for (const change of [
        { name: '@someone/tiptap-react' }, { private: true }, { license: 'UNLICENSED' },
        { repository: { url: 'https://github.com/someone/tiptap-react.git' } },
        { publishConfig: { access: 'restricted', registry: 'https://registry.npmjs.org' } },
        { publishConfig: { access: 'public', registry: 'https://npm.pkg.github.com' } },
    ]) assert.throws(() => validateRelease('v0.1.0', { ...manifest, ...change }, repository));
});

test('Kit must be pinned to a published npm version compatible with the peer range', () => {
    const fixture = { peerDependencies: { '@plusplusoneplusplus/tiptap-kit': '^0.1.0' },
        devDependencies: { '@plusplusoneplusplus/tiptap-kit': '0.1.0' } };
    validateKit(fixture, '0.1.0');
    validateKit(fixture, ['0.1.0', '0.1.1']);
    assert.throws(() => validateKit(fixture, []), /must be published/);
    assert.throws(() => validateKit(fixture, ['0.2.0']), /satisfy/);
    assert.throws(() => validateKit({ ...fixture, peerDependencies: {} }, ['0.1.0']), /remain a peer/);
    for (const spec of ['git+https://github.com/owner/kit', 'file:../kit', '^0.1.0']) {
        assert.throws(() => validateKit({ ...fixture, devDependencies: { '@plusplusoneplusplus/tiptap-kit': spec } }, ['0.1.0']));
    }
});

test('registry retries require matching bytes and cannot move latest backwards', () => {
    assert.equal(checkRegistry(manifest, artifact, null), false);
    assert.equal(checkRegistry(manifest, artifact, { 'dist-tags': { latest: '0.0.9' }, versions: {} }), false);
    const metadata = { 'dist-tags': { latest: '0.1.0' },
        versions: { '0.1.0': { dist: { integrity: artifact.integrity } } } };
    assert.equal(checkRegistry(manifest, artifact, metadata), true);
    assert.throws(() => checkRegistry(manifest, { ...artifact, integrity: 'different' }, metadata), /different archive bytes/);
    for (const latest of ['0.1.1', '0.2.0', '1.0.0']) {
        assert.throws(() => checkRegistry(manifest, artifact, { 'dist-tags': { latest } }), /backwards/);
    }
    assert.equal(checkRegistry({ ...manifest, version: '0.2.0-beta.1' }, artifact,
        { 'dist-tags': { latest: '1.0.0' }, versions: {} }), false);
});

test('archives must match validated bytes, commits, package identity, and safe paths', () => {
    verifyArtifact(manifest, artifact, bytes, 'abc123');
    assert.throws(() => verifyArtifact(manifest, artifact, Buffer.from('changed'), 'abc123'), /integrity mismatch/);
    assert.throws(() => verifyArtifact(manifest, artifact, bytes, 'other'), /validated release commit/);
    for (const filename of ['../archive.tgz', '/archive.tgz', '--help.tgz', 'archive.zip']) {
        assert.throws(() => verifyArtifact(manifest, { ...artifact, filename }, bytes, 'abc123'), /filename/);
    }
    assert.throws(() => verifyArtifact(manifest, { ...artifact, version: '0.2.0' }, bytes, 'abc123'), /version/);
});

test('only HTTP 404 means missing; registry errors remain failures', async () => {
    assert.equal(await readRegistry(async () => ({ status: 404 })), null);
    for (const status of [403, 503]) {
        await assert.rejects(readRegistry(async () => ({ status, ok: false })), new RegExp(`HTTP ${status}`));
    }
    await assert.rejects(readRegistry(async () => { throw new Error('network failed'); }), /network failed/);
    const metadata = { name: manifest.name, versions: {}, 'dist-tags': {} };
    assert.deepEqual(await readRegistry(async () => ({ ok: true, json: async () => metadata })), metadata);
    await assert.rejects(readRegistry(async () => ({ ok: true, json: async () => ({ name: 'wrong' }) })), /Unexpected registry package/);
});

test('workflow gates publication behind validation and limits OIDC to publishing', () => {
    const workflow = yaml.load(readFileSync(new URL('../.github/workflows/publish.yml', import.meta.url), 'utf8'));
    assert.equal(workflow.on.workflow_dispatch.inputs.publish.default, false);
    assert.equal(workflow.on.pull_request, undefined);
    assert.deepEqual(workflow.permissions, { contents: 'read' });
    assert.deepEqual(workflow.jobs.publish.needs, ['preflight', 'validate']);
    assert.equal(workflow.jobs.publish.environment, 'npm');
    assert.equal(workflow.jobs.publish.permissions['id-token'], 'write');
    assert.equal(workflow.jobs.validate.with.ref, '${{ needs.preflight.outputs.sha }}');
    assert.equal(workflow.concurrency['cancel-in-progress'], false);
    const publish = workflow.jobs.publish.steps.find(step => step.run?.startsWith('npm publish'));
    assert.match(publish.run, /"\$ARCHIVE".*--ignore-scripts.*--access public.*--tag "\$DIST_TAG"/);
    assert.equal(publish.env.NODE_AUTH_TOKEN, undefined);
    assert.equal(publish.if, "steps.registry.outputs.exists == 'false'");
    const ci = yaml.load(readFileSync(new URL('../.github/workflows/ci.yml', import.meta.url), 'utf8'));
    const commands = ci.jobs.validate.steps.map(step => step.run).filter(Boolean);
    assert(commands.indexOf('npm run check:consumer') > commands.indexOf('npm run pack:release'));
    assert(!commands.some(command => command.includes('git config')));
});
