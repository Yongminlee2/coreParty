# coreParty
12/19 크리스마스 파티용 폰 전용 웹. 이름을 입력해야 열리는 암호화 앨범 + 사람별 퀴즈.
- 사진·문제는 `site/data/*.bin` (AES-GCM 암호화). 원본·열쇠(`secrets/`)는 저장소에 없음.
- 다시 만들기: `cpvenv python tools/build_photos.py` → `tools/build_quiz.py`
