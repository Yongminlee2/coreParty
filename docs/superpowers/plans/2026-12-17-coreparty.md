# coreParty Implementation Plan

> For agentic workers: use superpowers:executing-plans. Steps use checkboxes.

**Goal:** 이름으로만 열리는, 사람마다 퀴즈가 다른 폰 전용 크리스마스 앨범 웹.
**Architecture:** Python 빌드 도구가 사진을 줄이고 얼굴 조각을 만들어 AES-GCM으로 암호화(`site/data/*.bin`, `site/data/manifest.json`). 정적 `site/`가 이름→마스터키 풀기→복호화해 표시. 진행도는 localStorage.
**Tech Stack:** Python 3.12 (Pillow, opencv), 순수 HTML/CSS/JS(WebCrypto), GitHub Pages.
**Spec:** docs/superpowers/specs/2026-12-17-coreparty-design.md

## Global Constraints
- 원본 사진(`Downloads/코어사진`)과 평문 사진·카톡 원문은 저장소에 커밋 금지 (.gitignore `build_tmp/`, `secrets/`).
- 이름 정규화: 공백 제거·소문자. 은정과장/은정대리 구분.
- 폰 세로(360~430px) 우선, 외부 CDN 없음.
- 커밋 메시지에 AI 언급 금지.

## Review Focus
- 이름 앞뒤 공백·대소문자·별명 입력 → 정규화 후 통과.
- 틀린 이름 → 입장 불가, 데이터 복호화 시도조차 실패.
- 얼굴 검출 실패 사진 → 퀴즈 후보에서 제외.
- 본인 사진은 본인 얼굴 퀴즈 보기/문제에서 제외.
- 새로고침 후 진행도 유지, 이름 저장은 sessionStorage 아닌 입력 재요구 없이 localStorage(키만).

### Task 1: 암호·입장 모듈
Files: `tools/crypto_util.py`, `site/js/crypto.js`, `tests/test_crypto.py`
Interfaces: Produces `wrap_master(master:bytes, names:dict[str,list[str]])->dict`, JS `unlock(name)->CryptoKey|null`, `decrypt(key, bytes)->bytes`.
- [ ] 테스트: 정규화된 별명으로 같은 마스터키가 풀리고 틀린 이름은 실패.
- [ ] PBKDF2(SHA-256, 200k) + AES-GCM 구현, 파이썬 ↔ JS 형식 일치.
- [ ] 커밋.

### Task 2: 사진 처리 (축소·얼굴 조각·암호화)
Files: `tools/build_photos.py`, `tools/people.json`
Produces: `site/data/manifest.json`(사람별 사진 목록, 얼굴 조각 목록 {photo, part:eye|nose|mouth|ear, file}), `.bin` 파일.
- [ ] 폴더→사람 매핑(people.json), 긴 변 1080 webp q75로 축소.
- [ ] opencv 얼굴 검출 + 비율로 눈/코/입/귀 영역 크롭, 실패 사진은 faces에서 제외.
- [ ] 전부 암호화해 출력, 용량 합계 출력(목표 <60MB).
- [ ] 커밋.

### Task 3: 문제 은행 (카톡·수수께끼)
Files: `tools/build_quiz.py`, `secrets/review.md`(미커밋 검토용)
- [ ] 카톡에서 "누가 한 말?"·"언제?" 문제 생성, 민감어 필터, 수수께끼 포함.
- [ ] 검토 목록을 사용자에게 보여주고 승인된 것만 암호화해 `site/data/quiz.bin`.
- [ ] 커밋.

### Task 4: 웹앱
Files: `site/index.html`, `site/css/style.css`, `site/js/app.js`
- [ ] 입장·홈(별 진행도)·앨범·퀴즈 3종·완료 카드. 사람별 미션 = 시드(이름) 기반 선택.
- [ ] 브라우저에서 모바일 크기로 확인.
- [ ] 커밋.

### Task 5: 배포
- [ ] push, GitHub Pages(main /site 또는 Actions), 주소 확인.
