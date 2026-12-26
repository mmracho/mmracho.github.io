import otherReadings from '../data/readings.json';
import {
    canSpell, fetchDaily, fetchPractice, fetchQuest, getChoiceKana, isCorrect, missedWords, words, radicals,
} from './fetchQuest.mjs';
import { today, updateScore, wordId } from './progress.mjs';

const setDay = (days) => vi.useFakeTimers({ toFake: ['Date'], now: new Date(2027, 0, 1 + days, 12) });
beforeEach(() => setDay(0));
afterEach(() => vi.useRealTimers());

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
    for (const day of [0, 1, 4]) {
        setDay(day);
        known.forEach(word => { scores = updateScore(scores, word, true, true); });
    }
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

test('a known word comes back after 1, 3, 7, 14 and then every 30 days', () => {
    const [word] = n5;
    let scores = {};
    let day = 0;
    for (const gap of [1, 3, 7, 14, 30, 30]) {
        setDay(day);
        scores = updateScore(scores, word, true, true);
        expect(scores[wordId(word)].due - today()).toBe(gap);
        setDay(day + gap - 1);
        expect(updateScore(scores, word, true, true)).toBe(scores); // too early to count
        day += gap;
    }
    scores = updateScore(scores, word, false, true);
    expect(scores[wordId(word)]).toEqual({ score: -2, due: today() });
});

test('free play adds no words for today and starts only the ones missed', () => {
    const [word] = n5;
    expect(updateScore({}, word, true)).toEqual({});
    const missed = updateScore({}, word, false);
    expect(missed[wordId(word)]).toEqual({ score: -2, due: today() + 1 });
    // Practicing it works right away.
    const known = updateScore(updateScore(missed, word, true), word, true);
    expect(known[wordId(word)]).toEqual({ score: 1, due: today() + 1 });
});

test("a day starts at the player's midnight", () => {
    vi.setSystemTime(new Date(2027, 0, 1, 23, 59));
    const day = today();
    vi.setSystemTime(new Date(2027, 0, 2, 0, 1));
    expect(today()).toBe(day + 1);
});

describe("today's words", () => {
    const n5 = words.filter(word => word.JLPT === 5);
    const n4 = words.filter(word => word.JLPT === 4);
    const [a, b] = n5;
    const missedToday = (scores, word) => updateScore(scores, word, false, true);

    test('are due from every level, and new from the selected levels', () => {
        expect(wordId(fetchDaily([5], missedToday({}, n4[0]), [], 0))).toBe(wordId(n4[0]));
        const scores = missedToday({}, a);
        expect(fetchDaily([5], scores, [], 10)).toMatchObject({ JLPT: 5, isNew: true });
        const fresh = fetchDaily([5], scores, [wordId(a)], 10); // a was just asked
        expect(fresh.isNew).toBe(true);
        expect(scores[wordId(fresh)]).toBeUndefined();
        expect(wordId(fetchDaily([5], scores, [wordId(a)], 0))).toBe(wordId(a));
        expect(fetchDaily([5], updateScore({}, b, true, true), [], 0)).toBeNull();
    });

    // Plays a day where every answer is right. Returns what was on screen, in order.
    const playDay = (dueCount, newLeft) => {
        let scores = Object.fromEntries(n4.slice(0, dueCount).map(word => [wordId(word), { score: 1, due: today() }]));
        let [recent, waiting, shown] = [[], [], []];
        for (;;) {
            const quest = fetchDaily([5], scores, recent, newLeft, waiting);
            if (!quest) return shown;
            const id = wordId(quest);
            shown.push({ id, isNew: Boolean(quest.isNew) });
            recent = [id, ...recent.filter(other => other !== id)];
            if (quest.isNew) {
                waiting = [...waiting, id];
            } else {
                waiting = waiting.filter(other => other !== id);
                if (!scores[id]) newLeft--;
                scores = updateScore(scores, quest, true, true);
            }
        }
    };

    test('show each new word once, then ask it after 4 other words', () => {
        for (let i = 0; i < 3; i++) {
            const shown = playDay(12, 5);
            const cards = shown.filter(({ isNew }) => isNew);
            expect(cards).toHaveLength(5);
            expect(shown).toHaveLength(12 + 5 * 2);
            for (const card of cards) {
                const asked = shown.findIndex(({ id, isNew }) => id === card.id && !isNew);
                const between = asked - shown.indexOf(card) - 1;
                expect(between).toBeGreaterThanOrEqual(4);
            }
        }
    });

    test('spread new words between the ones to repeat', () => {
        const scores = Object.fromEntries(n4.slice(0, 9).map(word => [wordId(word), { score: 1, due: today() }]));
        const random = vi.spyOn(Math, 'random');
        // 5 new and 9 due, of which 4 are kept for last: each kind comes next half of the time.
        for (const [value, isNew] of [[0.49, true], [0.51, false]]) {
            random.mockReturnValue(value);
            expect(Boolean(fetchDaily([5], scores, [], 5).isNew)).toBe(isNew);
        }
        random.mockRestore();
    });

    test('without words to repeat, all new words are shown before the first is asked', () => {
        expect(playDay(0, 5).map(({ isNew }) => isNew)).toEqual([...Array(5).fill(true), ...Array(5).fill(false)]);
        expect(playDay(0, 1).map(({ isNew }) => isNew)).toEqual([true, false]);
    });
});

test('kana tiles include close ones, e.g. か and が', () => {
    const find = (kanji) => words.find(word => word.kanji === kanji);
    const tiles = (kanji) => new Set(Array.from({ length: 50 }, () => getChoiceKana(find(kanji))).flat());
    expect(tiles('学校')).toEqual(new Set('がっこうかごつお')); // がっこう
    expect([...tiles('建物')]).toEqual(expect.arrayContaining([...'だでまぬうっ'])); // たてもの
});

test('kana tiles never spell another reading of the word', () => {
    // Without the check, 入口 (いりくち) would often get ぐ, and いりぐち is right too.
    expect(otherReadings['入口【いりくち】']).toContain('いりぐち');
    const spelled = [];
    for (const word of words) {
        const others = otherReadings[`${word.kanji}【${word.kana}】`] ?? [];
        for (let i = 0; others.length > 0 && i < 10; i++) {
            const choiceKana = getChoiceKana(word);
            expect(choiceKana).toHaveLength(word.kana.length * 2);
            spelled.push(...others.filter(reading => canSpell(reading, choiceKana)));
        }
    }
    expect(spelled).toEqual([]);
});
