import speech from '../data/speech.json'; // built by scripts/build_audio.py

const recorded = new Set(speech.recorded);
const misread = new Set(speech.misread);
const player = new Audio();
let turn = 0; // goes up when what is being read is stopped or replaced

// Reads words aloud, one after the other: a recording if there is one, otherwise the voice of the player's device.
// Phones only allow sound that starts from a tap, so call this directly from a click.
// The latest call replaces what is still being read.
function speak(...words) {
    stopSpeaking();
    readFirst(words);
}

function readFirst([word, ...others]) {
    if (!word) return;
    const { kanji, kana } = word;
    const thisTurn = turn;
    const readOthers = () => {
        if (thisTurn === turn) readFirst(others);
    };
    const name = `${kanji}【${kana}】`;
    // Voices sound more natural with kanji, but would get the reading of some words wrong.
    const readByDevice = () => speakText(misread.has(name) ? kana : kanji, readOthers);
    if (!recorded.has(name)) {
        readByDevice();
        return;
    }
    player.onended = readOthers;
    player.src = `/audio/${encodeURIComponent(name)}.mp3`;
    player.play().catch(error => {
        // AbortError: stopped, or replaced by the next word.
        if (error.name !== 'AbortError') readByDevice();
    });
}

// Without a Japanese voice, the device stays silent or uses another voice.
function speakText(text, onEnd) {
    if (!window.speechSynthesis) {
        onEnd();
        return;
    }
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    utterance.onend = onEnd;
    speechSynthesis.speak(utterance);
    speechSynthesis.resume(); // some browsers stay paused after a cancel
}

function stopSpeaking() {
    turn++;
    player.pause();
    // Only when needed, as some browsers drop a word that directly follows a cancel.
    if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) speechSynthesis.cancel();
}

export { speak, stopSpeaking };
