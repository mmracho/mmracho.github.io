import { act, cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync } from 'node:fs';
import Game from './Game.jsx';
import speech from '../data/speech.json';
import { fetchQuest, words } from '../game/fetchQuest.mjs';
import { today, wordId } from '../game/progress.mjs';

vi.mock('../game/fetchQuest.mjs', async (importActual) => ({
    ...await importActual(),
    fetchQuest: vi.fn(),
}));

const quest = {
    kanji: '母', kana: 'はは', meaning: 'mother', JLPT: 5,
    choiceKanji: ['父', '母', '毎', '海'],
    // 12 tiles: tile 1 must stay separate from tiles 10 and 11.
    choiceKana: ['あ', 'は', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'は', 'こ'],
};

// The start screen has the short names.
const KANJI = /^(Solve for )?kanji$/i;
const KANA = /^(Solve for )?kana$/i;
const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const tile = (index) => screen.getAllByRole('listitem')[index].firstChild;
const answer = () => screen.getByLabelText('Your answer').textContent;
const streaks = () => ['Highest streak', 'Current streak']
    .map(label => Number(screen.getByText(label).querySelector('b').textContent));

const realNow = performance.now.bind(performance);
let timePassed = 0; // ms added to the clock

beforeEach(() => {
    vi.useRealTimers();
    vi.spyOn(performance, 'now').mockImplementation(() => realNow() + timePassed);
    // jsdom has no sound.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
    localStorage.clear();
    history.replaceState(null, '');
    fetchQuest.mockReset().mockReturnValue(quest);
    render(<Game />);
});

test('asks for a level before starting', async () => {
    await click('Free play');
    expect(screen.getByRole('alert')).toHaveTextContent('select at least one JLPT level');
    await userEvent.click(screen.getByLabelText('N5'));
    expect(screen.queryByRole('alert')).toBeNull();
    await click('Free play');
    expect(fetchQuest).toHaveBeenCalledWith([5], {}, []);
    expect(screen.getByRole('heading', { name: 'はは' })).toBeInTheDocument();
});

test('counts streaks', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Free play');
    await click('母');
    await click('Check');
    expect(screen.getByLabelText('Correct')).toBeInTheDocument();
    expect(streaks()).toEqual([1, 1]);
    expect(answer()).toBe('');
    await click('父');
    await click('Check');
    expect(screen.getByLabelText('Wrong')).toBeInTheDocument();
    expect(streaks()).toEqual([1, 0]);
});

test('a wrong answer shows the right one until Next', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await start();
    fetchQuest.mockReturnValue(quest);
    await miss();
    expect(answer()).toBe('太');
    expect(screen.getByText('Right answer').nextSibling).toHaveTextContent('犬');
    expect(screen.getByText(/Right answer:/).closest('[role="status"]')).toHaveTextContent('Right answer: 犬');
    expect(screen.queryByRole('button', { name: 'Skip' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Next' })).toHaveFocus();
    now.mockReturnValue(1200);
    await click('Next'); // a double tap on Check
    expect(screen.getByText('Right answer')).toBeInTheDocument();
    now.mockReturnValue(2000);
    await click('Next');
    expect(screen.queryByText('Right answer')).toBeNull();
    expect(screen.getByRole('heading', { name: 'はは' })).toBeInTheDocument();
    expect(screen.getByText(/Next word/).closest('[role="status"]')).toHaveTextContent('Next word: はは, mother');
    now.mockReturnValue(2200);
    await click('Skip'); // a double tap on Next
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.words.kanji')))).toEqual(['犬|いぬ|5']);
    now.mockRestore();
});

test('a wrong answer is still shown after practice', async () => {
    await start();
    await miss();
    await click('Missed words (1)');
    await click('Practice');
    expect(screen.queryByText('Right answer')).toBeNull();
    await click('Stop practice');
    expect(screen.getByText('Right answer')).toBeInTheDocument();
    expect(answer()).toBe('太');
});

test('tiles with the same kana are picked and removed separately', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await userEvent.click(screen.getByLabelText(KANA));
    await click('Free play');
    for (const index of [10, 0, 1]) await userEvent.click(tile(index));
    expect(answer()).toBe('はあは');
    await userEvent.click(tile(1));
    expect(answer()).toBe('はあ');
    await userEvent.click(tile(10));
    expect(answer()).toBe('あ');
});

test('a correct answer does not score while no level is selected', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Free play');
    await userEvent.click(screen.getByLabelText('N5'));
    await click('母');
    await click('Check');
    await click('Check');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(streaks()).toEqual([0, 0]);
});

test('a double tap on Check does not count against the next word', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Free play');
    await click('母');
    await click('Check');
    await click('Check');
    expect(streaks()).toEqual([1, 1]);
    expect(screen.getByLabelText('Correct')).toBeInTheDocument();
    expect(Object.values(JSON.parse(localStorage.getItem('vocab-game.words.kanji')))).toEqual([]); // no miss
});

test('shows the skipped answer until the next question', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Free play');
    expect(screen.queryByText(/Skipped/)).toBeNull();
    await click('Skip');
    expect(screen.getByText(/Skipped/)).toHaveTextContent('Skipped: 母（はは） mother Next word: はは, mother');
    await click('母');
    await click('Check');
    expect(screen.queryByText(/Skipped/)).toBeNull();
});

test('keeps the highest streak between visits', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Free play');
    await click('母');
    await click('Check');
    cleanup();
    render(<Game />);
    await click('Free play');
    expect(streaks()).toEqual([1, 0]);
});

const wait = (days) => {
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + days * 86_400_000 });
};
// A word from vocab.json: only those can be on the missed words list.
const dog = {
    kanji: '犬', kana: 'いぬ', meaning: 'dog', JLPT: 5,
    choiceKanji: ['太', '犬'],
    choiceKana: ['い', 'ぬ', 'あ', 'め'],
};
const start = async () => {
    fetchQuest.mockReturnValue(dog);
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Free play');
};
const solve = async () => {
    await click('犬');
    await click('Check');
};
const miss = async () => {
    await click('太');
    await click('Check');
};
// Next ignores the second tap of a double tap, so let some time pass.
const next = async () => {
    timePassed += 1000;
    await click('Next');
    timePassed += 1000;
};
const savedScore = () => JSON.parse(localStorage.getItem('vocab-game.words.kanji'))['犬|いぬ|5'].score;

test('lists missed words between visits', async () => {
    await start();
    await click('Missed words (0)');
    expect(screen.getByText(/No missed words/)).toBeInTheDocument();
    await click('Back');
    await click('Skip');
    cleanup();
    history.replaceState(null, '');
    render(<Game />);
    await click('Missed words (1)');
    expect(screen.getAllByRole('cell').map(cell => cell.textContent)).toEqual(['犬', 'いぬ', 'dog', 'N5']);
});

test('shows the words mastered and started in each level', async () => {
    const count = () => screen.getByLabelText('N5');
    const total = words.filter(word => word.JLPT === 5).length;
    const widths = () => ['.mastered', '.started']
        .map(part => parseFloat(count().parentElement.querySelector(`.bar ${part}`).style.width));
    const restart = () => {
        cleanup();
        render(<Game />);
    };
    expect(count()).toHaveAccessibleDescription(`0 of ${total}, 0 started`);
    expect(widths()).toEqual([0, 0]);
    localStorage.setItem('vocab-game.words.kanji', JSON.stringify({ '犬|いぬ|5': { score: 1, due: today() + 1 } }));
    fetchQuest.mockReturnValue(dog);
    restart();
    await userEvent.click(screen.getByLabelText('N5'));
    expect(count()).toHaveAccessibleDescription(`0 of ${total}, 1 started`);
    expect(widths()[1]).toBeCloseTo(100 / total);
    await click('Free play');
    for (const gap of [1, 3, 7, 14]) {
        wait(gap);
        await solve();
    }
    restart();
    expect(count()).toHaveAccessibleDescription(`1 of ${total}, 0 started`);
    expect(widths()).toEqual([expect.closeTo(100 / total), 0]);
    await click('Free play');
    await miss();
    restart();
    expect(count()).toHaveAccessibleDescription(`0 of ${total}, 1 started`);
});

test('reaches the other buttons in the order they are shown', async () => {
    const isAfter = (a, b) => Boolean(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING);
    const button = (name) => screen.getByRole('button', { name });
    await start();
    expect(isAfter(button('Missed words (0)'), button('Check'))).toBe(false);
    cleanup();
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    render(<Game />);
    await click('Free play');
    expect(isAfter(button('Missed words (0)'), button('Check'))).toBe(true);
    vi.unstubAllGlobals();
});

test('a missed word is scored once', async () => {
    await start();
    await miss();
    expect(savedScore()).toBe(-2);
    await next();
    expect(savedScore()).toBe(-2);
    await solve();
    expect(savedScore()).toBe(-1);
});

test('practice ends when no missed words are left, then the game continues', async () => {
    await start();
    await miss();
    await next();
    await solve();
    await miss();
    await next();
    expect(streaks()).toEqual([1, 0]);
    const asked = fetchQuest.mock.calls.length;
    await click('Missed words (1)');
    await click('Practice');
    expect(screen.getByText('Words left').querySelector('b')).toHaveTextContent('1');
    await click('Skip'); // the answer is on screen, so the next one does not count
    await solve();
    expect(savedScore()).toBe(-2);
    await solve();
    expect(savedScore()).toBe(-1);
    await solve();
    expect(screen.getByText(/No missed words/)).toBeInTheDocument();
    await click('Back');
    expect(fetchQuest).toHaveBeenCalledTimes(asked);
    expect(streaks()).toEqual([1, 0]);
});

test('practice can be stopped and keeps to one mode', async () => {
    await start();
    await miss();
    await click('Missed words (1)');
    await click('Practice');
    expect(screen.queryByLabelText(KANA)).toBeNull();
    await click('Stop practice');
    expect(screen.getByLabelText(KANJI)).toBeChecked();
    expect(screen.getByRole('heading', { name: 'いぬ' })).toBeInTheDocument();
});

test('the question from before practice counts as just asked', async () => {
    await start();
    await miss();
    const cat = { ...dog, kanji: '猫', kana: 'ねこ', meaning: 'cat' };
    fetchQuest.mockReturnValue(cat);
    await next();
    await click('Missed words (1)');
    await click('Practice');
    await click('Stop practice');
    await click('Skip');
    expect(fetchQuest.mock.calls.at(-1)[2][0]).toMatch(/^猫/);
});

test('a double tap on Skip does not count against the next word', async () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    await start();
    fetchQuest.mockReturnValue(quest);
    await click('Skip');
    now.mockReturnValue(1200);
    await click('Skip');
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.words.kanji')))).toEqual(['犬|いぬ|5']);
    now.mockReturnValue(1600);
    await click('Skip');
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.words.kanji')))).toHaveLength(2);
    now.mockRestore();
});

test('focus moves to the heading of a new screen', async () => {
    expect(document.body).toHaveFocus();
    await start();
    expect(screen.getByRole('heading', { name: 'いぬ' })).toHaveFocus();
    await click('Skip');
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveFocus();
    await click('Missed words (1)');
    expect(screen.getByRole('heading', { name: 'Missed words' })).toHaveFocus();
    await click('Back');
    expect(screen.getByRole('heading', { name: 'いぬ' })).toHaveFocus();
});

test('keeps the chosen levels and mode between visits', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await userEvent.click(screen.getByLabelText('N3'));
    await userEvent.click(screen.getByLabelText(KANA));
    cleanup();
    render(<Game />);
    expect(['N5', 'N4', 'N3'].map(name => screen.getByLabelText(name).checked)).toEqual([true, false, true]);
    expect(screen.getByLabelText(KANA)).toBeChecked();
});

test.each(['{', '5', '{"levels":"5","mode":1}', '{"levels":[9,"5"]}'])('starts afresh from unreadable options: %s', (saved) => {
    cleanup();
    localStorage.setItem('vocab-game.options', saved);
    render(<Game />);
    expect(screen.queryAllByRole('checkbox', { checked: true })).toEqual([]);
    expect(screen.getByLabelText(KANJI)).toBeChecked();
});

test('every check draws a new mark', async () => {
    await start();
    await miss();
    const mark = screen.getByLabelText('Wrong');
    await next();
    await miss();
    expect(screen.getByLabelText('Wrong')).not.toBe(mark);
});

test('the next word is announced after a right answer', async () => {
    await start();
    await miss();
    expect(screen.queryByText(/Next word/)).toBeNull();
    await next();
    await solve();
    expect(screen.getByText(/Next word/)).toHaveTextContent('Next word: いぬ, dog');
    expect(screen.getByText(/Next word/).closest('[role="status"]')).toContainElement(screen.getByLabelText('Correct'));
});

// Moves through the browser history, as its Back and Forward buttons do.
const browserGo = (steps) => act(() => new Promise(resolve => {
    window.addEventListener('popstate', resolve, { once: true });
    history.go(steps);
}));

test("the browser's Back and Forward buttons close and open the missed words", async () => {
    await start();
    await miss();
    await click('Missed words (1)');
    await browserGo(-1);
    expect(screen.getByRole('heading', { name: 'いぬ' })).toBeInTheDocument();
    expect(answer()).toBe('太');
    await browserGo(1);
    expect(screen.getByRole('heading', { name: 'Missed words' })).toBeInTheDocument();
});

test("the browser's Back button stops practice", async () => {
    await start();
    await miss();
    await click('Missed words (1)');
    await click('Practice');
    await browserGo(-1);
    expect(screen.queryByRole('button', { name: 'Stop practice' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
});

test('closing the missed words leaves no extra step in the browser history', async () => {
    const steps = history.length;
    await click('Missed words (0)');
    expect(history.state).not.toBeNull();
    const moved = new Promise(resolve => { window.addEventListener('popstate', resolve, { once: true }); });
    await click('Back');
    await act(() => moved);
    expect(history.state).toBeNull();
    expect(screen.getByRole('heading', { name: 'Welcome!' })).toBeInTheDocument();
    expect(history.length).toBeLessThanOrEqual(steps + 1);
});

describe('reading words aloud', () => {
    const said = () => speechSynthesis.speak.mock.calls.map(([{ text, lang }]) => `${text} ${lang}`);
    const played = () => play.mock.contexts.map(({ src }) => decodeURIComponent(new URL(src).pathname));
    const INU = '/audio/犬【いぬ】.mp3';
    let play;

    beforeEach(() => {
        vi.stubGlobal('SpeechSynthesisUtterance', class { constructor(text) { this.text = text; } });
        vi.stubGlobal('speechSynthesis', { speaking: false, pending: false, speak: vi.fn(), cancel: vi.fn(), resume: vi.fn() });
        play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    });
    afterEach(() => vi.unstubAllGlobals());

    const answerWord = async (word) => {
        fetchQuest.mockReturnValue({ meaning: 'meaning', JLPT: 5, choiceKanji: [word.kanji], choiceKana: [word.kana], ...word });
        await userEvent.click(screen.getByLabelText('N5'));
        await click('Free play');
        await click(word.kanji);
        await click('Check');
    };

    test('plays the recording after a right answer, and again on request', async () => {
        await start();
        expect(screen.queryByRole('button', { name: 'Hear last word' })).toBeNull();
        await solve();
        expect(played()).toEqual([INU]);
        await click('Hear last word');
        expect(played()).toEqual([INU, INU]);
        expect(said()).toEqual([]);
        expect(speechSynthesis.cancel).not.toHaveBeenCalled();
    });

    test('after a wrong answer and after a skip', async () => {
        await start();
        await miss();
        expect(played()).toEqual([INU]);
        await next();
        expect(played()).toEqual([INU]);
        await click('Skip');
        expect(played()).toEqual([INU, INU]);
    });

    test('the device reads kanji when there is no recording', async () => {
        await answerWord({ kanji: '大使館', kana: 'たいしかん' });
        expect(said()).toEqual(['大使館 ja-JP']);
        expect(play).not.toHaveBeenCalled();
    });

    test('the device reads kana when it could misread the kanji', async () => {
        await answerWord({ kanji: '一人', kana: 'いちにん' });
        expect(said()).toEqual(['いちにん ja-JP']);
    });

    test('the device reads the word when the recording does not load', async () => {
        play.mockRejectedValue(new DOMException('', 'NotSupportedError'));
        await start();
        await solve();
        await vi.waitFor(() => expect(said()).toEqual(['犬 ja-JP']));
    });

    test('a recording that is replaced by the next word is not read by the device', async () => {
        play.mockRejectedValue(new DOMException('', 'AbortError'));
        await start();
        await solve();
        await act(async () => {});
        expect(said()).toEqual([]);
    });

    test('the reading the player gave, when several are right', async () => {
        fetchQuest.mockReturnValue({
            kanji: '私', kana: 'わたし', meaning: 'I, me', JLPT: 5, choiceKanji: ['私'], choiceKana: ['わたくし'],
        });
        await userEvent.click(screen.getByLabelText('N5'));
        await userEvent.click(screen.getByLabelText(KANA));
        await click('Free play');
        await click('わたくし');
        await click('Check');
        expect(said()).toEqual(['わたくし ja-JP']);
    });

    test('only on request while the sound is off, also on the next visit', async () => {
        const soundSwitch = () => screen.getByRole('checkbox', { name: 'Read words aloud' });
        const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
        await start();
        await userEvent.click(soundSwitch());
        expect(pause).toHaveBeenCalled();
        await solve();
        expect(played()).toEqual([]);
        await click('Hear last word');
        expect(played()).toEqual([INU]);
        cleanup();
        render(<Game />);
        await click('Free play');
        expect(soundSwitch()).not.toBeChecked();
        await solve();
        expect(played()).toHaveLength(1);
        await userEvent.click(soundSwitch());
        await solve();
        expect(played()).toHaveLength(2);
    });

    test('a new word replaces the one still being read', async () => {
        await start();
        speechSynthesis.speaking = true;
        await solve();
        expect(speechSynthesis.cancel).toHaveBeenCalledTimes(1);
        expect(played()).toEqual([INU]);
    });

    test('the game works on a device without a voice', async () => {
        vi.stubGlobal('speechSynthesis', undefined);
        await answerWord({ kanji: '大使館', kana: 'たいしかん' });
        expect(streaks()).toEqual([1, 1]);
    });
});

test('every recording in the list has its file', () => {
    const files = new Set(readdirSync('public/audio').map(file => file.normalize('NFC')));
    expect(speech.recorded.filter(name => !files.has(`${name}.mp3`))).toEqual([]);
});

describe("today's words", () => {
    const box = () => screen.getByRole('heading', { name: /^(Today|Done for today)$/ }).parentElement;
    const isNew = () => screen.queryByText('New word') !== null;
    // Answers the next question, for any word.
    const solveAny = async () => {
        while (isNew()) await next();
        const kana = screen.getByRole('heading', { level: 1 }).getAttribute('aria-label');
        const meaning = document.querySelector('.meaning').textContent;
        const tiles = screen.getAllByRole('listitem').map(item => item.textContent);
        // Some words differ in kanji only, e.g. 川 and 河.
        const word = words.find(w => w.kana === kana && w.meaning === meaning && w.JLPT === 5
            && [...w.kanji].every(char => tiles.includes(char)));
        for (const char of word.kanji) {
            await userEvent.click(screen.getAllByRole('button', { name: char, pressed: false })[0]);
        }
        await click('Check');
    };
    const left = () => parseInt(screen.getByText(/^Today in kanji:/).querySelector('b').textContent);

    test('asks for a level', async () => {
        await click('Start today’s words');
        expect(within(box()).getByRole('alert')).toHaveTextContent('select at least one JLPT level');
    });

    test('ends after 5 new words, which come back the next day', async () => {
        await userEvent.click(screen.getByLabelText('N5'));
        expect(box()).toHaveTextContent('0 to repeat 5 new');
        await click('Start today’s words');
        expect(left()).toBe(5);
        for (let i = 0; i < 5; i++) {
            expect(isNew()).toBe(true);
            expect(left()).toBe(5);
            await next();
        }
        expect(isNew()).toBe(false);
        await click('Skip');
        expect(left()).toBe(5); // a missed word stays until it is known twice
        for (let i = 0; i < 6; i++) await solveAny();
        expect(box()).toHaveTextContent('You learned 5 new words. Tomorrow: 5 to repeat.');
        cleanup();
        render(<Game />);
        expect(box()).toHaveTextContent('Done for today');
        wait(1);
        act(() => { document.dispatchEvent(new Event('visibilitychange')); });
        expect(box()).toHaveTextContent('5 to repeat 5 new');
    });

    test('a new word is shown and read aloud, and does not count until it is asked', async () => {
        const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
        vi.stubGlobal('SpeechSynthesisUtterance', class {});
        vi.stubGlobal('speechSynthesis', { speak: vi.fn(), cancel: vi.fn(), resume: vi.fn() });
        const read = () => play.mock.calls.length + speechSynthesis.speak.mock.calls.length;
        await userEvent.click(screen.getByLabelText('N5'));
        await click('Start today’s words');
        const heading = screen.getByRole('heading', { level: 1 });
        const kanji = heading.getAttribute('aria-label');
        expect(words.some(word => word.kanji === kanji && word.JLPT === 5)).toBe(true);
        expect(heading).toHaveFocus();
        expect(read()).toBe(1);
        await click('Hear it again');
        expect(read()).toBe(2);
        expect(screen.queryByRole('button', { name: 'Check' })).toBeNull();
        await click('Next'); // a double tap on Start
        expect(screen.getByRole('heading', { level: 1 })).toHaveAccessibleName(kanji);
        await next();
        expect(screen.getByRole('heading', { level: 1 })).not.toHaveAccessibleName(kanji);
        expect(screen.getByText(/New word:/).closest('[role="status"]')).toBeInTheDocument();
        await click('Stop');
        expect(box()).toHaveTextContent('0 to repeat 5 new');
        expect(localStorage.getItem('vocab-game.daily.kanji')).toBeNull();
        vi.unstubAllGlobals();
    });

    test('a new word is read after the word just answered', async () => {
        const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
        vi.stubGlobal('speechSynthesis', undefined); // so only recordings are read
        const name = ({ kanji, kana }) => `${kanji}【${kana}】`;
        const due = words.filter(word => word.JLPT === 5 && speech.recorded.includes(name(word))).slice(0, 5);
        localStorage.setItem('vocab-game.words.kanji',
            JSON.stringify(Object.fromEntries(due.map(word => [wordId(word), { score: 1, due: today() }]))));
        cleanup();
        render(<Game />);
        await userEvent.click(screen.getByLabelText('N5'));
        const random = vi.spyOn(Math, 'random').mockReturnValue(0.999); // a due word first, then a new one
        await click('Start today’s words');
        random.mockRestore();
        expect(isNew()).toBe(false);
        await solveAny();
        expect(isNew()).toBe(true);
        expect(screen.getByLabelText('Correct')).toBeInTheDocument();
        const [player] = play.mock.contexts;
        const played = () => decodeURIComponent(new URL(player.src).pathname);
        expect(due.map(word => `/audio/${name(word)}.mp3`)).toContain(played());
        const shown = {
            kanji: screen.getByRole('heading', { level: 1 }).getAttribute('aria-label'),
            kana: document.querySelector('.newKana').textContent,
        };
        player.onended();
        if (speech.recorded.includes(name(shown))) expect(played()).toBe(`/audio/${name(shown)}.mp3`);
        else expect(play).toHaveBeenCalledTimes(1);
        vi.unstubAllGlobals();
    });

    test('counts repeated words, and free play leaves known words where they are', async () => {
        localStorage.setItem('vocab-game.words.kanji', JSON.stringify({ '犬|いぬ|5': { score: 2, due: today() } }));
        localStorage.setItem('vocab-game.daily.kanji', JSON.stringify({ day: today(), started: Array(5).fill('x'), repeated: 0 }));
        cleanup();
        render(<Game />);
        await userEvent.click(screen.getByLabelText('N5'));
        expect(box()).toHaveTextContent('1 to repeat 0 new');
        await click('Start today’s words');
        await solveAny();
        expect(savedScore()).toBe(3);
        expect(box()).toHaveTextContent('You repeated 1 word and learned 5 new words. Tomorrow: 0 to repeat.');
        fetchQuest.mockReturnValue(dog);
        await click('Free play');
        await solve();
        expect(savedScore()).toBe(3);
        await miss();
        expect(savedScore()).toBe(-2);
    });
});

test('keeps the progress from before words had a day', async () => {
    localStorage.clear();
    localStorage.setItem('vocab-game.scores', JSON.stringify({ '犬|いぬ|5': 3, '山|やま|5': 0, '水|みず|5': -1 }));
    cleanup();
    render(<Game />);
    expect(screen.getByLabelText('N5')).toHaveAccessibleDescription(/^1 of .* 2 started$/);
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
});

test('kanji and kana are scored separately', async () => {
    const saved = (mode) => JSON.parse(localStorage.getItem(`vocab-game.words.${mode}`))['犬|いぬ|5'];
    const box = () => screen.getByRole('heading', { name: /^(Today|Done for today)$/ }).parentElement;
    await start();
    await miss();
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(KANA));
    expect(fetchQuest.mock.calls.at(-1)[1]).toEqual({});
    expect(screen.getByRole('button', { name: 'Missed words (0)' })).toBeInTheDocument();
    timePassed += 1000; // not a double tap
    await click('Skip');
    await click('Stop');
    await userEvent.click(screen.getByLabelText(KANJI));
    await click('Free play');
    await solve();
    expect(saved('kana').score).toBe(-2);
    expect(saved('kanji').score).toBe(-1);
    cleanup();
    render(<Game />);
    expect(box()).toHaveTextContent('0 to repeat 5 new');
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
});

test('both modes start from the progress they shared before', async () => {
    const dogScore = { '犬|いぬ|5': { score: 5, due: today() } };
    localStorage.clear();
    localStorage.setItem('vocab-game.words', JSON.stringify(dogScore));
    cleanup();
    render(<Game />);
    for (const mode of ['kanji', 'kana']) {
        await userEvent.click(screen.getByLabelText(mode === 'kanji' ? KANJI : KANA));
        expect(screen.getByLabelText('N5')).toHaveAccessibleDescription(/^1 of/);
        expect(JSON.parse(localStorage.getItem(`vocab-game.words.${mode}`))).toEqual(dogScore);
    }
});

test("today's words follow the mode", async () => {
    localStorage.setItem('vocab-game.daily.kana', JSON.stringify({ day: today(), started: Array(5).fill('x'), repeated: 0 }));
    cleanup();
    render(<Game />);
    await userEvent.click(screen.getByLabelText('N5'));
    expect(screen.getByRole('heading', { name: 'Today' })).toBeInTheDocument();
    await userEvent.click(screen.getByLabelText(KANA));
    expect(screen.getByRole('heading', { name: 'Done for today' })).toBeInTheDocument();
});

describe("today's words and levels", () => {
    const N4 = words.find(word => word.JLPT === 4);
    const box = () => screen.getByRole('heading', { name: /^(Today|Done for today)$/ }).parentElement;
    const save = (scores, daily) => {
        localStorage.setItem('vocab-game.words.kanji', JSON.stringify(scores));
        if (daily) localStorage.setItem('vocab-game.daily.kanji', JSON.stringify({ day: today(), started: [], repeated: 0, ...daily }));
        cleanup();
        render(<Game />);
    };
    const FIVE = { started: Array(5).fill('x') };

    test('words to repeat come from every level, whatever is selected', async () => {
        save({ '犬|いぬ|5': { score: 1, due: today() }, [wordId(N4)]: { score: 1, due: today() } });
        expect(box()).toHaveTextContent('2 to repeat 0 new');
        expect(box()).toHaveTextContent('Select a JLPT level below to get new words.');
        for (const level of ['N5', 'N4', 'N1']) {
            await userEvent.click(screen.getByLabelText(level));
            expect(box()).toHaveTextContent('2 to repeat 5 new');
        }
    });

    test('can be repeated without selecting a level', async () => {
        save({ '犬|いぬ|5': { score: 1, due: today() } });
        await click('Start today’s words');
        expect(screen.getByText('Today in kanji:')).toHaveTextContent('1 left');
        await solve();
        expect(box()).toHaveTextContent('0 to repeat 0 new');
    });

    test('a finished day stays finished after selecting levels and missing words', async () => {
        save({ [wordId(N4)]: { score: 1, due: today() + 1 } }, FIVE);
        fetchQuest.mockReturnValue(dog);
        for (const level of ['N5', 'N4']) {
            await userEvent.click(screen.getByLabelText(level));
            expect(box()).toHaveTextContent('Done for today');
        }
        await click('Free play');
        await miss();
        await next();
        await click('Stop');
        expect(box()).toHaveTextContent('Done for today');
        expect(box()).toHaveTextContent('Tomorrow: 2 to repeat.');
        expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
    });

    test('can be stopped and continued', async () => {
        save({ '犬|いぬ|5': { score: 1, due: today() } });
        await userEvent.click(screen.getByLabelText('N5'));
        await click('Start today’s words');
        expect(screen.queryByLabelText('N5')).toBeNull();
        expect(screen.queryByLabelText(KANA)).toBeNull();
        while (screen.queryByText('New word')) await next();
        await click('Skip');
        await click('Stop');
        expect(screen.getByRole('heading', { name: 'Welcome!' })).toHaveFocus();
        expect(box()).toHaveTextContent('2 to repeat 4 new');
    });
});
