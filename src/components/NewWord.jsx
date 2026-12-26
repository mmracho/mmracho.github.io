import Squares from './Squares.jsx';

// Shows one of today's new words before it is asked.
function NewWord({ game }) {
    const { kanji, kana, meaning, JLPT } = game.quest;
    return (
        <div className="newWord">
            <p className="newLabel">New word</p>
            <h1 tabIndex={-1} lang="ja" aria-label={kanji} className={kanji.length > 3 ? 'prompt promptLong' : 'prompt'}>
                <Squares chars={[...kanji]} />
            </h1>
            <p className="newKana" lang="ja">{kana}</p>
            <p className="meaning">{meaning}</p>
            <p>JLPT N{JLPT}</p>
            <div className="buttons">
                <button type="button" className="btn btnMain" onClick={game.next}>Next</button>
                <button type="button" className="btn" onClick={game.hearNew}>Hear it again</button>
            </div>
        </div>
    );
}

export default NewWord;
