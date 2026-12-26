import { useState } from 'react';
import { LevelProgress, ModeOptions, ThemeOptions } from './Options.jsx';
import Squares from './Squares.jsx';
import { NEW_PER_DAY } from '../game/progress.mjs';

// The flower a teacher draws on very good work.
const FLOWER = 'M50 50c3-7 12-3 10 5-3 11-19 11-23 0-4-14 9-25 23-21 17 4 22 24 12 36-12 15-37 11-45-6' +
    'M27 64C10 66 6 50 18 45 6 34 17 20 30 27 31 11 50 8 55 21 66 10 82 20 77 34c15 1 18 19 5 25 9 12-3 25-16 19-4 13-24 13-27 0-6 5-14-3-12-14';

const count = (number, noun) => `${number} ${noun}${number === 1 ? '' : 's'}`;

function Today({ game, onStart, notice }) {
    const { due, fresh, newLeft, started, repeated, tomorrow } = game.daily;
    const needsLevel = game.levels.length === 0 && newLeft > 0;
    const isDone = due + fresh === 0 && !needsLevel;
    const did = [
        repeated > 0 && `repeated ${count(repeated, 'word')}`,
        started.length > 0 && `learned ${count(started.length, 'new word')}`,
    ].filter(Boolean).join(' and ');
    return (
        <div className="today">
            <h2>{isDone ? 'Done for today' : 'Today'}</h2>
            <ModeOptions {...game} short />
            {isDone ? (
                <p>
                    {did ? `You ${did}.` : 'No words to repeat.'}
                    {' '}Tomorrow: <strong>{tomorrow} to repeat</strong>.
                </p>
            ) : (
                <>
                    <p className="todayCounts"><span><b>{due}</b> to repeat</span> <span><b>{fresh}</b> new</span></p>
                    {needsLevel && <p>Select a JLPT level below to get new words.</p>}
                    {notice}
                    <button type="button" className="btn btnMain" onClick={onStart}>Start today’s words</button>
                </>
            )}
        </div>
    );
}

function StartScreen({ game }) {
    const [pressed, setPressed] = useState(null); // the message goes with the button that was pressed
    const noticeAt = (button) => game.notice && pressed === button && <p role="alert" className="notice">{game.notice}</p>;
    const startDaily = () => {
        setPressed('today');
        game.startDaily();
    };
    const startFreePlay = () => {
        setPressed('free play');
        game.startFreePlay();
    };

    return (
        <section className="start">
            <div className="hero" lang="ja" aria-hidden="true">
                <Squares chars={['言', '葉']} />
                <svg viewBox="0 0 100 100"><path d={FLOWER} /></svg>
            </div>
            <div className="setup">
                <h1 tabIndex={-1}>Welcome!</h1>
                <Today game={game} onStart={startDaily} notice={noticeAt('today')} />
                <LevelProgress {...game} />
                {noticeAt('free play')}
                <div className="buttons">
                    <button type="button" className="btn" onClick={startFreePlay}>Free play</button>
                    <button type="button" className="btn" onClick={game.openList}>Missed words ({game.missed.length})</button>
                </div>
                <ThemeOptions />
            </div>
            <div className="howTo">
                <h2>How to play</h2>
                <p>Select boxes to fill in the answer, then press Check. If it's wrong, you see the right answer.</p>
                <p>Kanji and kana each have their own words for today, schedule and progress. Choose one in the box at the top.</p>
                <p>Today’s words are the ones due, from every level, plus up to {NEW_PER_DAY} new ones from the levels you select. You see each new word first, and it is asked a few questions later. Skipping resets your current streak. Your highest streak is saved in this browser.</p>
                <p>Free play asks any word from the levels you select, for as long as you like. It adds no new words to repeat, except the ones you miss.</p>
                <p>A word you know comes back after 1 day, then after 3, 7, 14 and 30 days. If you miss it, it starts again.</p>
                <p>A word is mastered when you still know it after the 14-day gap. That takes at least 25 days.</p>
            </div>
        </section>
    );
}

export default StartScreen;
