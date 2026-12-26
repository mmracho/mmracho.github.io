import vocab from '../data/vocab.json';
import radicals from '../data/radicals.json';
import { getScore, isMastered, wordId } from './progress.mjs';

const HIRAGANA = [...(
    'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん' +
    'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっ'
)];
const DECOYS_PER_KANJI = 3;
const MISSED_CHANCE = 0.3; // how often a question repeats a missed word, if there is one
const RECENT = 4; // a word is not asked again within this many questions

// Words written only in kana are left out: there is no kanji to solve for.
const words = vocab
    .map(([kanji, kana, meaning, JLPT]) => ({ kanji, kana, meaning, JLPT }))
    .filter(word => /[\u4e00-\u9fff]/.test(word.kanji));

const wordsByLevel = {};
for (const word of words) {
    (wordsByLevel[word.JLPT] ??= []).push(word);
}

const wordsById = new Map(words.map(word => [wordId(word), word]));

// levels: array of JLPT levels, e.g. [5, 4]
// scores: see progress.mjs
// recent: ids of the words asked before, latest first
function fetchQuest(levels, scores = {}, recent = []) {
    const isRecent = word => recent.slice(0, RECENT).includes(wordId(word));
    const missed = missedWords(scores).filter(word => levels.includes(word.JLPT) && !isRecent(word));
    if (missed.length > 0 && Math.random() < MISSED_CHANCE) return toQuest(pickRandom(missed));

    let word;
    do {
        word = pickRandom(wordsByLevel[pickRandom(levels)]);
    } while (isRecent(word) || Math.random() >= 0.5 ** Math.max(getScore(scores, word), 0));
    return toQuest(word);
}

// Asks only missed words, from any level. There must be at least one.
function fetchPractice(scores, recent = []) {
    const missed = missedWords(scores);
    // On a short list, only the words asked longest ago are left to choose from.
    const missedIds = missed.map(wordId);
    const skip = recent.filter(id => missedIds.includes(id)).slice(0, Math.min(RECENT, missed.length - 1));
    return toQuest(pickRandom(missed.filter(word => !skip.includes(wordId(word)))));
}

// Latest miss first.
function missedWords(scores) {
    return Object.keys(scores)
        .filter(id => scores[id] < 0 && wordsById.has(id))
        .map(id => wordsById.get(id))
        .reverse();
}

// For each level: how many words it has, and how many of them the player has
// mastered or at least started, meaning asked and scored but not mastered.
function levelProgress(scores) {
    const progress = {};
    for (const level in wordsByLevel) {
        progress[level] = { total: wordsByLevel[level].length, mastered: 0, started: 0 };
    }
    for (const id in scores) {
        const word = wordsById.get(id);
        if (word) progress[word.JLPT][isMastered(scores[id]) ? 'mastered' : 'started']++;
    }
    return progress;
}

function toQuest(word) {
    return {
        ...word,
        choiceKanji: getChoiceKanji(word.kanji),
        choiceKana: getChoiceKana(word.kana),
    };
}

// field: the side being solved, 'kanji' or 'kana'.
// Another word is also right when it has the same prompt and shares a meaning,
// e.g. 私 can be read わたし or わたくし.
function isCorrect(quest, field, answer) {
    if (answer === quest[field]) return true;
    const prompt = field === 'kanji' ? 'kana' : 'kanji';
    const meanings = splitMeaning(quest.meaning);
    return words.some(word =>
        word[field] === answer &&
        word[prompt] === quest[prompt] &&
        splitMeaning(word.meaning).some(meaning => meanings.includes(meaning))
    );
}

// "(hon) Aunt, lady" -> ["aunt", "lady"]
function splitMeaning(meaning) {
    return meaning
        .toLowerCase()
        .replace(/\([^)]*\)/g, '')
        .split(',')
        .map(part => part.trim())
        .filter(Boolean);
}

function getChoiceKanji(kanji) {
    const choices = new Set(kanji);
    for (const char of new Set(kanji)) {
        similarKanji(char)
            .filter(other => !choices.has(other))
            .slice(0, DECOYS_PER_KANJI)
            .forEach(other => choices.add(other));
    }
    return shuffle(withRepeats(kanji, choices));
}

// Other kanji, most shared radicals first, ties in random order.
function similarKanji(kanji) {
    const target = radicals[kanji];
    if (!target) return [];
    const scored = Object.entries(radicals).map(([other, parts]) => {
        const shared = [...parts].filter(part => target.includes(part)).length;
        return [other, shared / (target.length + parts.length - shared)];
    });
    return shuffle(scored).sort((a, b) => b[1] - a[1]).map(([other]) => other);
}

function getChoiceKana(kana) {
    const decoys = shuffle(HIRAGANA.filter(char => !kana.includes(char)));
    return shuffle([...kana, ...decoys.slice(0, kana.length)]);
}

// One tile per choice, plus an extra tile for each character the answer repeats.
function withRepeats(answer, choices) {
    const extras = [...answer].filter((char, index) => answer.indexOf(char) !== index);
    return [...choices, ...extras];
}

function pickRandom(array) {
    return array[Math.floor(Math.random() * array.length)];
}

function shuffle(array) {
    for (let i = array.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
}

export { fetchQuest, fetchPractice, missedWords, levelProgress, isCorrect, words, radicals };
