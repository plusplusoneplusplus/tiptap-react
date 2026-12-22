import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Editor } from '@tiptap/react';
import { createRichEditorExtensions } from '../src/editor/index.js';
import { SelectionToolbar, SelectionToolbarButton, canFormatSelection } from '../src/toolbar/index.js';

let editor: Editor;

beforeAll(() => {
    // jsdom has no text layout; the menu only needs a rectangle to sit next to.
    Range.prototype.getClientRects = () => [new DOMRect(0, 0, 10, 10)] as unknown as DOMRectList;
    Range.prototype.getBoundingClientRect = () => new DOMRect(0, 0, 10, 10);
});

beforeEach(() => {
    const host = document.body.appendChild(document.createElement('div'));
    editor = new Editor({
        element: host,
        extensions: createRichEditorExtensions(),
        content: '<p>Hello world</p><p><a href="https://example.com/a">linked text</a></p><pre><code>let a = 1</code></pre>',
    });
});

afterEach(() => {
    cleanup();
    editor.destroy();
    document.body.replaceChildren();
    vi.restoreAllMocks();
});

async function select(from: number, to: number) {
    act(() => { editor.chain().focus().setTextSelection({ from, to }).run(); });
    return screen.findByRole('toolbar', { name: 'Format selection' });
}

describe('SelectionToolbar', () => {
    it('appears on selected text and goes away when the selection collapses', async () => {
        render(<SelectionToolbar editor={editor} />);
        expect(screen.queryByRole('toolbar')).toBeNull();
        await select(1, 6);
        act(() => { editor.commands.setTextSelection(1); });
        await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    });

    it('formats the selection, shows the pressed state and keeps the text selected', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(1, 6);
        fireEvent.click(screen.getByRole('button', { name: 'Bold' }));
        expect(editor.getHTML()).toContain('<strong>Hello</strong> world');
        expect(screen.getByRole('button', { name: 'Bold' })).toHaveAttribute('aria-pressed', 'true');
        expect(editor.state.selection.to - editor.state.selection.from).toBe(5);
    });

    it('adds a link from the inline form', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(7, 12);
        fireEvent.click(screen.getByRole('button', { name: 'Link' }));
        const input = screen.getByRole('textbox', { name: 'Link URL' });
        fireEvent.change(input, { target: { value: ' ./notes.md ' } });
        fireEvent.submit(input);
        expect(editor.getHTML()).toMatch(/<a[^>]*href="\.\/notes\.md"[^>]*>world<\/a>/);
        expect(screen.queryByRole('textbox', { name: 'Link URL' })).toBeNull();
    });

    it('rejects an unsafe link and leaves the document alone', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(7, 12);
        const before = editor.getHTML();
        fireEvent.click(screen.getByRole('button', { name: 'Link' }));
        const input = screen.getByRole('textbox', { name: 'Link URL' });
        fireEvent.change(input, { target: { value: 'javascript:alert(1)' } });
        fireEvent.submit(input);
        expect(input).toHaveAttribute('aria-invalid', 'true');
        expect(editor.getHTML()).toBe(before);
    });

    it('edits and removes the whole link when only part of it is selected', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(15, 18);
        fireEvent.click(screen.getByRole('button', { name: 'Edit link' }));
        const input = screen.getByRole('textbox', { name: 'Link URL' });
        expect(input).toHaveValue('https://example.com/a');
        fireEvent.change(input, { target: { value: 'https://example.com/b' } });
        fireEvent.submit(input);
        expect(editor.getHTML()).toMatch(/href="https:\/\/example\.com\/b"[^>]*>linked text<\/a>/);

        await select(15, 18);
        fireEvent.click(screen.getByRole('button', { name: 'Edit link' }));
        fireEvent.click(screen.getByRole('button', { name: 'Remove' }));
        expect(editor.getHTML()).toContain('<p>linked text</p>');
    });

    it('closes the link form on Escape without changing the link', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(1, 6);
        const before = editor.getHTML();
        fireEvent.click(screen.getByRole('button', { name: 'Link' }));
        fireEvent.keyDown(screen.getByRole('textbox', { name: 'Link URL' }), { key: 'Escape' });
        expect(screen.getByRole('button', { name: 'Bold' })).toBeInTheDocument();
        expect(editor.getHTML()).toBe(before);
    });

    it('closes when focus leaves the editor after a button was used', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(1, 6);
        const bold = screen.getByRole('button', { name: 'Bold' });
        fireEvent.mouseDown(bold);
        fireEvent.click(bold);
        act(() => { editor.view.dom.blur(); });
        await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    });

    it('closes when focus leaves the link form', async () => {
        render(<SelectionToolbar editor={editor} />);
        await select(1, 6);
        fireEvent.click(screen.getByRole('button', { name: 'Link' }));
        act(() => { screen.getByRole('textbox', { name: 'Link URL' }).blur(); });
        await waitFor(() => expect(screen.queryByRole('toolbar')).toBeNull());
    });

    it('is placed in the element the host names', async () => {
        const host = document.body.appendChild(document.createElement('div'));
        render(<SelectionToolbar editor={editor} appendTo={() => host} />);
        expect(host).toContainElement(await select(1, 6));
    });

    it('renders host actions after the formatting buttons', async () => {
        const onAsk = vi.fn();
        render(
            <SelectionToolbar editor={editor}>
                <SelectionToolbarButton label="Ask AI" onSelect={onAsk}>Ask</SelectionToolbarButton>
            </SelectionToolbar>,
        );
        await select(1, 6);
        const buttons = screen.getAllByRole('button');
        expect(buttons.at(-1)).toHaveAccessibleName('Ask AI');
        fireEvent.click(buttons.at(-1)!);
        expect(onAsk).toHaveBeenCalledOnce();
    });
});

describe('canFormatSelection', () => {
    it('is false for code blocks, whole nodes, blank text and read-only editors', () => {
        editor.commands.setTextSelection({ from: 1, to: 6 });
        expect(canFormatSelection(editor)).toBe(true);
        editor.commands.setTextSelection({ from: 6, to: 7 });
        expect(canFormatSelection(editor)).toBe(false);
        editor.commands.setTextSelection({ from: 28, to: 31 });
        expect(editor.isActive('codeBlock')).toBe(true);
        expect(canFormatSelection(editor)).toBe(false);
        editor.commands.setNodeSelection(0);
        expect(canFormatSelection(editor)).toBe(false);
        editor.commands.setTextSelection({ from: 1, to: 6 });
        editor.setEditable(false);
        expect(canFormatSelection(editor)).toBe(false);
    });
});
