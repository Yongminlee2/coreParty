"""AES-GCM 암호화 + 이름 기반 마스터키 포장. JS(site/js/crypto.js)와 형식이 같아야 함."""
import base64, hashlib, json, os
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.ciphers.aead import AESGCM
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC

ITER = 200_000


def norm(name: str) -> str:
    return "".join(name.split()).lower()


def name_id(name: str) -> str:
    return hashlib.sha256(("coreparty|" + norm(name)).encode()).hexdigest()[:16]


def enc(key: bytes, data: bytes) -> bytes:
    iv = os.urandom(12)
    return iv + AESGCM(key).encrypt(iv, data, None)


def dec(key: bytes, blob: bytes) -> bytes:
    return AESGCM(key).decrypt(blob[:12], blob[12:], None)


def derive(name: str, salt: bytes) -> bytes:
    return PBKDF2HMAC(hashes.SHA256(), 32, salt, ITER).derive(norm(name).encode())


def wrap_master(master: bytes, people: dict) -> dict:
    """people: {person_id: [aliases]} -> {name_id: {salt, blob}} ; blob 복호화 결과 = person_id|master_b64"""
    out = {}
    for pid, aliases in people.items():
        for a in aliases:
            salt = os.urandom(16)
            payload = (pid + "|" + base64.b64encode(master).decode()).encode()
            out[name_id(a)] = {"salt": base64.b64encode(salt).decode(),
                               "blob": base64.b64encode(enc(derive(a, salt), payload)).decode()}
    return out


def unwrap(wraps: dict, name: str):
    w = wraps.get(name_id(name))
    if not w:
        return None
    try:
        p = dec(derive(name, base64.b64decode(w["salt"])), base64.b64decode(w["blob"])).decode()
    except Exception:
        return None
    pid, m = p.split("|", 1)
    return pid, base64.b64decode(m)


if __name__ == "__main__":
    m = os.urandom(32)
    w = wrap_master(m, {"a": ["은정과장", "과장은정"], "b": ["은정대리"]})
    assert unwrap(w, "  은정 과장 ") == ("a", m)
    assert unwrap(w, "은정대리")[0] == "b"
    assert unwrap(w, "철수") is None
    assert dec(m, enc(m, b"hi")) == b"hi"
    print("crypto ok")
