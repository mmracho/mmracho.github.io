import { fetchPractice, fetchQuest, isCorrect, missedWords, words, radicals } from './fetchQuest.mjs';
import { updateScore, wordId } from './progress.mjs';

const count = (chars, char) => [...chars].filter(c => c === char).length;

test('every word is complete', () => {
    const broken = words.filter(word =>
        !/^[ぁ-ゖァ-ヺー]+$/.test(word.kana) ||
        !/^[\u4e00-\u9fffぁ-ゖァ-ヺー々]+$/.test(word.kanji) ||
        !word.meaning.trim() ||
        word.meaning.startsWith('#') || // a spreadsheet error, e.g. #NAME?
        ![1, 2, 3, 4, 5].includes(word.JLPT)
    );
    expect(broken).toEqual([]);
});

test('every kanji has radicals (if not, run scripts/build_radicals.py)', () => {
    const kanji = new Set(words.flatMap(word => word.kanji.match(/[\u4e00-\u9fff]/g)));
    expect([...kanji].filter(char => !radicals[char])).toEqual([]);
});

test('questions use the selected levels and can always be solved', () => {
    for (let i = 0; i < 300; i++) {
        const quest = fetchQuest([5, 3]);
        expect([5, 3]).toContain(quest.JLPT);
        for (const [answer, choices] of [[quest.kanji, quest.choiceKanji], [quest.kana, quest.choiceKana]]) {
            for (const char of answer) {
                expect(count(choices, char)).toBeGreaterThanOrEqual(count(answer, char));
            }
            expect(choices.length).toBeGreaterThan([...answer].length);
        }
    }
});

test('accepts another word with the same prompt and meaning', () => {
    const find = (kanji, kana) => words.find(word => word.kanji === kanji && word.kana === kana);
    expect(isCorrect(find('私', 'わたし'), 'kana', 'わたし')).toBe(true);
    expect(isCorrect(find('私', 'わたし'), 'kana', 'わたくし')).toBe(true);
    // Same kanji, different meaning: 角 is かく (angle) or かど (corner).
    expect(find('角', 'かく')).toBeDefined();
    expect(isCorrect(find('角', 'かど'), 'kana', 'かく')).toBe(false);
    expect(isCorrect(find('私', 'わたし'), 'kana', '')).toBe(false);
});

const n5 = words.filter(word => word.JLPT === 5);
const missedOnce = (...missed) => missed.reduce((scores, word) => updateScore(scores, word, false), {});
const ask = (times, next) => Array.from({ length: times }, () => wordId(next()));

test('word ids are unique', () => {
    expect(new Set(words.map(wordId)).size).toBe(words.length);
});

test('missed words come back sooner, on the selected levels only', () => {
    const scores = missedOnce(n5[0]);
    const isMissed = id => id === wordId(n5[0]);
    // About 300 of 1000 expected; about 2 without the repeats.
    expect(ask(1000, () => fetchQuest([5], scores)).filter(isMissed).length).toBeGreaterThan(200);
    expect(ask(300, () => fetchQuest([4], scores)).filter(isMissed)).toEqual([]);
    expect(ask(300, () => fetchQuest([5], scores, [wordId(n5[0])])).filter(isMissed)).toEqual([]);
});

test('known words come up less often', () => {
    const known = n5.slice(0, n5.length / 2);
    let scores = {};
    for (let i = 0; i < 5; i++) known.forEach(word => { scores = updateScore(scores, word, true); });
    const knownIds = new Set(known.map(wordId));
    // About 111 of 1000 expected; about 500 if all were equal.
    const asked = ask(1000, () => fetchQuest([5], scores)).filter(id => knownIds.has(id)).length;
    expect(asked).toBeGreaterThan(20);
    expect(asked).toBeLessThan(250);
});

test('practice asks only missed words and does not repeat one straight away', () => {
    const [a, b, c] = n5;
    const scores = missedOnce(a, b);
    expect(missedWords(scores)).toEqual([b, a]);
    expect(new Set(ask(50, () => fetchPractice(scores, [wordId(c), wordId(a)])))).toEqual(new Set([wordId(b)]));
    expect(wordId(fetchPractice(missedOnce(a), [wordId(a)]))).toBe(wordId(a));
});

test('a missed word leaves the list after two right answers', () => {
    let scores = updateScore(missedOnce(n5[0]), n5[0], true);
    expect(missedWords(scores)).toHaveLength(1);
    scores = updateScore(scores, n5[0], true);
    expect(missedWords(scores)).toEqual([]);
});
