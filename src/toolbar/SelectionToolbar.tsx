import { useEffect, useRef, useState } from 'react';
import type { FormEvent, KeyboardEvent, ReactNode } from 'react';
import type { Editor } from '@tiptap/react';
import { BubbleMenu } from '@tiptap/react/menus';
import type { BubbleMenuProps } from '@tiptap/react/menus';
import { TextSelection } from '@tiptap/pm/state';
import { Sep, TOOLBAR_BUTTON_CLASS } from './ToolbarDropdown.js';
import { ToolbarIcon } from './ToolbarIcon.js';
import { FORMATTING_COMMANDS, isCommandActive, type ToolbarCommandDescriptor } from './formattingCommands.js';
import { useEditorTransactionTick } from './useEditorTransactionTick.js';

/** Commands shown by default, by `FORMATTING_COMMANDS` id. `link` is always last. */
const SELECTION_COMMAND_IDS = ['bold', 'italic', 'strike', 'code'];

export const SELECTION_TOOLBAR_COMMANDS: readonly ToolbarCommandDescriptor[] = SELECTION_COMMAND_IDS
    .flatMap((id) => FORMATTING_COMMANDS.filter((command) => command.id === id));

const PLUGIN_KEY = 'selectionToolbar';

// Module-level so the menu plugin is not reconfigured on every render.
const POSITION: BubbleMenuProps['options'] = { placement: 'top', offset: 8, flip: true, shift: { padding: 8 } };

/**
 * Whether the selection is one the toolbar can format: a non-empty run of text
 * in an editable editor, outside code blocks. Whole-node and table-cell
 * selections have their own controls.
 */
export function canFormatSelection(editor: Editor): boolean {
    const { selection, doc } = editor.state;
    return editor.isEditable
        && selection instanceof TextSelection
        && !selection.empty
        && !editor.isActive('codeBlock')
        && doc.textBetween(selection.from, selection.to, ' ').trim().length > 0;
}

const shouldShow: BubbleMenuProps['shouldShow'] = ({ editor, element, view }) =>
    // The menu checks on a delay, so the editor can be gone by then.
    !view.isDestroyed
    && canFormatSelection(editor as Editor)
    && (view.hasFocus() || element.contains(document.activeElement));

export interface SelectionToolbarProps {
    editor: Editor;
    /** Formatting buttons to show before the link button. */
    commands?: readonly ToolbarCommandDescriptor[];
    /** Host actions, such as "Ask AI" or "Comment", shown after the formatting buttons. */
    children?: ReactNode;
    /**
     * Element to place the toolbar in; by default the editor's parent. It needs
     * to be the toolbar's positioning container. If the editor sits under CSS
     * `zoom`, use an element outside the zoomed one: positions come out wrong inside it.
     */
    appendTo?: BubbleMenuProps['appendTo'];
    className?: string;
}

/** Floating toolbar shown above selected text. */
export function SelectionToolbar({
    editor,
    commands = SELECTION_TOOLBAR_COMMANDS,
    children,
    appendTo,
    className,
}: SelectionToolbarProps) {
    useEditorTransactionTick(editor);
    // null while the buttons show; the URL being typed while the link form shows.
    const [href, setHref] = useState<string | null>(null);
    const [invalid, setInvalid] = useState(false);

    useEffect(() => {
        const reset = () => setHref(null);
        editor.on('selectionUpdate', reset);
        return () => {
            editor.off('selectionUpdate', reset);
        };
    }, [editor]);

    // After a click on one of its buttons the menu ignores the next blur, so a
    // click elsewhere would leave it open. Close it once focus has moved out.
    const menuRef = useRef<HTMLDivElement>(null);
    useEffect(() => {
        const menu = menuRef.current;
        const closeIfLeft = (event: FocusEvent) => {
            const next = event.relatedTarget as Node | null;
            if (editor.isDestroyed || (next && (menu?.contains(next) || editor.view.dom.contains(next)))) return;
            editor.view.dispatch(editor.state.tr.setMeta(PLUGIN_KEY, 'hide'));
        };
        const onBlur = ({ event }: { event: FocusEvent }) => closeIfLeft(event);
        editor.on('blur', onBlur);
        menu?.addEventListener('focusout', closeIfLeft);
        return () => {
            editor.off('blur', onBlur);
            menu?.removeEventListener('focusout', closeIfLeft);
        };
    }, [editor]);

    const linkActive = editor.isActive('link');

    function openLinkForm() {
        setInvalid(false);
        setHref((editor.getAttributes('link').href as string | undefined) ?? '');
    }

    function removeLink() {
        editor.chain().focus().extendMarkRange('link').unsetLink().run();
        setHref(null);
    }

    function submitLink(event: FormEvent) {
        event.preventDefault();
        const url = (href ?? '').trim();
        if (!url) {
            if (linkActive) removeLink();
            else closeLinkForm();
            return;
        }
        const chain = editor.chain().focus();
        // setLink refuses unsafe protocols such as `javascript:`.
        if ((linkActive ? chain.extendMarkRange('link') : chain).setLink({ href: url }).run()) setHref(null);
        else setInvalid(true);
    }

    function closeLinkForm() {
        setHref(null);
        editor.commands.focus();
    }

    function handleFormKeyDown(event: KeyboardEvent) {
        if (event.key !== 'Escape') return;
        event.preventDefault();
        event.stopPropagation();
        closeLinkForm();
    }

    return (
        <BubbleMenu
            editor={editor}
            ref={menuRef}
            pluginKey={PLUGIN_KEY}
            shouldShow={shouldShow}
            options={POSITION}
            appendTo={appendTo}
            role="toolbar"
            aria-label="Format selection"
            data-testid="selection-toolbar"
            style={{ zIndex: 50 }}
            className={
                'flex items-center gap-0.5 p-1 rounded shadow-md border border-[#e0e0e0] dark:border-[#3c3c3c] ' +
                'bg-white dark:bg-[#1e1e1e] text-[#1e1e1e] dark:text-[#cccccc]' + (className ? ' ' + className : '')
            }
        >
            {href === null ? (
                <>
                    {commands.map((command) => (
                        <SelectionToolbarButton
                            key={command.id}
                            label={command.label}
                            active={isCommandActive(editor, command)}
                            onSelect={() => command.run(editor)}
                        >
                            <ToolbarIcon name={command.id} />
                        </SelectionToolbarButton>
                    ))}
                    <SelectionToolbarButton label={linkActive ? 'Edit link' : 'Link'} active={linkActive} onSelect={openLinkForm}>
                        <ToolbarIcon name="link" />
                    </SelectionToolbarButton>
                    {children && <><Sep />{children}</>}
                </>
            ) : (
                <form className="flex items-center gap-1" onSubmit={submitLink} onKeyDown={handleFormKeyDown}>
                    <input
                        autoFocus
                        aria-label="Link URL"
                        aria-invalid={invalid}
                        placeholder="Paste or type a link"
                        value={href}
                        onChange={(event) => { setInvalid(false); setHref(event.target.value); }}
                        className={
                            'h-7 w-56 px-2 rounded border bg-transparent text-xs outline-none ' +
                            (invalid ? 'border-[#d13438]' : 'border-[#e0e0e0] dark:border-[#3c3c3c]')
                        }
                    />
                    <button type="submit" className={TOOLBAR_BUTTON_CLASS + ' px-2'}>Apply</button>
                    {linkActive && (
                        <button type="button" className={TOOLBAR_BUTTON_CLASS + ' px-2'} onClick={removeLink}>Remove</button>
                    )}
                </form>
            )}
        </BubbleMenu>
    );
}

export interface SelectionToolbarButtonProps {
    /** Tooltip and accessible name. */
    label: string;
    onSelect: () => void;
    /** Pressed state, for buttons that toggle something. */
    active?: boolean;
    children: ReactNode;
}

/** A button styled for `SelectionToolbar`. Clicking it keeps the text selected. */
export function SelectionToolbarButton({ label, onSelect, active, children }: SelectionToolbarButtonProps) {
    return (
        <button
            type="button"
            title={label}
            aria-label={label}
            aria-pressed={active}
            className={TOOLBAR_BUTTON_CLASS + ' min-w-7 px-1 gap-1 ' + (active ? 'bg-[#e8e8e8] dark:bg-[#3c3c3c]' : '')}
            onMouseDown={(event) => event.preventDefault()}
            onClick={onSelect}
        >
            {children}
        </button>
    );
}
