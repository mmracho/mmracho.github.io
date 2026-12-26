# Kanji Vocabulary Game
Hello there! This is a game for learning Japanese vocabulary and remembering it, by JLPT level. It uses spaced repetition (SRS): a word you know comes back after longer and longer gaps, and a word you miss starts over.

It started in 2023 as a way for me to practice programming and test my own Japanese vocabulary. It has evolved since then: I now decide what the game should be and review every change, and [Claude](https://claude.com/) does the programming.

**Play it at https://mmracho.github.io/**. It's free, needs no account and works on phones and computers.

## How it works
- **Words:** about 7,300 words written with kanji, from JLPT N5 to N1.
- **Two modes:** you see the meaning and the kana and build the kanji, or see the meaning and the kanji and build the kana. You answer by picking tiles. The wrong kanji tiles look similar to the right ones, and the wrong kana tiles sound similar, like か and が.
- **Today's words:** the words that are due, from every level, plus up to 5 new ones from the levels you select, mixed in between. Each new word is shown and read aloud first, and asked a few questions later. Then you're done for the day.
- **Schedule:** a word you know comes back after 1 day, then after 3, 7, 14 and 30 days. If you miss it, it starts again.
- **Mastered:** a word is mastered once you get it right 5 times in a row when it is due, which takes at least 25 days. The start screen shows how many you have mastered in each level.
- **Missed words:** words you skip or get wrong go on a list you can practice. A word leaves it once you get it right twice.
- **Free play:** any word from the levels you select, for as long as you like. It adds no new words to repeat, except the ones you miss.
- **Sound:** each word is read aloud after you answer or skip it. You can turn this off.
- **Dark mode:** follows your device's setting. To always have it light or dark, choose so under Theme on the start screen.

Kanji and kana each have their own schedule, missed words and progress, because knowing how a word is read doesn't mean you know its kanji.

Progress is saved only in your browser. It doesn't carry over to other devices, and clearing the browser's data deletes it.

## Running it on your computer
Needs Node.js 22.22.2 or newer (Node 24: 24.15 or newer). Run `npm install` once, then:
- `npm start` opens a local copy that updates as you edit
- `npm test` runs the tests
- `npm run lint` looks for common mistakes in the code
- `npm run preview` shows the result of `npm run build`

Every pull request runs the lint, the tests and the build automatically (`.github/workflows/checks.yml`).

## How the code is laid out
It is a [React](https://react.dev/) app built with [Vite](https://vite.dev/). There is no server.
- `src/game/useGame.mjs` holds the rules: what each button does and what is on screen.
- `src/game/fetchQuest.mjs` picks the questions and tiles, and checks answers.
- `src/game/progress.mjs` holds the schedule, and saves progress, streaks and options in the browser.
- `src/game/speak.mjs` reads words aloud.
- `src/theme.mjs` switches between light and dark. The colors of both are at the top of `src/index.css`.
- The `.jsx` files in `src/components` only draw the screens.
- `src/data` holds the words and the data made from them by `scripts`.

## Changing the schedule
The gaps between repeats (`GAPS`) and the number of new words per day (`NEW_PER_DAY`) are at the top of `src/game/progress.mjs`. The "How to play" text in `src/components/StartScreen.jsx` mentions the gaps, and this README mentions both.

## Editing the vocabulary
Words are in `src/data/vocab.json`, one per line: `[kanji, kana, meaning, JLPT level]`. Words without kanji are not asked. Progress is tied to a word's kanji, kana and level, so changing one of those resets that word for everyone.

After adding words, run:
- `python scripts/build_radicals.py`, so that new kanji get similar-looking tiles.
- `python scripts/build_readings.py`, so that the wrong kana tiles can't spell another right reading of the word.
- `scripts/build_audio.py`, so that new words are read aloud correctly. The top of the file says what it needs.

Words with a recording play it from `public/audio`. The player's device reads the others. `src/data/speech.json` lists the words with a recording, and the ones the device would misread from kanji.

## Releasing
Merging to `main` publishes the site: GitHub runs the tests, builds the game and puts it live (`.github/workflows/publish.yml`). Nothing is published if a test or the build fails.

To undo a release, revert its pull request on GitHub and merge the revert.

## Credits
- Dictionary data: [JMdict/EDICT](https://www.edrdg.org/wiki/index.php/JMdict-EDICT_Dictionary_Project) and [KRADFILE](https://www.edrdg.org/krad/kradinf.html), © [EDRDG](https://www.edrdg.org/), used under its [licence](https://www.edrdg.org/edrdg/licence.html).
- JLPT word list: [Jonathan Waller](http://www.tanos.co.uk/jlpt/) ([CC BY](http://www.tanos.co.uk/jlpt/sharing/)), edited.
- Recordings: [Tofugu and WaniKani](https://github.com/tofugu/japanese-vocabulary-pronunciation-audio) ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/)), volume and file size changed. The same licence covers the edited copies here.
