import './css/Game.css';
import MissedWords from './MissedWords.jsx';
import QuestionScreen from './QuestionScreen.jsx';
import StartScreen from './StartScreen.jsx';
import useGame from './javascript/useGame.mjs';

// Red pen marks, as a teacher would draw them.
const CIRCLE = 'M50 10C22 10 10 32 11 52c1 24 20 38 41 37 24-1 38-19 37-41C88 24 70 9 46 13';
const CROSS = 'M22 22 78 78M78 22 22 78';

function Game() {
    const game = useGame();
    const { quest, result } = game;

    return (
        <main>
            {game.listOpen
                ? <MissedWords words={game.missed} onPractice={game.startPractice} onClose={game.closeList} />
                : quest ? <QuestionScreen game={game} /> : <StartScreen game={game} />}
            <div role="status">
                {result && (
                    <svg className="result" viewBox="0 0 100 100" role="img" aria-label={result.correct ? 'Correct' : 'Wrong'}>
                        <path d={result.correct ? CIRCLE : CROSS} />
                    </svg>
                )}
            </div>
        </main>
    );
}

export default Game;
