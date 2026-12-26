import { useEffect, useRef, useState } from 'react';
import { fetchPractice, fetchQuest, isCorrect, levelProgress, missedWords } from './fetchQuest.mjs';
import {
    loadHighestStreak, loadOptions, loadScores, saveHighestStreak, saveOptions, saveScores, updateScore, wordId,
} from './progress.mjs';
import { speak, stopSpeaking } from './speak.mjs';

const NO_LEVEL = "Please select at least one JLPT level.";
const DOUBLE_TAP = 500; // ms
const MISSED_WORDS = 'missed words'; // marks the browser history entry of the list and practice

// The rules of the game: what is on screen and what each button does.
// The components only draw what this returns.
function useGame() {
    const [mode, setMode] = useState(() => loadOptions().mode); // the side being solved: 'kanji' or 'kana'
    const [levels, setLevels] = useState(() => loadOptions().levels);
    const [sound, setSound] = useState(() => loadOptions().sound); // read words aloud without being asked
    const [quest, setQuest] = useState(null);
    const [picks, setPicks] = useState([]); // indexes of the picked tiles, in order
    const [currentStreak, setCurrentStreak] = useState(0);
    const [highestStreak, setHighestStreak] = useState(loadHighestStreak);
    const [skipped, setSkipped] = useState(null); // the question just skipped
    const [lastWord, setLastWord] = useState(null); // the last word answered or skipped
    const [result, setResult] = useState(null); // { correct, id } of the last check; the id is new for every check
    const [notice, setNotice] = useState('');
    const [scores, setScores] = useState(loadScores);
    const [revealed, setRevealed] = useState(false); // the answer was wrong: the right one is shown until Next
    const [afterMiss, setAfterMiss] = useState(false); // the question before this one was answered wrong
    const [failed, setFailed] = useState(false); // the current question no longer counts as known
    const [listOpen, setListOpen] = useState(() => history.state === MISSED_WORDS);
    const [paused, setPaused] = useState(null); // the game to return to while practicing missed words
    const recent = useRef([]); // ids of the words asked, latest first
    const lastMiss = useRef(-Infinity); // when Skip, Next or a wrong Check last worked

    useEffect(() => {
        if (!result) return;
        const timer = setTimeout(() => setResult(null), 1000);
        return () => clearTimeout(timer);
    }, [result]);

    // A mode chosen while practicing only lasts until practice ends.
    const lastingMode = paused ? paused.mode : mode;
    useEffect(() => saveOptions({ levels, mode: lastingMode, sound }), [levels, lastingMode, sound]);

    const choices = quest ? (mode === 'kanji' ? quest.choiceKanji : quest.choiceKana) : [];
    const answer = picks.map(index => choices[index]).join('');

    const missed = missedWords(scores);

    const showQuestion = (newQuest) => {
        recent.current = [wordId(newQuest), ...recent.current.filter(id => id !== wordId(newQuest))];
        setQuest(newQuest);
        setPicks([]);
        setSkipped(null);
        setRevealed(false);
        setAfterMiss(false);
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
        setPaused({ quest, mode, picks, revealed });
        setNotice('');
        setListOpen(false);
        showQuestion(fetchPractice(scores, recent.current));
    }

    const stopPractice = () => {
        if (paused.quest) showQuestion(paused.quest);
        else setQuest(null);
        setMode(paused.mode);
        setPicks(paused.picks);
        setRevealed(paused.revealed);
        setPaused(null);
    }

    // The list and practice share one step in the browser history, so the
    // browser's Back button returns to the game instead of leaving the site.
    const inMissedWords = listOpen || paused !== null;
    useEffect(() => {
        if (inMissedWords === (history.state === MISSED_WORDS)) return;
        if (inMissedWords) history.pushState(MISSED_WORDS, '');
        else history.back();
    }, [inMissedWords]);

    // Runs after every render, because stopPractice needs the latest state.
    useEffect(() => {
        const followHistory = () => {
            if (paused) stopPractice();
            setListOpen(history.state === MISSED_WORDS);
        };
        window.addEventListener('popstate', followHistory);
        return () => window.removeEventListener('popstate', followHistory);
    });

    const toggleLevel = (level) => {
        setNotice('');
        setLevels(levels.includes(level) ? levels.filter(l => l !== level) : [...levels, level]);
    }

    const changeMode = (newMode) => {
        if (!quest || nextQuestion(0)) setMode(newMode);
    }

    const readAloud = (word) => {
        setLastWord(word);
        if (sound) speak(word);
    }

    const toggleSound = () => {
        if (sound) stopSpeaking();
        setSound(!sound);
    }

    // Skip and Next take the place of a button just tapped, so the second tap of
    // a double tap would mark the next word as missed, or hide the right answer.
    const isDoubleTap = () => performance.now() - lastMiss.current < DOUBLE_TAP;

    const skip = () => {
        if (isDoubleTap()) return;
        if (!nextQuestion(0, updateScore(scores, quest, false))) return;
        lastMiss.current = performance.now();
        setSkipped(quest);
        readAloud(quest);
        // The last missed word comes straight back, with its answer still on screen.
        setFailed(paused !== null && missed.length === 1);
    }

    // Leaves a wrong answer, which has been scored already.
    const next = () => {
        if (isDoubleTap() || !nextQuestion(0)) return;
        lastMiss.current = performance.now();
        setAfterMiss(true);
    }

    const togglePick = (index) => {
        setPicks(picks.includes(index) ? picks.filter(i => i !== index) : [...picks, index]);
    }

    const showResult = (correct) => setResult(last => ({ correct, id: (last?.id ?? 0) + 1 }));

    const checkAnswer = () => {
        // Nothing picked: most likely the second tap of a double tap, on the next question.
        if (picks.length === 0) return;
        if (!isCorrect(quest, mode, answer)) {
            lastMiss.current = performance.now();
            showResult(false);
            setRevealed(true);
            readAloud(quest);
            changeScores(updateScore(scores, quest, false));
            if (!paused) setCurrentStreak(0);
        } else if (nextQuestion(currentStreak + 1, failed ? scores : updateScore(scores, quest, true))) {
            showResult(true);
            // Some words have several right readings: read the one the player gave.
            readAloud(mode === 'kana' ? { ...quest, kana: answer } : quest);
        }
    }

    return {
        mode, levels, sound, quest, picks, choices, answer, currentStreak, highestStreak, skipped, revealed, afterMiss, result, notice, missed, listOpen,
        practicing: paused !== null,
        progress: levelProgress(scores),
        canHearLast: lastWord !== null,
        hearLast: () => speak(lastWord),
        start: () => nextQuestion(0),
        openList: () => setListOpen(true),
        closeList: () => setListOpen(false),
        clearPicks: () => setPicks([]),
        startPractice, stopPractice, toggleLevel, changeMode, toggleSound, togglePick, skip, next, checkAnswer,
    };
}

export default useGame;
