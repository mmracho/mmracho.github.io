// What the player knows: one score per word, saved in this browser.
//   below 0: missed. The word is on the review list and comes back sooner.
//   above 0: known. Each point halves how often the word comes up.
// A miss sets the score to MISSED; each right first try adds a point, so a
// missed word leaves the list after two of them. At MAX_SCORE it is mastered.
const SCORES_KEY = 'vocab-game.scores';
const STREAK_KEY = 'vocab-game.highestStreak';
const OPTIONS_KEY = 'vocab-game.options';
const MISSED = -2;
const MAX_SCORE = 3;

const wordId = ({ kanji, kana, JLPT }) => [kanji, kana, JLPT].join('|');

const getScore = (scores, word) => scores[wordId(word)] ?? 0;

const isMastered = (score) => score >= MAX_SCORE;

// Returns new scores. The latest miss goes last, which is the review list's order.
function updateScore(scores, word, correct) {
    const { [wordId(word)]: score = 0, ...others } = scores;
    return correct
        ? { ...scores, [wordId(word)]: Math.min(score + 1, MAX_SCORE) }
        : { ...others, [wordId(word)]: MISSED };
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

const loadScores = () => ({ ...load(SCORES_KEY) });
const saveScores = (scores) => save(SCORES_KEY, scores);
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
    wordId, getScore, isMastered, updateScore, loadScores, saveScores,
    loadHighestStreak, saveHighestStreak, loadOptions, saveOptions,
};
