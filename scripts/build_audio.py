"""Build public/audio and src/data/speech.json: how each word is read aloud.

- Words with a recording by Tofugu and WaniKani get that file, at an even volume.
- For the others, the player's device reads the kanji. Words that it could
  misread, because JMdict has another reading for the kanji or doesn't list the
  word, are read from kana instead.

Run this again after adding words to vocab.json. It needs ffmpeg, a copy of
https://github.com/tofugu/japanese-vocabulary-pronunciation-audio, and
"pip install numpy jamdict-data":

    python scripts/build_audio.py path/to/japanese-vocabulary-pronunciation-audio
"""
import json
import sqlite3
import subprocess
import sys
import unicodedata
from collections import defaultdict
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import numpy as np
from jamdict_data import JAMDICT_DB_PATH

ROOT = Path(__file__).resolve().parent.parent
VOCAB = ROOT / "src/data/vocab.json"
AUDIO = ROOT / "public/audio"
OUTPUT = ROOT / "src/data/speech.json"
SOURCE = Path(sys.argv[1]) / "lib/mp3"

LEVEL = -20  # dB, the volume of the voiced part of each recording
PEAK = -1  # dB, never louder than this, to avoid distortion
RATE = 44100


def hiragana(text):
    return "".join(chr(ord(c) - 0x60) if "ァ" <= c <= "ヶ" else c for c in text)


def dictionary_readings():
    """All readings of each kanji spelling in JMdict, without the outdated and irregular ones."""
    db = sqlite3.connect(f"file:{JAMDICT_DB_PATH}?mode=ro", uri=True)
    only_for = defaultdict(set)  # some readings belong to some of the spellings only
    for kana_id, kanji in db.execute("SELECT kid, text FROM KNR"):
        only_for[kana_id].add(kanji)
    unusual = {kana_id for kana_id, info in db.execute("SELECT kid, text FROM KNI")
               if "out-dated" in info or "irregular" in info}
    entries = defaultdict(list)
    for kana_id, entry, kana, no_kanji in db.execute("SELECT ID, idseq, text, nokanji FROM Kana"):
        if not no_kanji and kana_id not in unusual:
            entries[entry].append((kana_id, hiragana(kana)))
    readings = defaultdict(set)
    for entry, kanji in db.execute("SELECT idseq, text FROM Kanji"):
        for kana_id, kana in entries[entry]:
            if kana_id not in only_for or kanji in only_for[kana_id]:
                readings[kanji].add(kana)
    return readings


def convert(source, target):
    """Copies a recording at an even volume."""
    pcm = subprocess.run(
        ["ffmpeg", "-v", "error", "-i", source, "-ac", "1", "-ar", str(RATE), "-f", "s16le", "-"],
        capture_output=True, check=True).stdout
    sound = np.frombuffer(pcm, np.int16) / 32768
    frame = RATE // 100
    frames = sound[:len(sound) // frame * frame].reshape(-1, frame)
    power = (frames ** 2).mean(axis=1)
    voiced = power[power > power.max() / 100].mean()
    gain = min(LEVEL - 10 * np.log10(voiced), PEAK - 20 * np.log10(np.abs(sound).max()))
    subprocess.run(
        ["ffmpeg", "-v", "error", "-y", "-i", source, "-map_metadata", "-1", "-af", f"volume={gain:.2f}dB",
         "-ac", "1", "-b:a", "64k", target], check=True)


vocab = json.loads(VOCAB.read_text(encoding="utf-8"))
# In the game, words written only in kana are left out.
words = sorted({(kanji, kana) for kanji, kana, *_ in vocab if any("\u4e00" <= c <= "\u9fff" for c in kanji)})
recordings = {unicodedata.normalize("NFC", path.stem): path for path in SOURCE.glob("*.mp3")}
readings = dictionary_readings()
for kanji, kana in words:
    if kanji in readings:
        readings[kanji].add(hiragana(kana))

recorded, misread = [], []
for kanji, kana in words:
    name = f"{kanji}【{kana}】"
    if name in recordings:
        recorded.append(name)
    elif readings.get(kanji) != {hiragana(kana)}:
        misread.append(name)

AUDIO.mkdir(parents=True, exist_ok=True)
for old in AUDIO.glob("*.mp3"):
    old.unlink()
with ThreadPoolExecutor() as pool:
    list(pool.map(lambda name: convert(recordings[name], AUDIO / f"{name}.mp3"), recorded))

OUTPUT.write_text(json.dumps({"recorded": recorded, "misread": misread}, ensure_ascii=False, indent=0) + "\n",
                  encoding="utf-8", newline="\n")
print(f"{len(recorded)} recorded, {len(misread)} read from kana, {len(words) - len(recorded) - len(misread)} from kanji")
