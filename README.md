# Hello there!
I created this project for the purpose of practicing programming and 
to make a fun app to test my own Japanese Vocabulary.

https://mmracho.github.io/

Future plans on the app:
-> Clean vocabulary list
-> Better selection/input method for answering
-> Improve similar kanji algorithm
-> Scoreboard
-> Better meaning list

## Editing the vocabulary
Words are in `src/data/vocab.json`, one per line: `[kanji, kana, meaning, JLPT level]`.
After adding words, run `python scripts/build_radicals.py` so that new kanji get similar-looking choices.

## Word audio
Words are read aloud from the recordings in `public/audio`, by Tofugu and WaniKani ([CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), which also covers the edited copies here). The player's device reads the other words. `src/data/speech.json` lists the words with a recording, and the ones the device would misread from kanji.
After adding words, run `scripts/build_audio.py`; the top of the file says what it needs.

## Progress and today's words
Each browser keeps a score per word and the day it is due again, separately for kanji and kana. The gaps and the number of new words per day are at the top of `src/game/progress.mjs`. Scores are tied to a word's kanji, kana and level, so changing one of those in `vocab.json` resets that word.

The highest streak and the chosen levels, mode and sound setting are kept in the browser too.

## How the code is laid out
- `src/game/useGame.mjs` holds the rules: what each button does and what is on screen.
- `src/game/fetchQuest.mjs` picks the questions and tiles, and checks answers.
- `src/game/speak.mjs` reads words aloud.
- `src/game/progress.mjs` saves scores and the highest streak.
- The `.jsx` files in `src/components` only draw the screens.

## Running it on your computer
Needs Node.js 22.22.2 or newer (Node 24: 24.15 or newer). Run `npm install` once, then:
- `npm start` opens a local copy that updates as you edit
- `npm test` runs the tests
- `npm run lint` looks for common mistakes in the code
- `npm run preview` shows the result of `npm run build`

Every pull request runs the lint, the tests and the build automatically (`.github/workflows/checks.yml`).

## Releasing
Merging to `main` publishes the site: GitHub runs the tests, builds the game and puts it live (`.github/workflows/publish.yml`). Nothing is published if a test or the build fails.

To undo a release, revert its pull request on GitHub and merge the revert.

Built with [Vite](https://vite.dev/).
