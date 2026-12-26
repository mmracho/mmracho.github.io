import { useSyncExternalStore } from 'react';
import NewWord from './NewWord.jsx';
import NextWord from './NextWord.jsx';
import { LevelOptions, ModeOptions, SoundOption } from './Options.jsx';
import Squares from './Squares.jsx';

const ANSWER_SQUARES = 5; // always at least this many, so they don't give away the answer's length

// The same width as in the stylesheets.
const phoneQuery = () => window.matchMedia?.('(max-width: 760px)');
const isPhone = () => phoneQuery()?.matches ?? false;
const watchPhone = (onChange) => {
    const query = phoneQuery();
    query?.addEventListener?.('change', onChange);
    return () => query?.removeEventListener?.('change', onChange);
}

function QuestionScreen({ game }) {
    const { mode, quest, skipped, missed, practicing } = game;
    const playingDaily = game.inDaily && !practicing;

    // On phones these sit below the question. Moving them here instead of with
    // CSS keeps the order for keyboards and screen readers the same as on screen.
    const onPhone = useSyncExternalStore(watchPhone, isPhone);
    const moreButtons = (
        <div className="buttons">
            {!practicing && !playingDaily && <button type="button" className="btn" onClick={game.stop}>Stop</button>}
            {game.canHearLast && <button type="button" className="btn" onClick={game.hearLast}>Hear last word</button>}
            {practicing
                ? <button type="button" className="btn" onClick={game.stopPractice}>Stop practice</button>
                : <button type="button" className="btn" onClick={game.openList}>Missed words ({missed.length})</button>}
        </div>
    );

    return (
        <div className="play">
            <div className="toolbar">
                {playingDaily ? (
                    <>
                        <button type="button" className="btn stop" onClick={game.stop}>Stop</button>
                        <p className="left">Today in {mode}: <b>{game.daily.due + game.daily.fresh} left</b></p>
                    </>
                ) : (
                    <>
                        <LevelOptions {...game} />
                        {/* Practice is about the words missed in this mode. */}
                        {!practicing && <ModeOptions {...game} />}
                    </>
                )}
                <SoundOption {...game} />
                {!onPhone && !quest.isNew && moreButtons}
            </div>
            {game.notice && <p role="alert" className="notice">{game.notice}</p>}
            <div role="status">
                {skipped && (
                    <p className="skipped">
                        Skipped: <strong lang="ja">{skipped.kanji}（{skipped.kana}）</strong> {skipped.meaning}
                        <NextWord game={game} />
                    </p>
                )}
                {game.afterNext && <NextWord game={game} />}
            </div>
            {quest.isNew ? <NewWord game={game} /> : <Question game={game} />}
            {onPhone && !quest.isNew && moreButtons}
            {!quest.isNew && (
                <div className="scores">
                    {practicing
                        ? <div>Words left <b>{missed.length}</b></div>
                        : <div>Current streak <b>{game.currentStreak}</b></div>}
                    {!playingDaily && <div>Highest streak <b>{game.highestStreak}</b></div>}
                </div>
            )}
        </div>
    );
}

function Question({ game }) {
    const { mode, quest, picks, choices, answer, revealed } = game;
    const prompt = [...(mode === 'kanji' ? quest.kana : quest.kanji)];
    return (
        <div className="question">
            <section>
                <h1 tabIndex={-1} lang="ja" aria-label={prompt.join('')} className={prompt.length > 4 ? 'prompt promptLong' : 'prompt'}>
                    <Squares chars={prompt} />
                </h1>
                <p className="meaning">{quest.meaning}</p>
                <p className="questLevel">JLPT N{quest.JLPT}</p>
                <p className="answerLabel" id="answerLabel">Your answer</p>
                <output lang="ja" className="answer" aria-labelledby="answerLabel">
                    <Squares chars={[...answer]} min={ANSWER_SQUARES} />
                </output>
            </section>
            <section>
                <div className={revealed ? 'tiles tilesRevealed' : 'tiles'}>
                    <ul className={choices.length > 12 ? 'choices choicesMany' : choices.length > 8 ? 'choices choicesSome' : 'choices'} lang="ja">
                        {choices.map((item, index) => (
                            <li key={index}>
                                <button type="button" aria-pressed={picks.includes(index)} onClick={() => game.togglePick(index)}>{item}</button>
                            </li>
                        ))}
                    </ul>
                    {revealed && (
                        <div className="rightAnswer">
                            <p>Right answer</p>
                            <div lang="ja"><Squares chars={[...quest[mode]]} /></div>
                        </div>
                    )}
                </div>
                <div className="buttons">
                    {!revealed && (
                        <>
                            <button type="button" className="btn" onClick={game.skip}>Skip</button>
                            <button type="button" className="btn" onClick={game.clearPicks}>Clear</button>
                        </>
                    )}
                    {/* One button, so that it keeps the focus when its name changes. */}
                    <button type="button" className="btn btnMain" onClick={revealed ? game.next : game.checkAnswer}>
                        {revealed ? 'Next' : 'Check'}
                    </button>
                </div>
            </section>
        </div>
    );
}

export default QuestionScreen;
