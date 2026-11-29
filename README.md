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

These packages are not published to npm yet. The development dependency on Kit
is pinned to a GitHub commit, so this repository builds without a sibling clone.
To install in a host app, supply Kit and this package together:

```sh
npm install 'git+https://github.com/plusplusoneplusplus/tiptap-kit.git#4c92499989e3a1783cbfcdf6ed6d7b94962aec93' 'git+https://github.com/plusplusoneplusplus/tiptap-react.git#ec303a5'
```

Git installation builds the packages and requires Node.js 24+, npm, and Git.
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
npm run check:package
npm pack
```

`npm ci` runs the build through `prepare`. Build output and declarations go to
`dist/`. `npm run test` starts Vitest in watch mode. `check:package` checks that
every exported JavaScript, declaration, and stylesheet is included in the npm
archive, along with the license. `npm pack` creates a local package archive;
it does not publish to npm.

GitHub Actions runs builds, tests, and package checks on Linux, macOS, and
Windows using Node.js 24. Each job uploads its package archive. Pull requests
into `main` require all three platform checks and an up-to-date branch. These
rules also apply to administrators. Reviewer approval is optional.

## License

MIT. See [LICENSE](LICENSE).
