import useTheme from '../theme.mjs';

const LEVELS = [5, 4, 3, 2, 1];

function LevelOptions({ levels, toggleLevel }) {
    return (
        <fieldset className="options">
            <legend>JLPT level</legend>
            {LEVELS.map(level => (
                <label key={level} className="option">
                    <input type="checkbox" checked={levels.includes(level)} onChange={() => toggleLevel(level)} />
                    <span>N{level}</span>
                </label>
            ))}
        </fieldset>
    );
}

// The same choice as LevelOptions, with the player's progress in each level in this mode.
function LevelProgress({ levels, toggleLevel, progress }) {
    return (
        <fieldset className="levels">
            <legend>New words and free play come from</legend>
            {LEVELS.map(level => {
                const { total, mastered, started } = progress[level];
                return (
                    <label key={level} className="level">
                        <input type="checkbox" aria-label={`N${level}`} aria-describedby={`progress${level}`}
                            checked={levels.includes(level)} onChange={() => toggleLevel(level)} />
                        <span className="levelRow">
                            <span className="levelName">N{level}</span>
                            <span className="levelProgress">
                                <span className="levelCount" id={`progress${level}`}>
                                    <b>{mastered.toLocaleString('en')}</b> <span>of {total.toLocaleString('en')}</span>
                                    <span className="srOnly">, {started.toLocaleString('en')} started</span>
                                </span>
                                <span className="bar">
                                    <span className="mastered" style={{ width: `${mastered / total * 100}%` }} />
                                    <span className="started" style={{ width: `${started / total * 100}%` }} />
                                </span>
                            </span>
                        </span>
                    </label>
                );
            })}
            <p className="barKey" aria-hidden="true">
                <span className="mastered">Mastered</span>
                <span className="started">Started</span>
                <span>Not yet</span>
            </p>
        </fieldset>
    );
}

// short: shows only the names of the modes.
function ModeOptions({ mode, changeMode, short = false }) {
    return (
        <fieldset className="options modes">
            <legend>Mode</legend>
            <label className="option">
                <input type="radio" name="mode" checked={mode === 'kanji'} onChange={() => changeMode('kanji')} />
                <span>{short ? 'Kanji' : 'Solve for kanji'}</span>
            </label>
            <label className="option">
                <input type="radio" name="mode" checked={mode === 'kana'} onChange={() => changeMode('kana')} />
                <span>{short ? 'Kana' : 'Solve for kana'}</span>
            </label>
        </fieldset>
    );
}

const THEMES = { auto: 'Same as device', light: 'Light', dark: 'Dark' };

function ThemeOptions() {
    const [theme, changeTheme] = useTheme();
    return (
        <fieldset className="options">
            <legend>Theme</legend>
            {Object.entries(THEMES).map(([value, name]) => (
                <label key={value} className="option">
                    <input type="radio" name="theme" checked={theme === value} onChange={() => changeTheme(value)} />
                    <span>{name}</span>
                </label>
            ))}
        </fieldset>
    );
}

const SPEAKER = 'M4 9v6h4l5 4V5L8 9z';
const WAVES = 'M16 9c1.5 1.5 1.5 4.5 0 6M18.5 6.5c3 3 3 8 0 11';
const CROSS = 'M17 9.5l5 5M22 9.5l-5 5';

function SoundOption({ sound, toggleSound }) {
    return (
        <label className="option sound" title="Read words aloud">
            <input type="checkbox" aria-label="Read words aloud" checked={sound} onChange={toggleSound} />
            <span>
                <svg viewBox="0 0 24 24" aria-hidden="true">
                    <path d={SPEAKER} fill="currentColor" />
                    <path d={sound ? WAVES : CROSS} />
                </svg>
            </span>
        </label>
    );
}

export { LevelOptions, LevelProgress, ModeOptions, SoundOption, ThemeOptions };
