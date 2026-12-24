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
        <fieldset className="options">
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

export { LevelOptions, ModeOptions };
