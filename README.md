# Tiptap React

A reusable React editor shell, formatting toolbar, table-of-contents panel, and
node views built on [Tiptap Kit](https://github.com/plusplusoneplusplus/tiptap-kit).
It has no dependency on CoC.

The editor includes headings, task lists, links, resizable tables, cell colors,
column wrapping, text formatting, indentation, and find/replace. Optional node
views add resizable images, code blocks with a language picker, math, and Mermaid.

## Install

```sh
npm install @plusplusoneplusplus/tiptap-kit @plusplusoneplusplus/tiptap-react
```

Needs an ESM-capable browser bundler, and React 18.3.1 or 19. Tiptap is a peer
dependency; keep all `@tiptap/*` packages on one compatible version (tested with
3.31.3).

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
| `/toolbar` | Formatting controls, `SelectionToolbar`, table controls, find/replace, dropdowns |
| `/toc` | `TocPanel` |
| `/image` | `ResizableImage` |
| `/code-block` | `CodeBlock`, language list, `codeLowlight` |
| `/math` | `MathInline`, `MathDisplay` |
| `/mermaid` | `MermaidBlock` |
| `/styles.css` | Shared editor and node-view CSS |

The editor shell does not render the toolbar or TOC automatically. Compose the
exported controls around it and pass them the editor instance.

`SelectionToolbar` floats above selected text with bold, italic, strikethrough, code
and link. Its children are the host's own actions:

```tsx
<SelectionToolbar editor={editor}>
  <SelectionToolbarButton label="Ask AI" onSelect={askAboutSelection}>Ask AI</SelectionToolbarButton>
</SelectionToolbar>
```

If the editor sits under CSS `zoom`, pass `appendTo` with a positioned element outside
the zoomed one.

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

```sh
npm ci                   # also builds
npm run test:run
npm run test:release     # release guards and package rules
npm run check:package    # exported files and docs
npm run pack:release     # writes the archive
npm run check:consumer   # installs that archive in a temporary project and checks it
```

CI runs all of these on Linux, macOS and Windows with Node.js 24, and `main` requires all three.

## Releasing

Each Tiptap package is versioned on its own. Until 1.0, a minor bump may break the API, and `^0.1.0` does not accept `0.2.0`. When a new Kit version is needed, publish Kit first and update the Kit version and peer range here.

1. Merge a PR that bumps `package.json`, `package-lock.json` and [CHANGELOG.md](CHANGELOG.md).
2. Tag that commit on `main` with `v<version>` and push the tag. Stable versions get the `latest` dist-tag; `-alpha.n`, `-beta.n` and `-rc.n` get `next`.
3. The `Publish` workflow validates the tag on all platforms, waits for approval in the `npm` environment, and publishes the checked archive with npm trusted publishing (no token).

To validate without publishing, run `Publish` by hand on an existing tag. Set `publish` to true to retry a failed publish. npm versions can't be overwritten, so check the registry before retrying.

## License

MIT. See [LICENSE](LICENSE).
