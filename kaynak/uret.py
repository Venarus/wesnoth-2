# Kullanim: python uret.py <cikti klasoru> <birim> [<birim> ...]
import pickle
import sys
import time
import traceback
from pathlib import Path

HERE = Path(__file__).parent
for name in ("karakter_motoru.py", "govde_ve_donanim.py", "karakterler.py", "doga.py"):
    path = HERE / name
    if path.exists():
        exec(compile(path.read_text(encoding="utf-8"), str(path), "exec"), globals())

target = Path(sys.argv[1])
target.mkdir(parents=True, exist_ok=True)
for name in sys.argv[2:]:
    began = time.time()
    try:
        if name in UNITS:
            full, low, joints, fig = make_unit(name)
            pickle.dump({"full": full, "low": low, "joints": joints, "scale": fig.scale}, open(target / f"{name}.pkl", "wb"))
        else:
            full, low = make_prop(name)
            tiny = low if low is full else lower_detail(full, .10)
            pickle.dump({"full": full, "low": low, "tiny": tiny, "joints": [], "scale": 1}, open(target / f"{name}.pkl", "wb"))
        print("OK", name, len(full["f"]), len(low["f"]), round(time.time() - began, 1), flush=True)
    except Exception:
        print("HATA", name, traceback.format_exc()[-900:], flush=True)
