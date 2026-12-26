import { useEffect, useRef, useState } from 'react';
import {
    dueWords, fetchDaily, fetchPractice, fetchQuest, isCorrect, levelProgress, missedWords, unseenWords,
} from './fetchQuest.mjs';
import {
    doneToday, isDue, loadDone, loadHighestStreak, loadOptions, loadScores, NEW_PER_DAY,
    saveDone, saveHighestStreak, saveOptions, saveScores, today, updateScore, wordId,
} from './progress.mjs';
import { speak, stopSpeaking } from './speak.mjs';

const NO_LEVEL = "Please select at least one JLPT level.";
const DOUBLE_TAP = 500; // ms
const MISSED_WORDS = 'missed words'; // marks the browser history entry of the list and practice

const forEachMode = (load) => () => ({ kanji: load('kanji'), kana: load('kana') });
const newLeft = (done) => NEW_PER_DAY - done.started.length;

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
    const [allScores, setAllScores] = useState(forEachMode(loadScores)); // for each mode, see progress.mjs
    const [revealed, setRevealed] = useState(false); // the answer was wrong: the right one is shown until Next
    const [afterNext, setAfterNext] = useState(false); // this question came after Next, not after an answer
    const [inDaily, setInDaily] = useState(false); // playing today's words, not free play
    const [allDone, setAllDone] = useState(forEachMode(loadDone)); // what is done of today's words in each mode; may be from an earlier day
    const [, setDay] = useState(today);
    const [failed, setFailed] = useState(false); // the current question no longer counts as known
    const [listOpen, setListOpen] = useState(() => history.state === MISSED_WORDS);
    const [paused, setPaused] = useState(null); // the game to return to while practicing missed words
    const recent = useRef([]); // ids of the words asked, latest first
    const newShown = useRef([]); // of today's words: ids of the new ones shown but not asked yet
    const lastSwap = useRef(-Infinity); // when a button was last replaced by one that a double tap must not press

    useEffect(() => {
        if (!result) return;
        const timer = setTimeout(() => setResult(null), 1000);
        return () => clearTimeout(timer);
    }, [result]);

    useEffect(() => saveOptions({ levels, mode, sound }), [levels, mode, sound]);

    // A new word that is only shown has no tiles.
    const choices = (mode === 'kanji' ? quest?.choiceKanji : quest?.choiceKana) ?? [];
    const answer = picks.map(index => choices[index]).join('');

    const scores = allScores[mode];
    const missed = missedWords(scores);

    // A phone can keep the page open for days: show the new day's words on return.
    useEffect(() => {
        const showToday = () => setDay(today());
        document.addEventListener('visibilitychange', showToday);
        return () => document.removeEventListener('visibilitychange', showToday);
    }, []);

    const done = doneToday(allDone[mode]);
    const daily = {
        ...done,
        due: dueWords(scores).length,
        fresh: Math.min(newLeft(done), unseenWords(levels, scores).length),
        newLeft: newLeft(done),
        tomorrow: dueWords(scores, today() + 1).length,
    };

    const showQuestion = (newQuest) => {
        recent.current = [wordId(newQuest), ...recent.current.filter(id => id !== wordId(newQuest))];
        setQuest(newQuest);
        setPicks([]);
        setSkipped(null);
        setRevealed(false);
        setAfterNext(false);
        setFailed(false);
    }

    const changeScores = (newScores) => {
        setAllScores({ ...allScores, [mode]: newScores });
        saveScores(mode, newScores);
    }

    const changeDone = (newDone) => {
        setAllDone({ ...allDone, [mode]: newDone });
        saveDone(mode, newDone);
    }

    const scoreWith = (correct) => updateScore(scores, quest, correct, inDaily && !paused);

    // What is done of today's words once the current question has these scores.
    const doneWith = (newScores) => {
        const id = wordId(quest);
        if (!scores[id]) return { ...done, started: [...done.started, id] };
        const known = isDue(scores, quest) && !isDue(newScores, quest);
        return known && !done.started.includes(id) ? { ...done, repeated: done.repeated + 1 } : done;
    }

    // Sets the streak and shows a new question, unless there is none without
    // selecting a level. Practice leaves the streak alone.
    // newScores: the scores of this mode after the last question.
    // answered: the word to read aloud, if one was just answered or skipped.
    // newMode: only for free play.
    const nextQuestion = (streak, { newScores = scores, answered, playDaily = inDaily, newMode = mode } = {}) => {
        const needsLevel = !paused && (playDaily ? !inDaily && daily.due === 0 : true);
        if (needsLevel && levels.length === 0) {
            setNotice(NO_LEVEL);
            return false;
        }
        if (newScores !== scores) changeScores(newScores);
        if (paused) {
            if (answered) readAloud(answered);
            if (missedWords(newScores).length > 0) {
                showQuestion(fetchPractice(newScores, recent.current));
            } else {
                stopPractice();
                setListOpen(true);
            }
            return true;
        }
        setCurrentStreak(streak);
        if (streak > highestStreak) {
            setHighestStreak(streak);
            saveHighestStreak(streak);
        }
        let newQuest;
        if (playDaily) {
            const newDone = newScores !== scores ? doneWith(newScores) : done;
            if (newScores !== scores) changeDone(newDone);
            const waiting = inDaily ? newShown.current : [];
            newQuest = fetchDaily(levels, newScores, recent.current, newLeft(newDone), waiting);
            newShown.current = newQuest?.isNew
                ? [...waiting, wordId(newQuest)]
                : waiting.filter(id => newQuest && id !== wordId(newQuest));
        } else {
            newQuest = fetchQuest(levels, newMode === mode ? newScores : allScores[newMode], recent.current);
        }
        setMode(newMode);
        setInDaily(playDaily && newQuest !== null);
        if (newQuest) showQuestion(newQuest);
        else setQuest(null); // today's words are done
        if (newQuest?.isNew) lastSwap.current = performance.now();
        if (answered) readAloud(answered, newQuest);
        else if (newQuest?.isNew && sound) speak(newQuest);
        return true;
    }

    const startPractice = () => {
        setPaused({ quest, picks, revealed });
        setNotice('');
        setListOpen(false);
        showQuestion(fetchPractice(scores, recent.current));
    }

    const stopPractice = () => {
        if (paused.quest) showQuestion(paused.quest);
        else setQuest(null);
        setPicks(paused.picks);
        setRevealed(paused.revealed);
        setPaused(null);
    }

    // Back to the start screen. The question on screen does not count.
    const stop = () => {
        setQuest(null);
        setInDaily(false);
        setNotice('');
        setResult(null);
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
        if (quest) nextQuestion(0, { newMode });
        else setMode(newMode);
    }

    // A new word on screen is read after the word that was answered.
    const readAloud = (word, newQuest) => {
        setLastWord(word);
        if (sound) speak(word, ...(newQuest?.isNew ? [newQuest] : []));
    }

    const toggleSound = () => {
        if (sound) stopSpeaking();
        setSound(!sound);
    }

    // Skip and Next take the place of a button just tapped, so the second tap of
    // a double tap would mark the next word as missed, or hide the right answer or a new word.
    const isDoubleTap = () => performance.now() - lastSwap.current < DOUBLE_TAP;

    const skip = () => {
        if (isDoubleTap()) return;
        if (!nextQuestion(0, { newScores: scoreWith(false), answered: quest })) return;
        lastSwap.current = performance.now();
        setSkipped(quest);
        // The last word left comes straight back, with its answer still on screen.
        setFailed(recent.current[0] === wordId(quest));
    }

    // Leaves a wrong answer, which has been scored already, or a new word.
    const next = () => {
        if (isDoubleTap() || !nextQuestion(currentStreak)) return;
        lastSwap.current = performance.now();
        setAfterNext(true);
    }

    const togglePick = (index) => {
        setPicks(picks.includes(index) ? picks.filter(i => i !== index) : [...picks, index]);
    }

    const miss = () => {
        const newScores = scoreWith(false);
        changeScores(newScores);
        if (inDaily && !paused) changeDone(doneWith(newScores));
    }

    const showResult = (correct) => setResult(last => ({ correct, id: (last?.id ?? 0) + 1 }));

    const checkAnswer = () => {
        // Nothing picked: most likely the second tap of a double tap, on the next question.
        if (picks.length === 0) return;
        if (!isCorrect(quest, mode, answer)) {
            lastSwap.current = performance.now();
            showResult(false);
            setRevealed(true);
            readAloud(quest);
            miss();
            if (!paused) setCurrentStreak(0);
        } else if (nextQuestion(currentStreak + 1, {
            newScores: failed ? scores : scoreWith(true),
            // Some words have several right readings: read the one the player gave.
            answered: mode === 'kana' ? { ...quest, kana: answer } : quest,
        })) {
            showResult(true);
        }
    }

    return {
        mode, levels, sound, quest, picks, choices, answer, currentStreak, highestStreak, skipped, revealed, afterNext, result, notice, missed, listOpen,
        practicing: paused !== null,
        progress: levelProgress(scores),
        canHearLast: lastWord !== null,
        hearLast: () => speak(lastWord),
        hearNew: () => speak(quest),
        inDaily, daily,
        startDaily: () => nextQuestion(0, { playDaily: true }),
        startFreePlay: () => nextQuestion(0, { playDaily: false }),
        openList: () => setListOpen(true),
        closeList: () => setListOpen(false),
        clearPicks: () => setPicks([]),
        stop, startPractice, stopPractice, toggleLevel, changeMode, toggleSound, togglePick, skip, next, checkAnswer,
    };
}

export default useGame;
