import React, { useEffect, useRef, useState } from "react";
import './css/Game.css';
import MissedWords from './MissedWords.jsx';
import { fetchPractice, fetchQuest, isCorrect, missedWords } from "./javascript/fetchQuest.mjs";
import { loadScores, saveScores, updateScore, wordId } from "./javascript/progress.mjs";

const LEVELS = [5, 4, 3, 2, 1];
const NO_LEVEL = "Please select at least one JLPT level.";
const ANSWER_SQUARES = 5; // always at least this many, so they don't give away the answer's length
const STREAK_KEY = 'vocab-game.highestStreak';

// Red pen marks, as a teacher would draw them.
const CIRCLE = 'M50 10C22 10 10 32 11 52c1 24 20 38 41 37 24-1 38-19 37-41C88 24 70 9 46 13';
const CROSS = 'M22 22 78 78M78 22 22 78';
const FLOWER = 'M50 50c3-7 12-3 10 5-3 11-19 11-23 0-4-14 9-25 23-21 17 4 22 24 12 36-12 15-37 11-45-6' +
    'M27 64C10 66 6 50 18 45 6 34 17 20 30 27 31 11 50 8 55 21 66 10 82 20 77 34c15 1 18 19 5 25 9 12-3 25-16 19-4 13-24 13-27 0-6 5-14-3-12-14';

// Practice paper: one character per square.
function Squares({ chars, min = 0 }) {
    return (
        <span className="squares">
            {Array.from({ length: Math.max(min, chars.length) }, (_, index) => <span key={index}>{chars[index]}</span>)}
        </span>
    );
}

// Storage can be blocked (e.g. by privacy settings); the game then still works
// but forgets the streak.
function loadHighestStreak() {
    try {
        return Number(localStorage.getItem(STREAK_KEY)) || 0;
    } catch {
        return 0;
    }
}

function saveHighestStreak(streak) {
    try {
        localStorage.setItem(STREAK_KEY, streak);
    } catch { }
}

function Game() {
    const [mode, setMode] = useState('kanji'); // the side being solved: 'kanji' or 'kana'
    const [levels, setLevels] = useState([]);
    const [quest, setQuest] = useState(null);
    const [picks, setPicks] = useState([]); // indexes of the picked tiles, in order
    const [currentStreak, setCurrentStreak] = useState(0);
    const [highestStreak, setHighestStreak] = useState(loadHighestStreak);
    const [skipped, setSkipped] = useState(null); // the question just skipped
    const [result, setResult] = useState(null); // { correct } of the last check
    const [notice, setNotice] = useState('');
    const [scores, setScores] = useState(loadScores);
    const [failed, setFailed] = useState(false); // the current question no longer counts as known
    const [listOpen, setListOpen] = useState(false);
    const [paused, setPaused] = useState(null); // the game to return to while practicing missed words
    const recent = useRef([]); // ids of the words asked, latest first

    useEffect(() => {
        if (!result) return;
        const timer = setTimeout(() => setResult(null), 1000);
        return () => clearTimeout(timer);
    }, [result]);

    const choices = quest ? (mode === 'kanji' ? quest.choiceKanji : quest.choiceKana) : [];
    const answer = picks.map(index => choices[index]).join('');

    const missed = missedWords(scores);

    const showQuestion = (newQuest) => {
        recent.current = [wordId(newQuest), ...recent.current.filter(id => id !== wordId(newQuest))];
        setQuest(newQuest);
        setPicks([]);
        setSkipped(null);
        setFailed(false);
    }

    const changeScores = (newScores) => {
        setScores(newScores);
        saveScores(newScores);
    }

    // Shows a new question and sets the streak, unless no level is selected.
    // Practice needs no level and leaves the streak alone.
    const nextQuestion = (streak, newScores = scores) => {
        if (paused) {
            if (missedWords(newScores).length > 0) {
                showQuestion(fetchPractice(newScores, recent.current));
            } else {
                stopPractice();
                setListOpen(true);
            }
        } else if (levels.length === 0) {
            setNotice(NO_LEVEL);
            return false;
        } else {
            showQuestion(fetchQuest(levels, newScores, recent.current));
            setCurrentStreak(streak);
            if (streak > highestStreak) {
                setHighestStreak(streak);
                saveHighestStreak(streak);
            }
        }
        if (newScores !== scores) changeScores(newScores);
        return true;
    }

    const startPractice = () => {
        setPaused({ quest, mode, failed });
        setNotice('');
        setListOpen(false);
        showQuestion(fetchPractice(scores, recent.current));
    }

    const stopPractice = () => {
        if (paused.quest) showQuestion(paused.quest);
        else setQuest(null);
        setMode(paused.mode);
        setFailed(paused.failed);
        setPaused(null);
    }

    const toggleLevel = (level) => {
        setNotice('');
        setLevels(levels.includes(level) ? levels.filter(l => l !== level) : [...levels, level]);
    }

    const changeMode = (newMode) => {
        if (!quest || nextQuestion(0)) setMode(newMode);
    }

    const skip = () => {
        if (!nextQuestion(0, updateScore(scores, quest, false))) return;
        setSkipped(quest);
        // The last missed word comes straight back, with its answer still on screen.
        setFailed(paused !== null && missed.length === 1);
    }

    const togglePick = (index) => {
        setPicks(picks.includes(index) ? picks.filter(i => i !== index) : [...picks, index]);
    }

    const checkAnswer = () => {
        if (!isCorrect(quest, mode, answer)) {
            setResult({ correct: false });
            setFailed(true);
            changeScores(updateScore(scores, quest, false));
            if (!paused) setCurrentStreak(0);
        } else if (nextQuestion(currentStreak + 1, failed ? scores : updateScore(scores, quest, true))) {
            setResult({ correct: true });
        }
    }

    const shownPrompt = quest && [...(mode === 'kanji' ? quest.kana : quest.kanji)];

    const levelOptions = (
        <fieldset className="options">
            <legend>JLPT level</legend>
            {LEVELS.map(level => (
                <label key={level} className="option">
                    <input type="checkbox" checked={levels.includes(level)} onChange={() => toggleLevel(level)} />
                    <span>N{level}</span>
                </label>
            ))}
        </fieldset>
    );
    const modeOptions = (
        <fieldset className="options">
            <legend>Mode</legend>
            <label className="option">
                <input type="radio" name="mode" checked={mode === 'kanji'} onChange={() => changeMode('kanji')} />
                <span>Solve for kanji</span>
            </label>
            <label className="option">
                <input type="radio" name="mode" checked={mode === 'kana'} onChange={() => changeMode('kana')} />
                <span>Solve for kana</span>
            </label>
        </fieldset>
    );
    const missedButton = <button type="button" className="btn" onClick={() => setListOpen(true)}>Missed words ({missed.length})</button>;
    const alert = notice && <p role="alert" className="notice">{notice}</p>;

    return (
        <main>
            {listOpen && <MissedWords words={missed} onPractice={startPractice} onClose={() => setListOpen(false)} />}
            {!listOpen && !quest && (
                <section className="start">
                    <div className="hero" lang="ja" aria-hidden="true">
                        <Squares chars={['言', '葉']} />
                        <svg viewBox="0 0 100 100"><path d={FLOWER} /></svg>
                    </div>
                    <div className="setup">
                        <h1>Welcome!</h1>
                        <p>Select your preferred JLPT levels and press Start.</p>
                        {levelOptions}
                        {modeOptions}
                        {alert}
                        <div className="buttons">
                            <button type="button" className="btn btnMain" onClick={() => nextQuestion(0)}>Start</button>
                            {missedButton}
                        </div>
                    </div>
                    <div className="howTo">
                        <h2>How to play</h2>
                        <p>Select boxes to fill in the answer, then press Check to see if you're correct.</p>
                        <p>Skipping or switching modes resets your current streak. Your highest streak is saved in this browser.</p>
                        <p>Words you skip or get wrong come back sooner, and you can practice them from Missed words.</p>
                    </div>
                </section>
            )}
            {!listOpen && quest && <>
                <div className="toolbar">
                    {levelOptions}
                    {modeOptions}
                    {paused
                        ? <button type="button" className="btn" onClick={stopPractice}>Stop practice</button>
                        : missedButton}
                </div>
                {alert}
                {skipped && (
                    <p role="status" className="skipped">
                        Skipped: <strong lang="ja">{skipped.kanji}（{skipped.kana}）</strong> {skipped.meaning}
                    </p>
                )}
                <div className="question">
                    <section>
                        <h1 lang="ja" aria-label={shownPrompt.join('')} className={shownPrompt.length > 4 ? 'prompt promptLong' : 'prompt'}>
                            <Squares chars={shownPrompt} />
                        </h1>
                        <p className="meaning">{quest.meaning}</p>
                        <p>JLPT N{quest.JLPT}</p>
                        <p className="answerLabel" id="answerLabel">Your answer</p>
                        <output lang="ja" className="answer" aria-labelledby="answerLabel">
                            <Squares chars={[...answer]} min={ANSWER_SQUARES} />
                        </output>
                    </section>
                    <section>
                        <ul className={choices.length > 12 ? 'choices choicesMany' : 'choices'} lang="ja">
                            {choices.map((item, index) => (
                                <li key={index}>
                                    <button type="button" aria-pressed={picks.includes(index)} onClick={() => togglePick(index)}>{item}</button>
                                </li>
                            ))}
                        </ul>
                        <div className="buttons">
                            <button type="button" className="btn" onClick={skip}>Skip</button>
                            <button type="button" className="btn" onClick={() => setPicks([])}>Clear</button>
                            <button type="button" className="btn btnMain" onClick={checkAnswer}>Check</button>
                        </div>
                    </section>
                </div>
                <div className="scores">
                    {paused
                        ? <div>Words left <b>{missed.length}</b></div>
                        : <div>Current streak <b>{currentStreak}</b></div>}
                    <div>Highest streak <b>{highestStreak}</b></div>
                </div>
            </>}
            <div role="status">
                {result && (
                    <svg className="result" viewBox="0 0 100 100" role="img" aria-label={result.correct ? 'Correct' : 'Wrong'}>
                        <path d={result.correct ? CIRCLE : CROSS} />
                    </svg>
                )}
            </div>
        </main>
    )
}

export default Game;
