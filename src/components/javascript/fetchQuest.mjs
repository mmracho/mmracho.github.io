import vocab from '../../data/vocab.json';
import radicals from '../../data/radicals.json';

const HIRAGANA = [...(
    'あいうえおかきくけこさしすせそたちつてとなにぬねのはひふへほまみむめもやゆよらりるれろわをん' +
    'がぎぐげござじずぜぞだぢづでどばびぶべぼぱぴぷぺぽゃゅょっ'
)];
const DECOYS_PER_KANJI = 3;

// Words written only in kana are left out: there is no kanji to solve for.
const words = vocab
    .map(([kanji, kana, meaning, JLPT]) => ({ kanji, kana, meaning, JLPT }))
    .filter(word => /[\u4e00-\u9fff]/.test(word.kanji));

const wordsByLevel = {};
for (const word of words) {
    (wordsByLevel[word.JLPT] ??= []).push(word);
}

// levels: array of JLPT levels, e.g. [5, 4]
function fetchQuest(levels) {
    const word = pickRandom(wordsByLevel[pickRandom(levels)]);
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

export { fetchQuest, isCorrect, words, radicals };
