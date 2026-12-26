import { LevelProgress, ModeOptions } from './Options.jsx';
import Squares from './Squares.jsx';

// The flower a teacher draws on very good work.
const FLOWER = 'M50 50c3-7 12-3 10 5-3 11-19 11-23 0-4-14 9-25 23-21 17 4 22 24 12 36-12 15-37 11-45-6' +
    'M27 64C10 66 6 50 18 45 6 34 17 20 30 27 31 11 50 8 55 21 66 10 82 20 77 34c15 1 18 19 5 25 9 12-3 25-16 19-4 13-24 13-27 0-6 5-14-3-12-14';

function StartScreen({ game }) {
    return (
        <section className="start">
            <div className="hero" lang="ja" aria-hidden="true">
                <Squares chars={['言', '葉']} />
                <svg viewBox="0 0 100 100"><path d={FLOWER} /></svg>
            </div>
            <div className="setup">
                <h1 tabIndex={-1}>Welcome!</h1>
                <p>Select your preferred JLPT levels and press Start.</p>
                <LevelProgress {...game} />
                <ModeOptions {...game} />
                {game.notice && <p role="alert" className="notice">{game.notice}</p>}
                <div className="buttons">
                    <button type="button" className="btn btnMain" onClick={game.start}>Start</button>
                    <button type="button" className="btn" onClick={game.openList}>Missed words ({game.missed.length})</button>
                </div>
            </div>
            <div className="howTo">
                <h2>How to play</h2>
                <p>Select boxes to fill in the answer, then press Check to see if you're correct.</p>
                <p>Skipping or switching modes resets your current streak. Your highest streak is saved in this browser.</p>
                <p>Words you skip or get wrong come back sooner, and you can practice them from Missed words.</p>
                <p>A word is mastered once you get it right on the first try three times. If you miss it, it takes five.</p>
            </div>
        </section>
    );
}

export default StartScreen;
