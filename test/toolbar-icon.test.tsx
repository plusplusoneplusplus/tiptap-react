/**
 * Tests for the formatting toolbar's drawn command icons.
 *
 * The toolbar row is read as a set: if one button falls back to a text glyph or
 * an emoji while its neighbours are drawings, that button is the one that looks
 * broken. So these assert that every command in the toolbar has a drawing and
 * that the buttons actually render it instead of the old characters.
 */

import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import {
    ToolbarIcon,
    hasToolbarIcon,
} from '../src/toolbar/index.js';
import { TB } from '../src/toolbar/index.js';
import { FORMATTING_COMMANDS } from '../src/toolbar/index.js';

afterEach(cleanup);

/** A stand-in editor: the button only ever asks it for the pressed state. */
const editorStub = { isActive: () => false } as never;

describe('ToolbarIcon', () => {
    it('draws an icon for every formatting command in the toolbar', () => {
        for (const command of FORMATTING_COMMANDS) {
            expect(hasToolbarIcon(command.id), `missing icon for ${command.id}`).toBe(true);
        }
    });

    it('draws the two buttons that are not command descriptors', () => {
        // Find and Insert PDF sit in the same row and used to be emoji.
        expect(hasToolbarIcon('find')).toBe(true);
        expect(hasToolbarIcon('insertPdf')).toBe(true);
    });

    it('hides itself from the accessibility tree, since buttons carry the label', () => {
        render(<ToolbarIcon name="bold" />);
        const svg = screen.getByTestId('toolbar-icon-bold');
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.getAttribute('focusable')).toBe('false');
    });

    it('renders nothing for an unknown name rather than an empty box', () => {
        const { container } = render(<ToolbarIcon name="nope" />);
        expect(container.querySelector('svg')).toBeNull();
    });
});

describe('TB icon rendering', () => {
    it('draws the icon for a command that has one', () => {
        render(<TB editor={editorStub} label="Bold" icon="B" iconId="bold" command={() => {}} />);
        const button = screen.getByLabelText('Bold');
        expect(button.querySelector('svg[data-testid="toolbar-icon-bold"]')).not.toBeNull();
        // The letter it replaced must be gone, or both would show.
        expect(button.textContent).toBe('');
    });

    it('falls back to the text glyph when the command has no drawing', () => {
        render(<TB editor={editorStub} label="Mystery" icon="?" iconId="mystery" command={() => {}} />);
        const button = screen.getByLabelText('Mystery');
        expect(button.querySelector('svg')).toBeNull();
        expect(button.textContent).toBe('?');
    });

    it('falls back to the text glyph when no id is given at all', () => {
        render(<TB editor={editorStub} label="Bold" icon="B" command={() => {}} />);
        expect(screen.getByLabelText('Bold').textContent).toBe('B');
    });
});
