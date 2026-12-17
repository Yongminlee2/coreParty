"""단체 폴더 영상을 암호화해 매니페스트에 추가. build_photos.py 다음, build_quiz.py 이전에 실행."""
import json, sys, uuid
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
import crypto_util as C
ROOT = Path(__file__).parent.parent
cfg = json.loads((ROOT / "tools" / "people.json").read_text(encoding="utf-8"))
master = (ROOT / "secrets" / "master.key").read_bytes()
mf = ROOT / "build_tmp" / "manifest.json"
man = json.loads(mf.read_text(encoding="utf-8"))
man["videos"] = []
for f in sorted((Path(cfg["src"]) / "단체").glob("*.mp4")):
    name = uuid.uuid4().hex[:16] + ".bin"
    (ROOT / "site" / "data" / name).write_bytes(C.enc(master, f.read_bytes()))
    man["videos"].append({"file": name, "mb": round(f.stat().st_size / 1e6, 1)})
mf.write_text(json.dumps(man, ensure_ascii=False), encoding="utf-8")
print(len(man["videos"]), "videos")
