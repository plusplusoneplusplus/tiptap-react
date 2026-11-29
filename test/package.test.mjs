import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { checkPackage } from '../scripts/check-package.mjs';

const manifest = {
    name: '@plusplusoneplusplus/tiptap-react', version: '0.1.0',
    main: 'dist/index.js', types: 'dist/index.d.ts',
    exports: { '.': { types: './dist/index.d.ts', import: './dist/index.js' }, './styles.css': './dist/styles.css' },
    peerDependencies: { '@tiptap/core': '^3.31.3' },
};
const files = ['package.json', 'LICENSE', 'README.md', 'dist/index.js', 'dist/index.d.ts', 'dist/styles.css'];
const archive = { name: manifest.name, version: manifest.version, files: files.map(path => ({ path })) };

test('package checks enforce exported files, CSS, documentation, and archive identity', () => {
    checkPackage(manifest, archive);
    for (const missing of files) {
        assert.throws(() => checkPackage(manifest, { ...archive, files: archive.files.filter(file => file.path !== missing) }));
    }
    assert.throws(() => checkPackage(manifest, { ...archive, version: '0.2.0' }), /version must match/);
});

test('package checks exclude sources, tests, dependencies, and dangling maps', () => {
    for (const path of ['src/index.ts', 'test/fixture.json', 'node_modules/react/index.js', 'secret.env', 'dist/index.js.map']) {
        assert.throws(() => checkPackage(manifest, { ...archive, files: [...archive.files, { path }] }));
    }
});

test('consumer dependencies reject Git, sibling paths, and workspace protocols', () => {
    for (const field of ['dependencies', 'optionalDependencies', 'peerDependencies']) {
        for (const spec of ['file:../kit', 'link:../kit', 'workspace:*', '../kit', '/tmp/kit', 'C:\\kit',
            'git+https://github.com/owner/kit.git', 'github:owner/kit', 'owner/kit', 'https://example.invalid/kit.tgz']) {
            assert.throws(() => checkPackage({ ...manifest, [field]: { kit: spec } }, archive), /must resolve from npm/);
        }
    }
});

test('clean builds remove obsolete files and maps, preserve declarations, and copy CSS', () => {
    const directory = fileURLToPath(new URL('../', import.meta.url));
    const stale = new URL('../dist/release-stale-test.js', import.meta.url);
    const map = new URL('../dist/release-stale-test.js.map', import.meta.url);
    writeFileSync(stale, 'export const obsolete = true;\n');
    writeFileSync(map, '{}\n');
    try {
        const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
        execFileSync(npm, ['run', 'build'], { cwd: directory, stdio: 'pipe', shell: process.platform === 'win32' });
        assert(!existsSync(stale));
        assert(!existsSync(map));
        assert(existsSync(new URL('../dist/index.js', import.meta.url)));
        assert(existsSync(new URL('../dist/index.d.ts', import.meta.url)));
        assert.equal(readFileSync(new URL('../dist/styles.css', import.meta.url), 'utf8'),
            readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8'));
    } finally {
        rmSync(stale, { force: true });
        rmSync(map, { force: true });
    }
});
