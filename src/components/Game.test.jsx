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

test('asks for a level before starting', () => {
    click('Start');
    expect(screen.getByRole('alert')).toHaveTextContent('select at least one JLPT level');
    userEvent.click(screen.getByLabelText('N5'));
    expect(screen.queryByRole('alert')).toBeNull();
    click('Start');
    expect(fetchQuest).toHaveBeenCalledWith([5], {}, []);
    expect(screen.getByRole('heading', { name: 'はは' })).toBeInTheDocument();
});

test('counts streaks', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('Start');
    click('母');
    click('Check');
    expect(screen.getByLabelText('Correct')).toBeInTheDocument();
    expect(streaks()).toEqual([1, 1]);
    expect(answer()).toBe('');
    click('父');
    click('Check');
    expect(screen.getByLabelText('Wrong')).toBeInTheDocument();
    expect(streaks()).toEqual([1, 0]);
});

test('tiles with the same kana are picked and removed separately', () => {
    userEvent.click(screen.getByLabelText('N5'));
    userEvent.click(screen.getByLabelText('Solve for kana'));
    click('Start');
    [10, 0, 1].forEach(index => userEvent.click(tile(index)));
    expect(answer()).toBe('はあは');
    userEvent.click(tile(1));
    expect(answer()).toBe('はあ');
    userEvent.click(tile(10));
    expect(answer()).toBe('あ');
});

test('a correct answer does not score while no level is selected', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('Start');
    userEvent.click(screen.getByLabelText('N5'));
    click('母');
    click('Check');
    click('Check');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(streaks()).toEqual([0, 0]);
});

test('a double tap on Check does not count against the next word', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('Start');
    click('母');
    click('Check');
    click('Check');
    expect(streaks()).toEqual([1, 1]);
    expect(screen.getByLabelText('Correct')).toBeInTheDocument();
    expect(Object.values(JSON.parse(localStorage.getItem('vocab-game.scores')))).toEqual([1]);
});

test('shows the skipped answer until the next question', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('Start');
    expect(screen.queryByText(/Skipped/)).toBeNull();
    click('Skip');
    expect(screen.getByText(/Skipped/)).toHaveTextContent('Skipped: 母（はは） mother Next word: はは, mother');
    click('母');
    click('Check');
    expect(screen.queryByText(/Skipped/)).toBeNull();
});

test('keeps the highest streak between visits', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('Start');
    click('母');
    click('Check');
    cleanup();
    render(<Game />);
    click('Start');
    expect(streaks()).toEqual([1, 0]);
});

// A word from vocab.json: only those can be on the missed words list.
const dog = {
    kanji: '犬', kana: 'いぬ', meaning: 'dog', JLPT: 5,
    choiceKanji: ['太', '犬'],
    choiceKana: ['い', 'ぬ', 'あ', 'め'],
};
const start = () => {
    fetchQuest.mockReturnValue(dog);
    userEvent.click(screen.getByLabelText('N5'));
    click('Start');
};
const solve = () => {
    click('犬');
    click('Check');
};
const miss = () => {
    click('太');
    click('Check');
};
const savedScore = () => JSON.parse(localStorage.getItem('vocab-game.scores'))['犬|いぬ|5'];

test('lists missed words between visits', () => {
    start();
    click('Missed words (0)');
    expect(screen.getByText(/No missed words/)).toBeInTheDocument();
    click('Back');
    click('Skip');
    cleanup();
    history.replaceState(null, '');
    render(<Game />);
    click('Missed words (1)');
    expect(screen.getAllByRole('cell').map(cell => cell.textContent)).toEqual(['犬', 'いぬ', 'dog', 'N5']);
});

test('shows the words mastered and started in each level', () => {
    const count = () => screen.getByLabelText('N5');
    const total = words.filter(word => word.JLPT === 5).length;
    const widths = () => ['.mastered', '.started']
        .map(part => parseFloat(count().parentElement.querySelector(`.bar ${part}`).style.width));
    const restart = () => {
        cleanup();
        render(<Game />);
    };
    expect(count()).toHaveAccessibleDescription(`0 of ${total}`);
    expect(widths()).toEqual([0, 0]);
    start();
    solve();
    solve();
    restart();
    expect(count()).toHaveAccessibleDescription(`0 of ${total}`);
    expect(widths()[1]).toBeCloseTo(100 / total);
    click('Start');
    solve();
    restart();
    expect(count()).toHaveAccessibleDescription(`1 of ${total}`);
    expect(widths()).toEqual([expect.closeTo(100 / total), 0]);
    click('Start');
    miss();
    restart();
    expect(count()).toHaveAccessibleDescription(`0 of ${total}`);
});

test('only a right first try counts as knowing the word', () => {
    start();
    miss();
    expect(savedScore()).toBe(-2);
    click('Clear');
    solve();
    expect(savedScore()).toBe(-2);
    solve();
    expect(savedScore()).toBe(-1);
});

test('practice ends when no missed words are left, then the game continues', () => {
    start();
    solve();
    miss();
    click('Clear');
    solve();
    expect(streaks()).toEqual([1, 1]);
    const asked = fetchQuest.mock.calls.length;
    click('Missed words (1)');
    click('Practice');
    expect(screen.getByText('Words left').querySelector('b')).toHaveTextContent('1');
    click('Skip'); // the answer is on screen, so the next one does not count
    solve();
    expect(savedScore()).toBe(-2);
    solve();
    expect(savedScore()).toBe(-1);
    solve();
    expect(screen.getByText(/No missed words/)).toBeInTheDocument();
    click('Back');
    expect(fetchQuest).toHaveBeenCalledTimes(asked);
    expect(streaks()).toEqual([1, 1]);
});

test('practice can be stopped, which restores the mode', () => {
    start();
    miss();
    click('Missed words (1)');
    click('Practice');
    userEvent.click(screen.getByLabelText('Solve for kana'));
    click('Stop practice');
    expect(screen.getByLabelText('Solve for kanji')).toBeChecked();
    expect(screen.getByRole('heading', { name: 'いぬ' })).toBeInTheDocument();
});

test('the question from before practice counts as just asked', () => {
    start();
    miss();
    const cat = { ...dog, kanji: '猫', kana: 'ねこ', meaning: 'cat' };
    fetchQuest.mockReturnValue(cat);
    click('Clear');
    solve();
    click('Missed words (1)');
    click('Practice');
    click('Stop practice');
    click('Skip');
    expect(fetchQuest.mock.calls.at(-1)[2][0]).toMatch(/^猫/);
});

test('a double tap on Skip does not count against the next word', () => {
    const now = vi.spyOn(performance, 'now').mockReturnValue(1000);
    start();
    fetchQuest.mockReturnValue(quest);
    click('Skip');
    now.mockReturnValue(1200);
    click('Skip');
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.scores')))).toEqual(['犬|いぬ|5']);
    now.mockReturnValue(1600);
    click('Skip');
    expect(Object.keys(JSON.parse(localStorage.getItem('vocab-game.scores')))).toHaveLength(2);
    now.mockRestore();
});

test('focus moves to the heading of a new screen', () => {
    expect(document.body).toHaveFocus();
    start();
    expect(screen.getByRole('heading', { name: 'いぬ' })).toHaveFocus();
    click('Skip');
    expect(screen.getByRole('button', { name: 'Skip' })).toHaveFocus();
    click('Missed words (1)');
    expect(screen.getByRole('heading', { name: 'Missed words' })).toHaveFocus();
    click('Back');
    expect(screen.getByRole('heading', { name: 'いぬ' })).toHaveFocus();
});

test('keeps the chosen levels and mode between visits', () => {
    userEvent.click(screen.getByLabelText('N5'));
    userEvent.click(screen.getByLabelText('N3'));
    userEvent.click(screen.getByLabelText('Solve for kana'));
    cleanup();
    render(<Game />);
    expect(['N5', 'N4', 'N3'].map(name => screen.getByLabelText(name).checked)).toEqual([true, false, true]);
    expect(screen.getByLabelText('Solve for kana')).toBeChecked();
});

test('a mode chosen while practicing is not kept', () => {
    start();
    miss();
    click('Missed words (1)');
    click('Practice');
    userEvent.click(screen.getByLabelText('Solve for kana'));
    cleanup();
    render(<Game />);
    click('Back');
    expect(screen.getByLabelText('Solve for kanji')).toBeChecked();
});

test.each(['{', '5', '{"levels":"5","mode":1}', '{"levels":[9,"5"]}'])('starts afresh from unreadable options: %s', (saved) => {
    cleanup();
    localStorage.setItem('vocab-game.options', saved);
    render(<Game />);
    expect(screen.queryAllByRole('checkbox', { checked: true })).toEqual([]);
    expect(screen.getByLabelText('Solve for kanji')).toBeChecked();
});

test('every check draws a new mark', () => {
    start();
    miss();
    const mark = screen.getByLabelText('Wrong');
    click('Check');
    expect(screen.getByLabelText('Wrong')).not.toBe(mark);
});

test('the next word is read aloud after a right answer only', () => {
    start();
    miss();
    expect(screen.queryByText(/Next word/)).toBeNull();
    click('Clear');
    solve();
    expect(screen.getByText(/Next word/)).toHaveTextContent('Next word: いぬ, dog');
    expect(screen.getByText(/Next word/).closest('[role="status"]')).toContainElement(screen.getByLabelText('Correct'));
});

// Moves through the browser history, as its Back and Forward buttons do.
const browserGo = (steps) => act(() => new Promise(resolve => {
    window.addEventListener('popstate', resolve, { once: true });
    history.go(steps);
}));

test("the browser's Back and Forward buttons close and open the missed words", async () => {
    start();
    miss();
    click('Missed words (1)');
    await browserGo(-1);
    expect(screen.getByRole('heading', { name: 'いぬ' })).toBeInTheDocument();
    expect(answer()).toBe('太');
    await browserGo(1);
    expect(screen.getByRole('heading', { name: 'Missed words' })).toBeInTheDocument();
});

test("the browser's Back button stops practice", async () => {
    start();
    miss();
    click('Missed words (1)');
    click('Practice');
    await browserGo(-1);
    expect(screen.queryByRole('button', { name: 'Stop practice' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Missed words (1)' })).toBeInTheDocument();
});

test('closing the missed words leaves no extra step in the browser history', async () => {
    const steps = history.length;
    click('Missed words (0)');
    expect(history.state).not.toBeNull();
    const moved = new Promise(resolve => { window.addEventListener('popstate', resolve, { once: true }); });
    click('Back');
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

    const answerWord = (word) => {
        fetchQuest.mockReturnValue({ meaning: 'meaning', JLPT: 5, choiceKanji: [word.kanji], choiceKana: [word.kana], ...word });
        userEvent.click(screen.getByLabelText('N5'));
        click('Start');
        click(word.kanji);
        click('Check');
    };

    test('plays the recording after a right answer, and again on request', () => {
        start();
        expect(screen.queryByRole('button', { name: 'Hear last word' })).toBeNull();
        solve();
        expect(played()).toEqual([INU]);
        click('Hear last word');
        expect(played()).toEqual([INU, INU]);
        expect(said()).toEqual([]);
        expect(speechSynthesis.cancel).not.toHaveBeenCalled();
    });

    test('after a skip, but not after a wrong answer', () => {
        start();
        miss();
        expect(play).not.toHaveBeenCalled();
        click('Skip');
        expect(played()).toEqual([INU]);
    });

    test('the device reads kanji when there is no recording', () => {
        answerWord({ kanji: '大使館', kana: 'たいしかん' });
        expect(said()).toEqual(['大使館 ja-JP']);
        expect(play).not.toHaveBeenCalled();
    });

    test('the device reads kana when it could misread the kanji', () => {
        answerWord({ kanji: '一人', kana: 'いちにん' });
        expect(said()).toEqual(['いちにん ja-JP']);
    });

    test('the device reads the word when the recording does not load', async () => {
        play.mockRejectedValue(new DOMException('', 'NotSupportedError'));
        start();
        solve();
        await vi.waitFor(() => expect(said()).toEqual(['犬 ja-JP']));
    });

    test('a recording that is replaced by the next word is not read by the device', async () => {
        play.mockRejectedValue(new DOMException('', 'AbortError'));
        start();
        solve();
        await act(async () => {});
        expect(said()).toEqual([]);
    });

    test('the reading the player gave, when several are right', () => {
        fetchQuest.mockReturnValue({
            kanji: '私', kana: 'わたし', meaning: 'I, me', JLPT: 5, choiceKanji: ['私'], choiceKana: ['わたくし'],
        });
        userEvent.click(screen.getByLabelText('N5'));
        userEvent.click(screen.getByLabelText('Solve for kana'));
        click('Start');
        click('わたくし');
        click('Check');
        expect(said()).toEqual(['わたくし ja-JP']);
    });

    test('only on request while the sound is off, also on the next visit', () => {
        const soundSwitch = () => screen.getByRole('checkbox', { name: 'Read words aloud' });
        const pause = vi.spyOn(HTMLMediaElement.prototype, 'pause');
        start();
        userEvent.click(soundSwitch());
        expect(pause).toHaveBeenCalled();
        solve();
        expect(played()).toEqual([]);
        click('Hear last word');
        expect(played()).toEqual([INU]);
        cleanup();
        render(<Game />);
        click('Start');
        expect(soundSwitch()).not.toBeChecked();
        solve();
        expect(played()).toHaveLength(1);
        userEvent.click(soundSwitch());
        solve();
        expect(played()).toHaveLength(2);
    });

    test('a new word replaces the one still being read', () => {
        start();
        speechSynthesis.speaking = true;
        solve();
        expect(speechSynthesis.cancel).toHaveBeenCalledTimes(1);
        expect(played()).toEqual([INU]);
    });

    test('the game works on a device without a voice', () => {
        vi.stubGlobal('speechSynthesis', undefined);
        answerWord({ kanji: '大使館', kana: 'たいしかん' });
        expect(streaks()).toEqual([1, 1]);
    });
});

test('every recording in the list has its file', () => {
    const files = new Set(readdirSync('public/audio').map(file => file.normalize('NFC')));
    expect(speech.recorded.filter(name => !files.has(`${name}.mp3`))).toEqual([]);
});
