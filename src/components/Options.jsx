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

function ModeOptions({ mode, changeMode }) {
    return (
        <fieldset className="options modes">
            <legend>Mode</legend>
            <label className="option">
                <input type="radio" name="mode" checked={mode === 'kanji'} onChange={() => changeMode('kanji')} />
                <span>Solve for kanji</span>
            </label>
            <label className="option">
                <input type="radio" name="mode" checked={mode === 'kana'} onChange={() => changeMode('kana')} />
                <span>Solve for kana</span>
            </label>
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

export { LevelOptions, ModeOptions, SoundOption };
