import { act, cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { readdirSync } from 'node:fs';
import Game from './Game.jsx';
import speech from '../data/speech.json';
import { fetchQuest, words } from '../game/fetchQuest.mjs';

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

const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const tile = (index) => screen.getAllByRole('listitem')[index].firstChild;
const answer = () => screen.getByLabelText('Your answer').textContent;
const streaks = () => ['Highest streak', 'Current streak']
    .map(label => Number(screen.getByText(label).querySelector('b').textContent));

beforeEach(() => {
    // jsdom has no sound.
    vi.spyOn(HTMLMediaElement.prototype, 'play').mockResolvedValue();
    vi.spyOn(HTMLMediaElement.prototype, 'pause').mockReturnValue();
    localStorage.clear();
    history.replaceState(null, '');
    fetchQuest.mockReset().mockReturnValue(quest);
    render(<Game />);
});

test('asks for a level before starting', async () => {
    await click('Start');
    expect(screen.getByRole('alert')).toHaveTextContent('select at least one JLPT level');
    await userEvent.click(screen.getByLabelText('N5'));
    expect(screen.queryByRole('alert')).toBeNull();
    await click('Start');
    expect(fetchQuest).toHaveBeenCalledWith([5], {}, []);
    expect(screen.getByRole('heading', { name: 'はは' })).toBeInTheDocument();
});

test('counts streaks', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Start');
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

test('tiles with the same kana are picked and removed separately', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await userEvent.click(screen.getByLabelText('Solve for kana'));
    await click('Start');
    for (const index of [10, 0, 1]) await userEvent.click(tile(index));
    expect(answer()).toBe('はあは');
    await userEvent.click(tile(1));
    expect(answer()).toBe('はあ');
    await userEvent.click(tile(10));
    expect(answer()).toBe('あ');
});

test('a correct answer does not score while no level is selected', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Start');
    await userEvent.click(screen.getByLabelText('N5'));
    await click('母');
    await click('Check');
    await click('Check');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(streaks()).toEqual([0, 0]);
});

test('a double tap on Check does not count against the next word', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Start');
    await click('母');
    await click('Check');
    await click('Check');
    expect(streaks()).toEqual([1, 1]);
    expect(screen.getByLabelText('Correct')).toBeInTheDocument();
    expect(Object.values(JSON.parse(localStorage.getItem('vocab-game.scores')))).toEqual([1]);
});

test('shows the skipped answer until the next question', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Start');
    expect(screen.queryByText(/Skipped/)).toBeNull();
    await click('Skip');
    expect(screen.getByText(/Skipped/)).toHaveTextContent('Skipped: 母（はは） mother Next word: はは, mother');
    await click('母');
    await click('Check');
    expect(screen.queryByText(/Skipped/)).toBeNull();
});

test('keeps the highest streak between visits', async () => {
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Start');
    await click('母');
    await click('Check');
    cleanup();
    render(<Game />);
    await click('Start');
    expect(streaks()).toEqual([1, 0]);
});

// A word from vocab.json: only those can be on the missed words list.
const dog = {
    kanji: '犬', kana: 'いぬ', meaning: 'dog', JLPT: 5,
    choiceKanji: ['太', '犬'],
    choiceKana: ['い', 'ぬ', 'あ', 'め'],
};
const start = async () => {
    fetchQuest.mockReturnValue(dog);
    await userEvent.click(screen.getByLabelText('N5'));
    await click('Start');
};
const solve = async () => {
    await click('犬');
    await click('Check');
};
const miss = async () => {
    await click('太');
    await click('Check');
};
const savedScore = () => JSON.parse(localStorage.getItem('vocab-game.scores'))['犬|いぬ|5'];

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
    await start();
    await solve();
    await solve();
    restart();
    expect(count()).toHaveAccessibleDescription(`0 of ${total}, 1 started`);
    expect(widths()[1]).toBeCloseTo(100 / total);
    await click('Start');
    await solve();
    restart();
    expect(count()).toHaveAccessibleDescription(`1 of ${total}, 0 started`);
    expect(widths()).toEqual([expect.closeTo(100 / total), 0]);
    await click('Start');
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
    await click('Start');
    expect(isAfter(button('Missed words (0)'), button('Check'))).toBe(true);
    vi.unstubAllGlobals();
});

test('only a right first try counts as knowing the word', async () => {
    await start();
    await miss();
    expect(savedScore()).toBe(-2);
    await click('Clear');
    await solve();
    expect(savedScore()).toBe(-2);
    await solve();
    expect(savedScore()).toBe(-1);
});

test('practice ends when no missed words are left, then the game continues', async () => {
    await start();
    await solve();
    await miss();
    await click('Clear');
    await solve();
    expect(streaks()).toEqual([1, 1]);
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
    expect(streaks()).toEqual([1, 1]);
});

test('practice can be stopped, which restores the mode', async () => {
    await start();
    await miss();
    await click('Missed words (1)');
    await click('Practice');
    await userEvent.click(screen.getByLabelText('Solve for kana'));
    await click('Stop practice');
    expect(screen.getByLabelText('Solve for kanji')).toBeChecked();
    expect(screen.getByRole('heading', { name: 'いぬ' })).toBeInTheDocument();
});

test('the question from before practice counts as just asked', async () => {
    await start();
    await miss();
    const cat = { ...dog, kanji: '猫', kana: 'ねこ', meaning: 'cat' };
    fetchQuest.mockReturnValue(cat);
    await click('Clear');
    await solve();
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
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.scores')))).toEqual(['犬|いぬ|5']);
    now.mockReturnValue(1600);
    await click('Skip');
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.scores')))).toHaveLength(2);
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
    await userEvent.click(screen.getByLabelText('Solve for kana'));
    cleanup();
    render(<Game />);
    expect(['N5', 'N4', 'N3'].map(name => screen.getByLabelText(name).checked)).toEqual([true, false, true]);
    expect(screen.getByLabelText('Solve for kana')).toBeChecked();
});

test('a mode chosen while practicing is not kept', async () => {
    await start();
    await miss();
    await click('Missed words (1)');
    await click('Practice');
    await userEvent.click(screen.getByLabelText('Solve for kana'));
    cleanup();
    render(<Game />);
    await click('Back');
    expect(screen.getByLabelText('Solve for kanji')).toBeChecked();
});

test.each(['{', '5', '{"levels":"5","mode":1}', '{"levels":[9,"5"]}'])('starts afresh from unreadable options: %s', (saved) => {
    cleanup();
    localStorage.setItem('vocab-game.options', saved);
    render(<Game />);
    expect(screen.queryAllByRole('checkbox', { checked: true })).toEqual([]);
    expect(screen.getByLabelText('Solve for kanji')).toBeChecked();
});

test('every check draws a new mark', async () => {
    await start();
    await miss();
    const mark = screen.getByLabelText('Wrong');
    await click('Check');
    expect(screen.getByLabelText('Wrong')).not.toBe(mark);
});

test('the next word is read aloud after a right answer only', async () => {
    await start();
    await miss();
    expect(screen.queryByText(/Next word/)).toBeNull();
    await click('Clear');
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
        await click('Start');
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

    test('after a skip, but not after a wrong answer', async () => {
        await start();
        await miss();
        expect(play).not.toHaveBeenCalled();
        await click('Skip');
        expect(played()).toEqual([INU]);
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
        await userEvent.click(screen.getByLabelText('Solve for kana'));
        await click('Start');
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
        await click('Start');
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
