import { useEffect, useRef } from 'react';
import './css/Game.css';
import MissedWords from './MissedWords.jsx';
import NextWord from './NextWord.jsx';
import QuestionScreen from './QuestionScreen.jsx';
import StartScreen from './StartScreen.jsx';
import useGame from '../game/useGame.mjs';

// Red pen marks, as a teacher would draw them.
const CIRCLE = 'M50 10C22 10 10 32 11 52c1 24 20 38 41 37 24-1 38-19 37-41C88 24 70 9 46 13';
const CROSS = 'M22 22 78 78M78 22 22 78';

function Game() {
    const game = useGame();
    const { mode, quest, result } = game;
    const screen = game.listOpen ? 'list' : quest?.isNew ? 'new word' : quest ? 'question' : 'start';

    // The button that was pressed is gone on the new screen, so keyboard and
    // screen reader users continue from its heading.
    const main = useRef(null);
    const shownScreen = useRef(screen);
    useEffect(() => {
        if (shownScreen.current === screen) return;
        shownScreen.current = screen;
        main.current.querySelector('h1').focus();
    }, [screen]);

    return (
        <main ref={main}>
            {screen === 'list'
                ? <MissedWords mode={mode} words={game.missed} onPractice={game.startPractice} onClose={game.closeList} />
                : quest ? <QuestionScreen game={game} /> : <StartScreen game={game} />}
            <div role="status">
                {result && (
                    <svg key={result.id} className="result" viewBox="0 0 100 100" role="img" aria-label={result.correct ? 'Correct' : 'Wrong'}>
                        <path d={result.correct ? CIRCLE : CROSS} />
                    </svg>
                )}
                {game.revealed && screen === 'question' && (
                    <span className="srOnly"> Right answer: <span lang="ja">{quest[mode]}</span></span>
                )}
                {result?.correct && quest && screen !== 'list' && <NextWord game={game} />}
            </div>
        </main>
    );
}

export default Game;
