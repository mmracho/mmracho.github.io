// Reads words aloud with the Japanese voice of the player's device.
// Without one, the device stays silent or uses another voice.
const canSpeak = () => 'speechSynthesis' in window;

// Takes kana, because a voice may pick the wrong reading for kanji.
// Phones only allow sound that starts from a tap, so call this directly from a click.
function speak(kana) {
    if (!canSpeak()) return;
    // On its own, は can be taken for the particle, which is said as "wa".
    const utterance = new SpeechSynthesisUtterance(kana === 'は' ? 'ハ' : kana);
    utterance.lang = 'ja-JP';
    // The latest word replaces one still being read. Only then, as some
    // browsers drop a word that directly follows a cancel.
    if (speechSynthesis.speaking || speechSynthesis.pending) speechSynthesis.cancel();
    speechSynthesis.speak(utterance);
    speechSynthesis.resume(); // some browsers stay paused after a cancel
}

const stopSpeaking = () => speechSynthesis.cancel();

export { canSpeak, speak, stopSpeaking };
