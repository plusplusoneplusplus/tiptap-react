import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { build } from 'esbuild';
import { verifyArtifact } from './release.mjs';

const manifest = JSON.parse(readFileSync('package.json', 'utf8'));
const artifact = JSON.parse(readFileSync('package-artifact.json', 'utf8'));
assert.match(artifact.filename, /^[a-zA-Z0-9][a-zA-Z0-9_.-]*\.tgz$/, 'Invalid archive filename');
const tarball = resolve(artifact.filename);
const sha = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
verifyArtifact(manifest, artifact, readFileSync(tarball), sha);
const npm = process.platform === 'win32' ? 'npm.cmd' : 'npm';
const tsc = resolve('node_modules/typescript/bin/tsc');
const optionalPeers = Object.keys(manifest.peerDependenciesMeta).filter(name => manifest.peerDependenciesMeta[name].optional);
const optionalSubpaths = new Set(['./math', './code-block']);

function install(directory, packages) {
    execFileSync(npm, ['install', '--ignore-scripts', '--no-audit', '--no-fund',
        '--registry=https://registry.npmjs.org', ...packages], {
        cwd: directory, stdio: 'inherit', shell: process.platform === 'win32',
    });
    execFileSync(npm, ['ls', '--all', '--json'], {
        cwd: directory, stdio: 'pipe', shell: process.platform === 'win32',
    });
}

async function checkImports(directory, subpaths) {
    const source = subpaths.map((subpath, i) => {
        const spec = manifest.name + (subpath === '.' ? '' : subpath.slice(1));
        return subpath === './styles.css' ? `import '${spec}';`
            : `import * as entry${i} from '${spec}';\nconsole.log(Object.keys(entry${i}));`;
    }).join('\n');
    writeFileSync(join(directory, 'consumer.ts'), source);
    execFileSync(process.execPath, [tsc, '--noEmit', '--strict', '--jsx', 'react-jsx',
        '--module', 'ESNext', '--moduleResolution', 'Bundler', '--target', 'ES2020', 'consumer.ts'], {
        cwd: directory, stdio: 'inherit',
    });
    const bundle = await build({
        absWorkingDir: directory, entryPoints: ['consumer.ts'], bundle: true, outfile: 'bundle.js',
        platform: 'browser', format: 'esm', target: 'es2020', write: false,
    });
    assert(bundle.outputFiles.some(file => file.path.endsWith('.css') && file.text.includes('.rich-editor')),
        'Consumer bundle must include the package stylesheet');
}

for (const version of ['18.3.1', '19.0.0']) {
    const directory = mkdtempSync(join(tmpdir(), 'tiptap-react-consumer-'));
    try {
        const dependencies = Object.fromEntries(Object.keys(manifest.peerDependencies)
            .filter(name => !optionalPeers.includes(name))
            .map(name => [name, manifest.devDependencies[name]]));
        Object.assign(dependencies, Object.fromEntries(Object.entries(manifest.devDependencies)
            .filter(([name]) => name.startsWith('@tiptap/') && !optionalPeers.includes(name))));
        dependencies.react = version;
        dependencies['react-dom'] = version;
        const types = version.startsWith('18') ? '^18.3.1' : '^19.0.0';
        writeFileSync(join(directory, 'package.json'), JSON.stringify({
            private: true, type: 'module', dependencies: {
                ...dependencies, [manifest.name]: tarball, '@types/react': types, '@types/react-dom': types,
            },
        }));
        install(directory, []);
        const installed = JSON.parse(readFileSync(join(directory, 'node_modules', manifest.name, 'package.json'), 'utf8'));
        assert.equal(installed.version, manifest.version, 'Consumer must install the packed version');
        const kit = JSON.parse(readFileSync(join(directory, 'node_modules/@plusplusoneplusplus/tiptap-kit/package.json'), 'utf8'));
        assert.equal(kit.version, manifest.devDependencies['@plusplusoneplusplus/tiptap-kit'], 'Consumer must use the pinned npm Kit');
        for (const name of optionalPeers) {
            assert(!existsSync(join(directory, 'node_modules', name)), `Base consumer must not install optional peer ${name}`);
        }
        await checkImports(directory, Object.keys(manifest.exports).filter(subpath => !optionalSubpaths.has(subpath)));
        install(directory, optionalPeers.map(name => `${name}@${manifest.devDependencies[name]}`));
        await checkImports(directory, Object.keys(manifest.exports));
        console.log(`Verified packed consumer imports, browser CSS, and declarations with React ${version}`);
    } finally {
        rmSync(directory, { recursive: true, force: true });
    }
}
