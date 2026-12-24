// What the player knows: one score per word, saved in this browser.
//   below 0: missed. The word is on the review list and comes back sooner.
//   above 0: known. Each point halves how often the word comes up.
// A miss sets the score to MISSED; each right first try adds a point, so a
// missed word leaves the list after two of them.
const SCORES_KEY = 'vocab-game.scores';
const MISSED = -2;
const MAX_SCORE = 3;

const wordId = ({ kanji, kana, JLPT }) => [kanji, kana, JLPT].join('|');

const getScore = (scores, word) => scores[wordId(word)] ?? 0;

// Returns new scores. The latest miss goes last, which is the review list's order.
function updateScore(scores, word, correct) {
    const { [wordId(word)]: score = 0, ...others } = scores;
    return correct
        ? { ...scores, [wordId(word)]: Math.min(score + 1, MAX_SCORE) }
        : { ...others, [wordId(word)]: MISSED };
}

// Storage can be blocked or hold something unreadable; the game then starts afresh.
function loadScores() {
    try {
        return { ...JSON.parse(localStorage.getItem(SCORES_KEY)) };
    } catch {
        return {};
    }
}

function saveScores(scores) {
    try {
        localStorage.setItem(SCORES_KEY, JSON.stringify(scores));
    } catch { }
}

export { wordId, getScore, updateScore, loadScores, saveScores };
