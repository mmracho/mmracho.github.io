// Tells screen reader users the new question, inside a message that is read aloud.
function NextWord({ game: { mode, quest } }) {
    if (quest.isNew) {
        return (
            <span className="srOnly">
                {' '}New word: <span lang="ja">{quest.kanji}（{quest.kana}）</span>, {quest.meaning}
            </span>
        );
    }
    return (
        <span className="srOnly">
            {' '}Next word: <span lang="ja">{mode === 'kanji' ? quest.kana : quest.kanji}</span>, {quest.meaning}
        </span>
    );
}

export default NextWord;
