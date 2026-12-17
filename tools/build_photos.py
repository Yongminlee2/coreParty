"""사진 축소 + 얼굴 조각 + 암호화. 실행: cpvenv python tools/build_photos.py"""
import io, json, os, sys, uuid
from pathlib import Path
import mediapipe as mp
import numpy as np
from PIL import Image, ImageOps
sys.path.insert(0, str(Path(__file__).parent))
import crypto_util as C

ROOT = Path(__file__).parent.parent
OUT = ROOT / "site" / "data"
TMP = ROOT / "build_tmp"
cfg = json.loads((ROOT / "tools" / "people.json").read_text(encoding="utf-8"))
SRC = Path(cfg["src"])
EXTS = {".jpg", ".jpeg", ".png"}

mk = ROOT / "secrets" / "master.key"
if mk.exists():
    master = mk.read_bytes()
else:
    master = os.urandom(32); mk.write_bytes(master)

mesh = mp.solutions.face_mesh.FaceMesh(static_image_mode=True, max_num_faces=3, refine_landmarks=False)


def save(img: Image.Image, long_side: int, q: int) -> str:
    img = img.copy(); img.thumbnail((long_side, long_side))
    buf = io.BytesIO(); img.save(buf, "WEBP", quality=q)
    name = uuid.uuid4().hex[:16] + ".bin"
    (OUT / name).write_bytes(C.enc(master, buf.getvalue()))
    return name


def crops(img: Image.Image, minfrac=0.08):
    """한 사람만 크게 나온 사진에서 눈/코/입/귀 조각. 실패하면 []"""
    w, h = img.size
    small = img.copy(); small.thumbnail((1000, 1000))
    r = mesh.process(np.asarray(small.convert("RGB")))
    if not r.multi_face_landmarks:
        return []
    width = lambda f: abs(f.landmark[454].x - f.landmark[234].x)
    fl = sorted(r.multi_face_landmarks, key=width, reverse=True)
    if len(fl) > 1 and width(fl[1]) > width(fl[0]) * 0.6:
        return []  # 비슷한 크기 얼굴이 둘 이상이면 누구인지 불확실
    lm = fl[0].landmark
    P = lambda i: (lm[i].x * w, lm[i].y * h)
    fw = abs(P(454)[0] - P(234)[0])
    if fw < w * minfrac:
        return []
    def box(c, s, ar=1.0):
        cx, cy = c; bw, bh = s, s / ar
        return (max(0, cx - bw / 2), max(0, cy - bh / 2), min(w, cx + bw / 2), min(h, cy + bh / 2))
    eye = ((P(33)[0] + P(263)[0]) / 2, (P(159)[1] + P(386)[1]) / 2)
    mid = lambda a, b: ((P(a)[0] + P(b)[0]) / 2, (P(a)[1] + P(b)[1]) / 2)
    cr = lambda b: img.crop(tuple(int(v) for v in b))
    wide = {"eye": cr(box(eye, fw * 0.95, 2.0)), "nose": cr(box(P(1), fw * 0.38)), "mouth": cr(box(P(13), fw * 0.5, 1.5))}
    tight = [("eye", cr(box(mid(33, 133), fw * 0.26, 1.3))), ("eye", cr(box(mid(263, 362), fw * 0.26, 1.3))),
             ("nose", cr(box(P(1), fw * 0.17))), ("mouth", cr(box(P(13), fw * 0.27, 1.5)))]
    return [(k, c, wide[k]) for k, c in tight]


det = mp.solutions.face_detection.FaceDetection(model_selection=1, min_detection_confidence=0.3)


def crops2(img: Image.Image):
    """전체에서 실패하면, 작은 얼굴을 먼저 찾아 그 주변만 잘라 다시 시도"""
    r = crops(img)
    if r:
        return r
    w, h = img.size
    big = img.copy(); big.thumbnail((2000, 2000))
    d = det.process(np.asarray(big))
    if not d.detections:
        return []
    bb = max(d.detections, key=lambda x: x.location_data.relative_bounding_box.width).location_data.relative_bounding_box
    cx, cy, s = (bb.xmin + bb.width / 2) * w, (bb.ymin + bb.height / 2) * h, bb.width * w * 3
    reg = img.crop((int(max(0, cx - s / 2)), int(max(0, cy - s / 2)), int(min(w, cx + s / 2)), int(min(h, cy + s / 2))))
    return crops(reg, 0.2)


def process(folder: Path, want_faces: bool):
    photos, faces = [], []
    for f in sorted(folder.iterdir()):
        if f.suffix.lower() not in EXTS:
            continue
        try:
            im = ImageOps.exif_transpose(Image.open(f)).convert("RGB")
        except Exception as e:
            print("skip", f.name, e); continue
        entry = {"img": save(im, 1080, 72), "thumb": save(im, 360, 68)}
        photos.append(entry)
        if want_faces:
            for part, c, wd in crops2(im):
                if c.width < 55 or c.height < 40:
                    continue
                faces.append({"part": part, "file": save(c, 420, 80), "hint": save(wd, 420, 80), "photo": entry["img"]})
                (TMP / "faces").mkdir(parents=True, exist_ok=True)
                c.thumbnail((200, 200)); c.save(TMP / "faces" / f"{folder.name}_{part}_{len(faces)}.jpg")
    return photos, faces


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("*.bin"):
        old.unlink()
    manifest = {"people": [], "group": []}
    for p in cfg["people"]:
        photos, faces = process(SRC / p["folder"], True)
        manifest["people"].append({"id": p["id"], "name": p["name"], "photos": photos, "faces": faces})
        print(p["name"], len(photos), "photos", len(faces), "face crops")
    manifest["group"], _ = process(SRC / "단체", False)
    print("group", len(manifest["group"]))
    (ROOT / "build_tmp").mkdir(exist_ok=True)
    (ROOT / "build_tmp" / "manifest.json").write_text(json.dumps(manifest, ensure_ascii=False), encoding="utf-8")
    wraps = C.wrap_master(master, {p["id"]: p["aliases"] for p in cfg["people"]})
    (OUT / "wraps.json").write_text(json.dumps(wraps), encoding="utf-8")
    total = sum(f.stat().st_size for f in OUT.glob("*")) / 1e6
    print(f"total {total:.1f} MB")
