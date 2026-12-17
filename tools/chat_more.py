import re, random, collections, json
from pathlib import Path
src = next(Path("C:/Users/사용자/Downloads/코어사진").glob("KakaoTalk*.txt"))
NAMES = {"조영은 코어테크 ㅇㅇ": "영은", "이화영과장님 코어": "화영", "손승현 코어테크": "승현", "김민수 코어테크": "민수", "박은정 코어테크": "박은정", "이은정": "이은정", "정연서 코어테크": "연서"}
rx = re.compile(r"^\[([^\]]+)\] \[(오전|오후) (\d+):(\d+)\] (.*)$")
msgs = []; date = None
for line in src.read_text(encoding="utf-8").splitlines():
    m = re.match(r"-+ (\d+)년 (\d+)월 (\d+)일", line)
    if m: date = tuple(map(int, m.groups())); continue
    m = rx.match(line)
    if m and m.group(1) in NAMES: msgs.append((NAMES[m.group(1)], date, m.group(5).strip()))
BAD = re.compile(r"http|\d{3}-\d{3,4}|\d{5,}|계좌|주소|아파트|병원|아프|우울|죽|씨발|ㅅㅂ|새끼|병신|지랄|이모티콘|사진|동영상|삭제|월급|연봉|퇴사|이직|회사|팀장|대표|돈|만원|카드|비번|비밀번호|남친|남자친구|애인|헤어|결혼|임신|생리|다이어트|몸무게|kg|상무|부장|전무|차장|과장|대리|사원|팀|사업|프로젝트|계약|세관|고객|회의|출근|퇴근|야근|휴가|개발|이력|인사|평가|급여|보너스|샵검색|프리|님|씨\b|누구|ㅋㅋㅋㅋㅋㅋ")
good = [m for m in msgs if 14 <= len(m[2]) <= 32 and not BAD.search(m[2]) and not re.fullmatch(r"[ㅋㅎㅠㅜ\s!?.~,]+", m[2])]
random.seed(11); random.shuffle(good)
print("== 빈칸 후보")
out = []
for i, (w, d, t) in enumerate(good):
    words = [x for x in re.findall(r"[가-힣]{2,5}", t)]
    if len(words) >= 3 and len(out) < 70:
        out.append({"who": w, "text": t, "date": d}); print(len(out) - 1, w, t)
json.dump(out, open("build_tmp/blank_cand.json", "w", encoding="utf-8"), ensure_ascii=False)
# 말버릇: 사람별 특징 단어
tok = lambda t: re.findall(r"[가-힣ㅋㅎㅠㅜ]{1,6}", t)
cnt = {n: collections.Counter() for n in NAMES.values()}; tot = collections.Counter()
for w, d, t in msgs:
    for x in set(tok(t)): cnt[w][x] += 1; tot[x] += 1
print("== 말버릇")
for n, c in cnt.items():
    size = sum(1 for m in msgs if m[0] == n)
    sc = [(x, k, k / tot[x]) for x, k in c.items() if k >= 25 and len(x) >= 2 and k / tot[x] > 0.55]
    sc.sort(key=lambda z: -z[1])
    print(n, size, [(x, k, round(r, 2)) for x, k, r in sc[:12]])

print("== 낮은 기준 말버릇")
for n in ["승현", "민수", "박은정", "이은정", "연서"]:
    c = cnt[n]; sc = [(x, k, k / tot[x]) for x, k in c.items() if k >= 8 and len(x) >= 2 and k / tot[x] > 0.45]
    sc.sort(key=lambda z: -z[1]); print(n, [(x, k, round(r, 2)) for x, k, r in sc[:14]])
print("== 통계")
hrs = collections.defaultdict(list)
for line in src.read_text(encoding="utf-8").splitlines():
    m = rx.match(line)
    if m and m.group(1) in NAMES:
        h = int(m.group(3)) % 12 + (12 if m.group(2) == "오후" else 0); hrs[NAMES[m.group(1)]].append(h)
for n, l in hrs.items():
    print(n, "새벽(0-5시)", sum(1 for h in l if h < 6), "점심(12시)", sum(1 for h in l if h == 12), "저녁8시이후", sum(1 for h in l if h >= 20), "평균길이", round(sum(len(m[2]) for m in msgs if m[0] == n) / len(l), 1))
