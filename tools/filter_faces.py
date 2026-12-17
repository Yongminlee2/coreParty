"""너무 어둡거나(마스크) 밋밋한(피부만) 얼굴 조각을 매니페스트에서 뺀다. build_photos 다음에 실행."""
import io, json, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
import crypto_util as C
ROOT = Path(__file__).parent.parent
master = (ROOT / "secrets" / "master.key").read_bytes()
mf = ROOT / "build_tmp" / "manifest.json"
man = json.loads(mf.read_text(encoding="utf-8"))
for p in man["people"]:
    keep = []
    for f in p["faces"]:
        g = np.asarray(Image.open(io.BytesIO(C.dec(master, (ROOT / "site/data" / f["file"]).read_bytes()))).convert("L"), dtype=float)
        if g.mean() < 60 or g.std() < 16:
            continue
        keep.append(f)
    print(p["name"], len(p["faces"]), "->", len(keep)); p["faces"] = keep
mf.write_text(json.dumps(man, ensure_ascii=False), encoding="utf-8")
