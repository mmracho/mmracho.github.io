import React from "react";
import { wordId } from "./javascript/progress.mjs";

function MissedWords({ words, onPractice, onClose }) {
    return (
        <section className="cnameMissed">
            <h2>Missed Words</h2>
            {words.length === 0
                ? <p>No missed words. Words you skip or get wrong will show up here.</p>
                : <p>A word leaves this list once you get it right twice on the first try.</p>}
            {words.length > 0 && <input type="button" value="PRACTICE" className="cnameBtn" onClick={onPractice} />}
            <input type="button" value="BACK" className="cnameBtn" onClick={onClose} />
            {words.length > 0 && (
                <table>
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
