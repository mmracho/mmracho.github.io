// Tells screen reader users the new question, inside a message that is read aloud.
function NextWord({ game: { mode, quest } }) {
    return (
        <span className="srOnly">
            {' '}Next word: <span lang="ja">{mode === 'kanji' ? quest.kana : quest.kanji}</span>, {quest.meaning}
        </span>
    );
}

export default NextWord;
