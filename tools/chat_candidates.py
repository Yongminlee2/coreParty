import re, random, json, collections
from pathlib import Path
src = next(Path("C:/Users/사용자/Downloads/코어사진").glob("KakaoTalk*.txt"))
NAMES = {"조영은 코어테크 ㅇㅇ": "영은", "이화영과장님 코어": "화영", "손승현 코어테크": "승현",
         "김민수 코어테크": "민수", "박은정 코어테크": "박은정", "이은정": "이은정", "정연서 코어테크": "연서"}
rx = re.compile(r"^\[([^\]]+)\] \[(오전|오후) (\d+):(\d+)\] (.*)$")
date = None; msgs = []
for line in src.read_text(encoding="utf-8").splitlines():
    m = re.match(r"-+ (\d+)년 (\d+)월 (\d+)일", line)
    if m: date = tuple(map(int, m.groups())); continue
    m = rx.match(line)
    if m and m.group(1) in NAMES:
        msgs.append({"who": NAMES[m.group(1)], "date": date, "text": m.group(5).strip()})
BAD = re.compile(r"http|\d{3}-\d{3,4}|\d{6,}|계좌|주소|아파트|병원|아프|우울|죽|씨발|ㅅㅂ|새끼|병신|지랄|이모티콘|사진|동영상|삭제|월급|연봉|퇴사|이직|회사|팀장|대표|돈|원\b|만원|카드|비번|비밀번호|남친|남자친구|애인|헤어|결혼|임신|생리|다이어트|몸무게|\bkg")
cand = [m for m in msgs if 12 <= len(m["text"]) <= 45 and not BAD.search(m["text"]) and not re.fullmatch(r"[ㅋㅎㅠㅜ\s!?.~]+", m["text"])]
print(len(msgs), len(cand))
random.seed(7); random.shuffle(cand)
by = collections.defaultdict(list)
for m in cand: by[m["who"]].append(m)
for w, l in by.items(): print("==", w, len(l)); [print("  ", x["date"], x["text"]) for x in l[:12]]
cnt = collections.Counter(m["who"] for m in msgs); print(cnt)
laugh = collections.Counter(m["who"] for m in msgs if "ㅋㅋㅋ" in m["text"]); print("ㅋㅋㅋ", laugh)
cry = collections.Counter(m["who"] for m in msgs if "ㅠ" in m["text"]); print("ㅠ", cry)
json.dump(cand, open("build_tmp/cand.json", "w", encoding="utf-8"), ensure_ascii=False)
