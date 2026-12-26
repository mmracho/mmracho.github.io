import { wordId } from "../game/progress.mjs";

function MissedWords({ mode, words, onPractice, onClose }) {
    return (
        <section>
            <div className="missedHead">
                <div>
                    <h1 tabIndex={-1}>Missed words</h1>
                    <p>{words.length === 0
                        ? `No missed words. Words you skip or get wrong when you solve for ${mode} will show up here.`
                        : `Words you missed when solving for ${mode}. A word leaves this list once you get it right twice.`}</p>
                </div>
                <div className="buttons">
                    <button type="button" className="btn" onClick={onClose}>Back</button>
                    {words.length > 0 && <button type="button" className="btn btnMain" onClick={onPractice}>Practice</button>}
                </div>
            </div>
            {words.length > 0 && (
                <table className="missed">
                    <thead>
                        <tr><th>Word</th><th>Reading</th><th>Meaning</th><th>Level</th></tr>
                    </thead>
                    <tbody>
                        {words.map(word => (
                            <tr key={wordId(word)}>
                                <td lang="ja">{word.kanji}</td>
                                <td lang="ja">{word.kana}</td>
                                <td>{word.meaning}</td>
                                <td>N{word.JLPT}</td>
                            </tr>
                        ))}
                    </tbody>
                </table>
            )}
        </section>
    );
}

export default MissedWords;
