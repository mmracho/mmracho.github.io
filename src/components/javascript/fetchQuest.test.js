import { fetchQuest, isCorrect, words, radicals } from './fetchQuest.mjs';

const count = (chars, char) => [...chars].filter(c => c === char).length;

test('every word is complete', () => {
    const broken = words.filter(word =>
        !/^[ぁ-ゖァ-ヺー]+$/.test(word.kana) ||
        !/^[\u4e00-\u9fffぁ-ゖァ-ヺー々]+$/.test(word.kanji) ||
        !word.meaning.trim() ||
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
    // Same kanji, different meaning: 灰 is あく (lye) or はい (ash).
    expect(isCorrect(find('灰', 'はい'), 'kana', 'あく')).toBe(false);
    expect(isCorrect(find('私', 'わたし'), 'kana', '')).toBe(false);
});
