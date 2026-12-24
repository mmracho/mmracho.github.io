"""Build src/data/radicals.json from KRADFILE.

Only kanji that appear in src/data/vocab.json are kept. Run this again after
adding words to vocab.json:

    python scripts/build_radicals.py
"""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
KRADFILE = ROOT / "src/resources/kradfile_conv"
VOCAB = ROOT / "src/data/vocab.json"
OUTPUT = ROOT / "src/data/radicals.json"

vocab = json.loads(VOCAB.read_text(encoding="utf-8"))
used = {char for word in vocab for char in word[0]}

radicals = {}
for line in KRADFILE.read_text(encoding="utf-8").splitlines():
    if line.startswith("#") or ":" not in line:
        continue
    kanji, parts = line.split(":", 1)
    kanji = kanji.strip()
    if kanji in used:
        radicals[kanji] = parts.replace(" ", "")

rows = [f"{json.dumps(k, ensure_ascii=False)}:{json.dumps(v, ensure_ascii=False)}"
        for k, v in radicals.items()]
OUTPUT.write_text("{\n" + ",\n".join(rows) + "\n}\n", encoding="utf-8", newline="\n")
print(f"Wrote {len(radicals)} kanji to {OUTPUT.relative_to(ROOT)}")
