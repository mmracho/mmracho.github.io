import '@testing-library/jest-dom/vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';

const KEY = 'vocab-game.theme';
const shown = () => document.documentElement.dataset.theme;
let device; // the device's dark mode setting

// Opens the start screen's Theme choice as a new visit to the page would.
async function open({ dark = false } = {}) {
    cleanup();
    vi.resetModules();
    const listeners = [];
    device = {
        matches: dark,
        addEventListener: (_, listener) => listeners.push(listener),
        change(matches) {
            this.matches = matches;
            act(() => listeners.forEach(listener => listener()));
        },
    };
    vi.stubGlobal('matchMedia', () => device);
    const { ThemeOptions } = await import('./components/Options.jsx');
    render(<ThemeOptions />);
}

beforeEach(() => localStorage.clear());
afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
});

test('follows the device, also when its setting changes', async () => {
    await open({ dark: true });
    expect(screen.getByLabelText('Same as device')).toBeChecked();
    expect(shown()).toBe('dark');
    device.change(false);
    expect(shown()).toBe('light');
});

test('a chosen theme wins over the device and is kept', async () => {
    await open();
    await userEvent.click(screen.getByLabelText('Dark'));
    expect(shown()).toBe('dark');
    await open();
    expect(screen.getByLabelText('Dark')).toBeChecked();
    expect(shown()).toBe('dark');
    await userEvent.click(screen.getByLabelText('Light'));
    device.change(true);
    expect(shown()).toBe('light');
    await userEvent.click(screen.getByLabelText('Same as device'));
    expect(shown()).toBe('dark');
});

test('works when storage is blocked or holds something else', async () => {
    localStorage.setItem(KEY, 'purple');
    await open();
    expect(screen.getByLabelText('Same as device')).toBeChecked();
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('blocked'); });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('blocked'); });
    await open();
    await userEvent.click(screen.getByLabelText('Dark'));
    expect(shown()).toBe('dark');
});
