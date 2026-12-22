/** Tests for the alignment dropdown's drawn icons. */

import { describe, it, expect, afterEach } from 'vitest';
import { render, screen, cleanup } from '@testing-library/react';
import { AlignIcon } from '../src/toolbar/index.js';

afterEach(cleanup);

describe('AlignIcon', () => {
    it('inherits its color and hides itself from the accessibility tree', () => {
        render(<AlignIcon value="left" />);
        const svg = screen.getByTestId('align-icon-left');
        expect(svg.getAttribute('fill')).toBe('currentColor');
        expect(svg.getAttribute('aria-hidden')).toBe('true');
        expect(svg.getAttribute('focusable')).toBe('false');
    });
});
