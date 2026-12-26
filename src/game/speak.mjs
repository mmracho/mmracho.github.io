import speech from '../data/speech.json'; // built by scripts/build_audio.py

const recorded = new Set(speech.recorded);
const misread = new Set(speech.misread);
const player = new Audio();

// Reads a word aloud: a recording if there is one, otherwise the voice of the player's device.
// Phones only allow sound that starts from a tap, so call this directly from a click.
// The latest word replaces one still being read.
function speak({ kanji, kana }) {
    stopSpeaking();
    const name = `${kanji}【${kana}】`;
    // Voices sound more natural with kanji, but would get the reading of some words wrong.
    const readByDevice = () => speakText(misread.has(name) ? kana : kanji);
    if (!recorded.has(name)) {
        readByDevice();
        return;
    }
    player.src = `/audio/${encodeURIComponent(name)}.mp3`;
    player.play().catch(error => {
        // AbortError: stopped, or replaced by the next word.
        if (error.name !== 'AbortError') readByDevice();
    });
}

// Without a Japanese voice, the device stays silent or uses another voice.
function speakText(text) {
    if (!window.speechSynthesis) return;
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = 'ja-JP';
    speechSynthesis.speak(utterance);
    speechSynthesis.resume(); // some browsers stay paused after a cancel
}

function stopSpeaking() {
    player.pause();
    // Only when needed, as some browsers drop a word that directly follows a cancel.
    if (window.speechSynthesis?.speaking || window.speechSynthesis?.pending) speechSynthesis.cancel();
}

export { speak, stopSpeaking };
