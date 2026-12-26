import vocab from '../data/vocab.json';
import radicals from '../data/radicals.json';
import otherReadings from '../data/readings.json'; // built by scripts/build_readings.py
import { getScore, isDue, isMastered, today, wordId } from './progress.mjs';

const HIRAGANA = [...(
    'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん' +
    'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっ'
)];
// Kana that are easy to mix up: they sound or look alike.
const CLOSE_KANA = [
    'かが', 'きぎ', 'くぐ', 'けげ', 'こご', 'さざ', 'しじ', 'すず', 'せぜ', 'そぞ', 'ただ', 'てで', 'とど',
    'はばぱ', 'ひびぴ', 'ふぶぷ', 'へべぺ', 'ほぼぽ', 'じぢ', 'ずづ', 'つっ', 'やゃ', 'ゆゅ', 'よょ', 'うお', 'いえ',
    'なに', 'ぬのめ', 'まも', 'みむ', 'らろ', 'りれ', 'るれ', 'われ',
];
const DECOYS_PER_KANJI = 3;
const MISSED_CHANCE = 0.3; // how often a question repeats a missed word, if there is one
const KNOWN = 3; // from this score on, a word does not get any rarer in free play
const RECENT = 4; // a word is not asked again, or after it was shown as new, within this many questions

// Words written only in kana are left out: there is no kanji to solve for.
const words = vocab
    .map(([kanji, kana, meaning, JLPT]) => ({ kanji, kana, meaning, JLPT }))
    .filter(word => /[\u4e00-\u9fff]/.test(word.kanji));

const wordsByLevel = {};
for (const word of words) {
    (wordsByLevel[word.JLPT] ??= []).push(word);
}

const wordsById = new Map(words.map(word => [wordId(word), word]));

// A question for free play: any word, but missed ones more often and known ones less.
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
    } while (isRecent(word) || Math.random() >= 0.5 ** Math.min(Math.max(getScore(scores, word), 0), KNOWN));
    return toQuest(word);
}

// Asks only missed words, from any level. There must be at least one.
function fetchPractice(scores, recent = []) {
    return toQuest(pickNotRecent(missedWords(scores), recent));
}

// The next of today's words: the ones that are due, from any level, with new
// ones from the given levels spread between them. A new word is shown first,
// marked with isNew, and asked once RECENT other words have passed.
// newLeft: how many new words may still be asked today.
// waiting: ids of the new words that were shown but not asked yet, first shown first.
// Returns null when today's words are done.
function fetchDaily(levels, scores, recent = [], newLeft = 0, waiting = []) {
    const isRecent = word => recent.slice(0, RECENT).includes(wordId(word));
    const ready = waiting.find(id => !recent.slice(0, RECENT).includes(id));
    if (ready) return toQuest(wordsById.get(ready));

    const due = dueWords(scores);
    const rested = due.filter(word => !isRecent(word));
    const unseen = levels
        .map(level => unseenWords([level], scores).filter(word => !waiting.includes(wordId(word))))
        .filter(list => list.length > 0);
    const newCount = Math.min(newLeft - waiting.length, unseen.flat().length);
    // Some due words are kept to put between the last new word and its question.
    const spare = Math.max(rested.length - RECENT, 0);
    if (newCount > 0 && Math.random() * (spare + newCount) < newCount) {
        return { ...pickRandom(pickRandom(unseen)), isNew: true };
    }
    if (rested.length > 0) return toQuest(pickRandom(rested));
    // Nothing else is left to put in between.
    if (waiting.length > 0) return toQuest(wordsById.get(waiting[0]));
    return due.length > 0 ? toQuest(pickNotRecent(due, recent)) : null;
}

const wordsIn = (levels) => levels.flatMap(level => wordsByLevel[level]);
const dueWords = (scores, day = today()) => words.filter(word => isDue(scores, word, day));
const unseenWords = (levels, scores) => wordsIn(levels).filter(word => !scores[wordId(word)]);

// On a short list, only the words asked longest ago are left to choose from.
function pickNotRecent(list, recent) {
    const ids = list.map(wordId);
    const skip = recent.filter(id => ids.includes(id)).slice(0, Math.min(RECENT, list.length - 1));
    return pickRandom(list.filter(word => !skip.includes(wordId(word))));
}

// Latest miss first.
function missedWords(scores) {
    return Object.keys(scores)
        .filter(id => scores[id].score < 0 && wordsById.has(id))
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
        choiceKana: getChoiceKana(word),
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

// As many decoys as the answer has kana: close ones first, then any others.
function getChoiceKana({ kanji, kana }) {
    const others = otherReadings[`${kanji}【${kana}】`] ?? [];
    const close = closeKana(kana);
    const rest = HIRAGANA.filter(char => !kana.includes(char) && !close.includes(char));
    const choices = [...kana];
    for (const char of [...shuffle(close), ...shuffle(rest)]) {
        if (choices.length === kana.length * 2) break;
        if (!others.some(reading => canSpell(reading, [...choices, char]))) choices.push(char);
    }
    return shuffle(choices);
}

// Kana that a player could pick by mistake. Leaving out or adding a long う or a
// small っ is common too, e.g. しゅじん and しゅうじん.
function closeKana(kana) {
    const close = CLOSE_KANA.filter(group => [...group].some(char => kana.includes(char))).join('') +
        (/[おこそとのほもよろごぞどぼぽょくすつぬふむゆるぐずぶぷゅ]/.test(kana) ? 'う' : '') +
        (/.[かきくけこさしすせそたちつてとぱぴぷぺぽ]/.test(kana) ? 'っ' : '');
    return [...new Set(close)].filter(char => !kana.includes(char));
}

function canSpell(text, tiles) {
    const left = [...tiles];
    return [...text].every(char => {
        const index = left.indexOf(char);
        if (index >= 0) left.splice(index, 1);
        return index >= 0;
    });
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

export {
    fetchQuest, fetchPractice, fetchDaily, missedWords, dueWords, unseenWords, levelProgress, isCorrect, words, radicals, getChoiceKana, canSpell,
};
