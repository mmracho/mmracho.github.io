import React, { useEffect, useRef, useState } from "react";
import './css/Game.css';
import MissedWords from './MissedWords.jsx';
import { fetchPractice, fetchQuest, isCorrect, missedWords } from "./javascript/fetchQuest.mjs";
import { loadScores, saveScores, updateScore, wordId } from "./javascript/progress.mjs";

const LEVELS = [5, 4, 3, 2, 1];
const NO_LEVEL = "Please select at least one JLPT level.";
const STREAK_KEY = 'vocab-game.highestStreak';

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

    return (
        <main className="cnameBodyDef">
            <h1>Welcome!</h1>
            <p id="inst"><br />Select your preferred JLPT level/s and press START<br /><br />
                Instructions: After pressing start, select boxes to fill in the answer field then press CHECK to see if you're correct.<br />
                Note: Skipping or switching modes after starting resets your current streak! Your highest streak is saved in this browser.<br />
                Words you skip or get wrong come back sooner, and you can practice them from MISSED WORDS.
            </p>
            <div className="cnameFields">
                <fieldset className="cnameFieldset">
                    <legend>JLPT OPTIONS:</legend>
                    <div>
                        {LEVELS.map(level => (
                            <React.Fragment key={level}>
                                <input type="checkbox" id={"N" + level} checked={levels.includes(level)} onChange={() => toggleLevel(level)} />
                                <label htmlFor={"N" + level}>N{level}</label>
                            </React.Fragment>
                        ))}
                    </div>
                </fieldset>
                <fieldset className="cnameFieldset">
                    <legend>MODE:</legend>
                    <div>
                        <input type="radio" id="radKanji" name="mode" checked={mode === 'kanji'} onChange={() => changeMode('kanji')} />
                        <label htmlFor="radKanji">Solve For Kanji</label>
                        <input type="radio" id="radKana" name="mode" checked={mode === 'kana'} onChange={() => changeMode('kana')} />
                        <label htmlFor="radKana">Solve For Kana</label>
                    </div>
                </fieldset>
            </div>
            {notice && <p role="alert" className="cnameNotice">{notice}</p>}
            {!listOpen && !quest && <input type="button" value="START" className="cnameBtn cnameBtnStart" onClick={() => nextQuestion(0)} />}
            {paused
                ? <input type="button" value="STOP PRACTICE" className="cnameBtn" onClick={stopPractice} />
                : !listOpen && <input type="button" value={`MISSED WORDS (${missed.length})`} className="cnameBtn" onClick={() => setListOpen(true)} />}
            {listOpen && <MissedWords words={missed} onPractice={startPractice} onClose={() => setListOpen(false)} />}
            {!listOpen && quest && <>
                {skipped && (
                    <p role="status" className="cnameSkipped">
                        Skipped: <strong lang="ja">{skipped.kanji}（{skipped.kana}）</strong> {skipped.meaning}
                    </p>
                )}
                <section className="cnameSection1">
                    <div className="cnameQuestion">
                        <h1 lang="ja">{mode === 'kanji' ? quest.kana : quest.kanji}</h1>
                    </div>
                    <p>{quest.meaning}</p>
                    <p>JLPT N{quest.JLPT}</p>
                    <ul className="cnameChoices" lang="ja">
                        {choices.map((item, index) => (
                            <li key={index}>
                                <button type="button" className="alternative" aria-pressed={picks.includes(index)} onClick={() => togglePick(index)}>{item}</button>
                            </li>
                        ))}
                    </ul>
                </section>
                <section className="cnameSection2">
                    <div className="cnameStreak">Highest Streak <br /> <p>{highestStreak}</p></div>
                    <div className="inputMid">
                        <div id="answer">
                            <input type="button" value="SKIP" className="cnameBtn" onClick={skip} />
                            <input type="text" aria-label="Your answer" placeholder="select from above" value={answer} className="inputField" readOnly />
                            <input type="button" value="CLEAR" className="cnameBtn" onClick={() => setPicks([])} />
                        </div>
                        <input type="button" value="CHECK" className="cnameBtn" onClick={checkAnswer} />
                    </div>
                    {paused
                        ? <div className="cnameStreak">Words Left <br /> <p>{missed.length}</p></div>
                        : <div className="cnameStreak">Current Streak <br /> <p>{currentStreak}</p></div>}
                </section>
            </>}
            <div role="status">
                {result && (
                    <span className={"cnameResult " + (result.correct ? 'correct' : 'wrong')}>
                        <svg viewBox="0 0 24 24" role="img" aria-label={result.correct ? 'Correct' : 'Wrong'}>
                            <path d={result.correct ? 'M4 13l5 5L20 6' : 'M5 5l14 14M19 5L5 19'} />
                        </svg>
                    </span>
                )}
            </div>
        </main>
    )
}

export default Game;
