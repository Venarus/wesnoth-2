# Kullanim: python paketle.py <kaynak> <model klasoru> <models.js>
# Blender'da pismis modeller (baked) uzak gorunumunu kendi pismis renginden alir; dogada alt ayrintilar en yakin koseden boyanir.
import pickle
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

HERE = Path(sys.argv[1])
exec(compile((HERE / "karakter_motoru.py").read_text(encoding="utf-8"), "karakter_motoru.py", "exec"), globals())
FAR = 3400  # uzaktan bakarken bir birimin ucgen sayisi


def lods_of(path):
    """Bir modelin butun ayrinti duzeyleri, yakindan uzaga."""
    with open(path, "rb") as handle:
        item = pickle.load(handle)
    if "lods" in item:
        lods = item["lods"]
        if item.get("baked"):
            near = lods[0]
            for low in lods[1:]:
                low["rgb"] = near["rgb"][nearest(near["v"], low["v"])]
        return path.stem, lods, item["joints"], item["scale"]
    full = item["full"]
    if item.get("baked"):
        if len(full["f"]) <= 900:
            return path.stem, [full], item["joints"], item["scale"]
        if item["joints"]:
            return path.stem, [full, lower_detail(full, min(1, FAR / len(full["f"])))], item["joints"], item["scale"]
        for name in ("low", "tiny"):
            if name in item and item[name] is not full:
                item[name]["rgb"] = full["rgb"][nearest(full["v"], item[name]["v"])]
    same = item["low"] is full or len(item["low"]["f"]) == len(full["f"])
    lods = [full] if same else [full, item["low"]] + ([item["tiny"]] if "tiny" in item else [])
    return path.stem, lods, item["joints"], item["scale"]


if __name__ == "__main__":
    pack = Pack()
    with ProcessPoolExecutor() as pool:
        for name, lods, joints, scale in pool.map(lods_of, sorted(Path(sys.argv[2]).glob("*.pkl")), chunksize=2):
            pack.add(name, lods, joints, scale)
    pack.write(sys.argv[3])
    print(len(pack.index), round(len(pack.blob) / 1e6, 1), "MB")
