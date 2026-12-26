"""Build src/data/readings.json: the other ways to read each word's kanji in JMdict.

The game never offers kana tiles that could spell one of these, because a right
reading would then be marked as wrong. E.g. 入口 is いりくち here, so no ぐ.

Run this again after adding words to vocab.json. It needs "pip install jamdict-data":

    python scripts/build_readings.py
"""
import json
import re
import sqlite3
from collections import Counter, defaultdict
from pathlib import Path

from jamdict_data import JAMDICT_DB_PATH

ROOT = Path(__file__).resolve().parent.parent
VOCAB = ROOT / "src/data/vocab.json"
OUTPUT = ROOT / "src/data/readings.json"


def dictionary_readings():
    """All hiragana readings of each kanji spelling, also outdated and irregular ones."""
    db = sqlite3.connect(f"file:{JAMDICT_DB_PATH}?mode=ro", uri=True)
    only_for = defaultdict(set)  # some readings belong to some of the spellings only
    for kana_id, kanji in db.execute("SELECT kid, text FROM KNR"):
        only_for[kana_id].add(kanji)
    entries = defaultdict(list)
    for kana_id, entry, kana, no_kanji in db.execute("SELECT ID, idseq, text, nokanji FROM Kana"):
        if not no_kanji and re.fullmatch("[ぁ-ゖ]+", kana):
            entries[entry].append((kana_id, kana))
    readings = defaultdict(set)
    for entry, kanji in db.execute("SELECT idseq, text FROM Kanji"):
        for kana_id, kana in entries[entry]:
            if kana_id not in only_for or kanji in only_for[kana_id]:
                readings[kanji].add(kana)
    return readings


def can_block(kana, other):
    """Whether the other reading needs wrong tiles, but not more than there are (one per kana)."""
    return 0 < (Counter(other) - Counter(kana)).total() <= len(kana)


vocab = json.loads(VOCAB.read_text(encoding="utf-8"))
readings = dictionary_readings()
result = {}
for kanji, kana, *_ in sorted(vocab):
    others = sorted(other for other in readings.get(kanji, ()) if can_block(kana, other))
    if others and kanji != kana:
        result[f"{kanji}【{kana}】"] = others

lines = [f"{json.dumps(name, ensure_ascii=False)}: {json.dumps(others, ensure_ascii=False)}"
         for name, others in result.items()]
OUTPUT.write_text("{\n" + ",\n".join(lines) + "\n}\n", encoding="utf-8", newline="\n")
print(f"{len(result)} words have other readings")
