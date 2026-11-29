# Tiptap React

A reusable React editor shell, formatting toolbar, table-of-contents panel, and
node views built on [Tiptap Kit](https://github.com/plusplusoneplusplus/tiptap-kit).
It has no dependency on CoC.

The editor includes headings, task lists, links, resizable tables, cell colors,
column wrapping, text formatting, indentation, and find/replace. Optional node
views add resizable images, code blocks with a language picker, math, and Mermaid.

## Get started

```sh
git clone https://github.com/plusplusoneplusplus/tiptap-react.git
cd tiptap-react
npm ci
```

Kit is published on npm. This repository develops against Kit `0.1.0` from the
registry; no sibling clone or Git dependency is needed for `npm ci`. React is not
published yet. To install its extracted version in a host app:

```sh
npm install '@plusplusoneplusplus/tiptap-kit@^0.1.0' 'git+https://github.com/plusplusoneplusplus/tiptap-react.git#ec303a5'
```

Git installation builds React and requires Node.js 24+, npm, and Git.
Use an ESM-capable browser bundler. React and React DOM support version 18.3.1
or 19. Tiptap is a peer dependency; keep all host `@tiptap/*` packages on one
compatible version. This repository tests with Tiptap 3.31.3 and React 18.3.1.

## Editor example

```tsx
import { RichEditor } from '@plusplusoneplusplus/tiptap-react/editor';
import { ResizableImage } from '@plusplusoneplusplus/tiptap-react/image';
import '@plusplusoneplusplus/tiptap-react/styles.css';

export function Editor() {
  return (
    <RichEditor
      extensions={[ResizableImage]}
      onEditorReady={(editor) => {
        editor.commands.setContent('<p>Hello from Tiptap.</p>');
      }}
      onChange={(editor) => console.log(editor.getHTML())}
    />
  );
}
```

Use `onEditorReady` to load content or connect external controls. The host owns
saving, debouncing, Markdown conversion, and comment persistence. Extension props
are read on mount; remount the editor when changing its extension set. Callbacks
can change without remounting. `readOnly` disables editing.

## UI and styles

| Import | Purpose |
| --- | --- |
| `/editor` | `RichEditor`, `createRichEditorExtensions`, link helpers |
| `/toolbar` | Formatting controls, table controls, find/replace, dropdowns |
| `/toc` | `TocPanel` |
| `/image` | `ResizableImage` |
| `/code-block` | `CodeBlock`, language list, `codeLowlight` |
| `/math` | `MathInline`, `MathDisplay` |
| `/mermaid` | `MermaidBlock` |
| `/styles.css` | Shared editor and node-view CSS |

The editor shell does not render the toolbar or TOC automatically. Compose the
exported controls around it and pass them the editor instance.

Import `styles.css` and keep the `rich-editor` class on the editor root (the
default). `.dark` on an ancestor enables dark styles. Toolbar and TOC controls
also use Tailwind utilities. With Tailwind CSS 3, scan the installed package's
built JavaScript, for example from the host project's root:

```js
export default {
  content: [
    './src/**/*.{js,ts,jsx,tsx}',
    './node_modules/@plusplusoneplusplus/tiptap-react/dist/**/*.js',
  ],
  darkMode: 'class',
};
```

Adjust that path if your package manager hoists dependencies elsewhere. When
developing from this clone, scan `src/**/*.{ts,tsx}` instead.

`/code-block` requires the optional peers `@tiptap/extension-code-block-lowlight`,
`lowlight`, and `highlight.js`. Pass `CodeBlock` via the editor's `codeBlock` prop.
`/math` requires `katex` and the host must import `katex/dist/katex.min.css`.
Both subpaths are excluded from the root exports to avoid loading those peers
when unused. Mermaid loading uses a CDN and requires network access.

## Development

Use Node.js 24 or later and npm. From this repository:

```sh
npm ci
npm run build
npm run test:run
npm run test:release
npm run check:package
npm run pack:release
npm run check:consumer
```

`npm ci` builds through `prepare`. Builds clean `dist/`, emit JavaScript and
declarations without dangling source maps, and copy CSS. `npm run test` starts
Vitest in watch mode. `test:release` checks release guards and package rules.
`check:package` verifies exports, CSS, documentation, and npm dependency
specifications. `pack:release` writes a tarball and `package-artifact.json` with
its integrity and Git commit. `check:consumer` installs that archive outside the
checkout, checks peer resolution, types, browser bundles, and CSS with React
18.3.1 and 19.0.0, with and without optional peers. Host Tiptap packages are
pinned to the same tested version. None of these commands publishes.
`npm pack` remains available and builds through `prepack`.

GitHub Actions runs builds, tests, and packed-consumer checks on Linux, macOS,
and Windows using Node.js 24. Each job uploads its archive and integrity metadata. Pull requests
into `main` require all three platform checks and an up-to-date branch. These
rules also apply to administrators. Reviewer approval is optional.

## Releasing

React versions independently from Kit and Embeds. Update `package.json`,
`package-lock.json`, and [CHANGELOG.md](CHANGELOG.md) in a release PR. Until 1.0,
use minor bumps for breaking APIs: Kit `^0.1.0` does not accept `0.2.0`. When
requiring a new Kit version, publish Kit first, update its exact development
version and peer range, and rerun consumer checks. React and Embeds can release
in either order; neither requires the other.

Configure a GitHub environment named `npm` with required maintainer approval and
release-tag restrictions. Protect `v*` tags from unauthorized creation, updates,
and deletion. The workflow's environment name alone does not configure approval.

For the first publication, confirm npm scope access and account 2FA, run the
Development commands from a clean merged release commit, then authenticate and
publish the checked archive:

```sh
npm login --registry=https://registry.npmjs.org
npm publish ./plusplusoneplusplus-tiptap-react-0.1.0.tgz --ignore-scripts --access public --registry=https://registry.npmjs.org --tag latest
```

The initial local publication has no GitHub Actions provenance. Once the package
exists, configure its npm trusted publisher: GitHub user `plusplusoneplusplus`,
repository `tiptap-react`, workflow filename `publish.yml`, environment `npm`,
and **Allow npm publish**. Configure it near the next actual release; a new trust
configuration must publish successfully within two days or be recreated. After
OIDC succeeds, disallow token publishing and revoke any bootstrap tokens. Normal
releases need no `NPM_TOKEN` secret. If first-version provenance is required, use
a separately approved one-time CI bootstrap; no token fallback is implemented.

Push a version tag matching the merged manifest, such as `v0.1.1`. The `Publish`
workflow checks main ancestry and published Kit compatibility, runs three-platform
CI, waits for environment approval, and publishes the exact checked Ubuntu archive
using Node 24 and npm 11.19.1. Stable releases use `latest`; previews
(`v0.2.0-alpha.1`, `-beta.1`, or `-rc.1`) use `next`. OIDC automatically generates
provenance. A GitHub Release for an existing tag does not trigger publication.

Manual `Publish` runs require an existing tag and default to validation only.
Set `publish` true for a controlled retry. Changed tags, conflicting archive
integrity, and stable releases that would move `latest` backwards fail. An
existing identical version is skipped, but its dist-tag is still verified.
npm versions cannot be overwritten. Inspect registry state before retrying an
uncertain publish; dist-tag repair is a separate maintainer action.

After the initial release, replace the Git installation above with
`npm install @plusplusoneplusplus/tiptap-kit @plusplusoneplusplus/tiptap-react`.
See [npm trusted publishing](https://docs.npmjs.com/trusted-publishers/).

## License

MIT. See [LICENSE](LICENSE).
