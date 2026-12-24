import { cleanup, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import Game from './Game.mjs';
import { fetchQuest } from './javascript/fetchQuest.mjs';

jest.mock('./javascript/fetchQuest.mjs', () => ({
    ...jest.requireActual('./javascript/fetchQuest.mjs'),
    fetchQuest: jest.fn(),
}));

const quest = {
    kanji: '母', kana: 'はは', meaning: 'mother', JLPT: 5,
    choiceKanji: ['父', '母', '毎', '海'],
    // 12 tiles: tile 1 must stay separate from tiles 10 and 11.
    choiceKana: ['あ', 'は', 'い', 'う', 'え', 'お', 'か', 'き', 'く', 'け', 'は', 'こ'],
};

const click = (name) => userEvent.click(screen.getByRole('button', { name }));
const tile = (index) => screen.getAllByRole('listitem')[index].firstChild;
const answer = () => screen.getByLabelText('Your answer').value;
const streaks = () => ['Highest Streak', 'Current Streak']
    .map(label => Number(screen.getByText(label).querySelector('p').textContent));

beforeEach(() => {
    localStorage.clear();
    fetchQuest.mockReset().mockReturnValue(quest);
    render(<Game />);
});

test('asks for a level before starting', () => {
    click('START');
    expect(screen.getByRole('alert')).toHaveTextContent('select at least one JLPT level');
    userEvent.click(screen.getByLabelText('N5'));
    expect(screen.queryByRole('alert')).toBeNull();
    click('START');
    expect(fetchQuest).toHaveBeenCalledWith([5], {}, []);
    expect(screen.getByText('はは')).toBeInTheDocument();
});

test('counts streaks', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('START');
    click('母');
    click('CHECK');
    expect(screen.getByLabelText('Correct')).toBeInTheDocument();
    expect(streaks()).toEqual([1, 1]);
    expect(answer()).toBe('');
    click('父');
    click('CHECK');
    expect(screen.getByLabelText('Wrong')).toBeInTheDocument();
    expect(streaks()).toEqual([1, 0]);
});

test('tiles with the same kana are picked and removed separately', () => {
    userEvent.click(screen.getByLabelText('N5'));
    userEvent.click(screen.getByLabelText('Solve For Kana'));
    click('START');
    [10, 0, 1].forEach(index => userEvent.click(tile(index)));
    expect(answer()).toBe('はあは');
    userEvent.click(tile(1));
    expect(answer()).toBe('はあ');
    userEvent.click(tile(10));
    expect(answer()).toBe('あ');
});

test('a correct answer does not score while no level is selected', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('START');
    userEvent.click(screen.getByLabelText('N5'));
    click('母');
    click('CHECK');
    click('CHECK');
    expect(screen.getByRole('alert')).toBeInTheDocument();
    expect(streaks()).toEqual([0, 0]);
});

test('shows the skipped answer until the next question', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('START');
    expect(screen.queryByText(/Skipped/)).toBeNull();
    click('SKIP');
    expect(screen.getByText(/Skipped/)).toHaveTextContent('Skipped: 母（はは） mother');
    click('母');
    click('CHECK');
    expect(screen.queryByText(/Skipped/)).toBeNull();
});

test('keeps the highest streak between visits', () => {
    userEvent.click(screen.getByLabelText('N5'));
    click('START');
    click('母');
    click('CHECK');
    cleanup();
    render(<Game />);
    userEvent.click(screen.getByLabelText('N5'));
    click('START');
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
    click('START');
};
const solve = () => {
    click('犬');
    click('CHECK');
};
const miss = () => {
    click('太');
    click('CHECK');
};
const savedScore = () => JSON.parse(localStorage.getItem('vocab-game.scores'))['犬|いぬ|5'];

test('lists missed words between visits', () => {
    start();
    click('MISSED WORDS (0)');
    expect(screen.getByText(/No missed words/)).toBeInTheDocument();
    click('BACK');
    click('SKIP');
    cleanup();
    render(<Game />);
    click('MISSED WORDS (1)');
    expect(screen.getAllByRole('cell').map(cell => cell.textContent)).toEqual(['犬', 'いぬ', 'dog', 'N5']);
});

test('only a right first try counts as knowing the word', () => {
    start();
    miss();
    expect(savedScore()).toBe(-2);
    click('CLEAR');
    solve();
    expect(savedScore()).toBe(-2);
    solve();
    expect(savedScore()).toBe(-1);
});

test('practice ends when no missed words are left, then the game continues', () => {
    start();
    solve();
    miss();
    click('CLEAR');
    solve();
    expect(streaks()).toEqual([1, 1]);
    const asked = fetchQuest.mock.calls.length;
    click('MISSED WORDS (1)');
    click('PRACTICE');
    expect(screen.getByText('Words Left').querySelector('p')).toHaveTextContent('1');
    click('SKIP'); // the answer is on screen, so the next one does not count
    solve();
    expect(savedScore()).toBe(-2);
    solve();
    expect(savedScore()).toBe(-1);
    solve();
    expect(screen.getByText(/No missed words/)).toBeInTheDocument();
    click('BACK');
    expect(fetchQuest).toHaveBeenCalledTimes(asked);
    expect(streaks()).toEqual([1, 1]);
});

test('practice can be stopped, which restores the mode', () => {
    start();
    miss();
    click('MISSED WORDS (1)');
    click('PRACTICE');
    userEvent.click(screen.getByLabelText('Solve For Kana'));
    click('STOP PRACTICE');
    expect(screen.getByLabelText('Solve For Kanji')).toBeChecked();
    expect(screen.getByText('いぬ')).toBeInTheDocument();
});

test('the question from before practice counts as just asked', () => {
    start();
    miss();
    const cat = { ...dog, kanji: '猫', kana: 'ねこ', meaning: 'cat' };
    fetchQuest.mockReturnValue(cat);
    click('CLEAR');
    solve();
    click('MISSED WORDS (1)');
    click('PRACTICE');
    click('STOP PRACTICE');
    click('SKIP');
    expect(fetchQuest.mock.calls.at(-1)[2][0]).toMatch(/^猫/);
});
