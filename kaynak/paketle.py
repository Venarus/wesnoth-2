# Kullanim: python paketle.py <kaynak> <model klasoru> <models.js>

import pickle, sys
from pathlib import Path
HERE = Path(sys.argv[1])
for n in ("karakter_motoru.py",):
    exec(compile((HERE / n).read_text(encoding="utf-8"), n, "exec"), globals())
pack = Pack()
for path in sorted(Path(sys.argv[2]).glob("*.pkl")):
    item = pickle.load(open(path, "rb"))
    lods = item["lods"] if "lods" in item else [item["full"]] if item["low"] is item["full"] or len(item["low"]["f"]) == len(item["full"]["f"]) else [item["full"], item["low"]] + ([item["tiny"]] if "tiny" in item else [])
    pack.add(path.stem, lods, item["joints"], item["scale"])
pack.write(sys.argv[3])
print(len(pack.index), round(len(pack.blob) / 1e6, 1), "MB")
