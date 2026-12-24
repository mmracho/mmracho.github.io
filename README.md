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

## Releasing
The live site is the built copy in `docs/`. Run `npm run build` and replace the contents of `docs/` with `build/`.

Used Create React App for my base.
This project was bootstrapped with [Create React App](https://github.com/facebook/create-react-app).
