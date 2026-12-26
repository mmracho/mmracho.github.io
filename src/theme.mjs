import { useState } from 'react';

// Light or dark colors: index.css has both, and data-theme on <html> says which.
// The script in index.html sets it first, so that the page never flashes in the
// wrong colors. Keep the key and the rule there the same as here.
const THEME_KEY = 'vocab-game.theme';
const THEMES = ['auto', 'light', 'dark']; // auto follows the device's setting
const BROWSER_BAR = { light: '#1d7257', dark: '#175c46' }; // --header in index.css

const deviceDark = window.matchMedia?.('(prefers-color-scheme: dark)');

// Storage can be blocked: the choice then lasts until the page is closed.
function load() {
    try {
        const saved = localStorage.getItem(THEME_KEY);
        return THEMES.includes(saved) ? saved : 'auto';
    } catch {
        return 'auto';
    }
}

let theme = load();

function show() {
    const shown = theme === 'auto' ? (deviceDark?.matches ? 'dark' : 'light') : theme;
    document.documentElement.dataset.theme = shown;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BROWSER_BAR[shown]);
}

show();
deviceDark?.addEventListener?.('change', show);

function useTheme() {
    const [chosen, setChosen] = useState(theme);
    const changeTheme = (newTheme) => {
        theme = newTheme;
        setChosen(newTheme);
        show();
        try {
            localStorage.setItem(THEME_KEY, newTheme);
        } catch { }
    };
    return [chosen, changeTheme];
}

export default useTheme;
