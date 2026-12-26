// What the player knows, saved in this browser: a score per word, and the day
// it is due to be asked again (see today).
//   below 0: missed. The word is on the review list and stays due.
//   1 to 5: how many times in a row the player knew it when it was due.
//     Each time it comes back after a longer gap. At MASTERED it is mastered.
// A miss sets the score to MISSED. Two right answers take the word off the
// review list, and it starts again from 1.
const WORDS_KEY = 'vocab-game.words';
const OLD_SCORES_KEY = 'vocab-game.scores'; // from before words had a day; see fromOldScores
const DAILY_KEY = 'vocab-game.daily';
const STREAK_KEY = 'vocab-game.highestStreak';
const OPTIONS_KEY = 'vocab-game.options';
const MISSED = -2;
const GAPS = [1, 3, 7, 14, 30]; // days until a word with score 1, 2, ... is due again
const MASTERED = GAPS.length;
const NEW_PER_DAY = 5;

// The date where the player is, as a number that goes up by one at midnight.
function today() {
    const now = new Date();
    return Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86_400_000;
}

const wordId = ({ kanji, kana, JLPT }) => [kanji, kana, JLPT].join('|');

const getScore = (scores, word) => scores[wordId(word)]?.score ?? 0;

const isMastered = ({ score }) => score >= MASTERED;

const isDue = (scores, word, day = today()) => scores[wordId(word)]?.due <= day;

// Returns new scores. The latest miss goes last, which is the review list's order.
function updateScore(scores, word, correct) {
    const id = wordId(word);
    const { [id]: saved, ...others } = scores;
    if (!correct) return { ...others, [id]: { score: MISSED, due: today() } };
    // Known again before it was due: too early to tell if it will be remembered for longer.
    if (saved && !isDue(scores, word)) return scores;
    let score = Math.min((saved?.score ?? 0) + 1, MASTERED);
    if (score < 0) return { ...scores, [id]: { score, due: today() } };
    score ||= 1;
    return { ...scores, [id]: { score, due: today() + GAPS[score - 1] } };
}

// Old scores went from -2 to 3 (mastered) and had no day. Missed and mastered
// words stay so. The others are spread over the coming days, so that they are
// not all due at once.
function fromOldScores(old) {
    const scores = {};
    let known = 0;
    for (const [id, score] of Object.entries(old)) {
        if (score < 0) scores[id] = { score, due: today() };
        else if (score >= 3) scores[id] = { score: MASTERED, due: today() + 1 + known++ % 30 };
        else scores[id] = { score: score || 1, due: today() + 1 + known++ % 14 };
    }
    return scores;
}

// Storage can be blocked (e.g. by privacy settings) or hold something unreadable;
// the game then still works but starts afresh.
function load(key) {
    try {
        return JSON.parse(localStorage.getItem(key));
    } catch {
        return null;
    }
}

function save(key, value) {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch { }
}

const loadScores = () => load(WORDS_KEY) ?? fromOldScores(load(OLD_SCORES_KEY) ?? {});
const saveScores = (scores) => save(WORDS_KEY, scores);

// What was done of today's words. started: ids of the new words asked;
// repeated: how many other words were asked until known.
const loadDone = () => doneToday(load(DAILY_KEY));
const doneToday = (done) => done?.day === today() ? done : { day: today(), started: [], repeated: 0 };
const saveDone = (done) => save(DAILY_KEY, done);

const loadHighestStreak = () => Number(load(STREAK_KEY)) || 0;
const saveHighestStreak = (streak) => save(STREAK_KEY, streak);

// The levels, mode and sound the player chose last.
function loadOptions() {
    const { levels, mode, sound } = load(OPTIONS_KEY) ?? {};
    return {
        levels: Array.isArray(levels) ? [1, 2, 3, 4, 5].filter(level => levels.includes(level)) : [],
        mode: mode === 'kana' ? 'kana' : 'kanji',
        sound: sound !== false,
    };
}
const saveOptions = (options) => save(OPTIONS_KEY, options);

export {
    NEW_PER_DAY, today, wordId, getScore, isMastered, isDue, updateScore, loadScores, saveScores, loadDone, doneToday, saveDone,
    loadHighestStreak, saveHighestStreak, loadOptions, saveOptions,
};
