# Rhythm Maker

DJMAX 스타일 혼자 하는 리듬게임 (PC). 노래 파일을 넣으면 채보를 자동으로 만들어 줍니다.

## 실행 방법 (Windows)
1. [Releases](../../releases)에서 `RhythmMaker-win32-x64.zip` 다운로드
2. 압축 풀기
3. `RhythmMaker.exe` 실행 → 노래 파일(MP3/OGG/WAV/FLAC) 끌어다 놓기

> 서명되지 않은 exe라 Windows SmartScreen이 뜨면 **추가 정보 → 실행**을 누르세요.

## 조작
| 모드 | 키 |
|---|---|
| 4B | D F J K |
| 5B | D F Space J K |
| 6B | S D F J K L |

`Esc` 일시정지 · `F11` 전체화면 · 메뉴에서 `Enter` 시작

키는 **⚙ 설정 → 키 설정**에서 모드별로 바꿀 수 있어요 (메뉴·일시정지 화면 모두 가능).

## 기능
- 음악 분석: BPM·첫 박 자동 검출, 저/중/고음 대역별 온셋, 구간 세기
- 난이도 EASY / HARD / MAXIMUM 자동 생성 (레벨 자동 산정)
- 플레이 편의 규칙: 같은 키 연타 최소 간격, 손 번갈이, 동시치기 개수 제한, 초당 노트 상한, 롱노트 중 같은 손 비우기
- 판정 MAX 100% ~ 1% / BREAK, 롱노트, 오토플레이(채보 미리보기), 배속·싱크 조절, 최고 기록 저장
- 설정 탭: 모드별 키 설정, 전체/음악/타격음 볼륨, 타격음 종류(클랩·틱·드럼·끄기), 배속·싱크 — 자동 저장
- 내 노래 라이브러리: 넣은 노래는 `%APPDATA%\RhythmMaker\library`에 저장되어 앱을 껐다 켜도, 새 버전으로 바꿔도 남아요 (BPM·첫 박 수정값 포함, 여러 곡 한 번에 추가 가능)
- 노트 모양 6종(일자·입체·캡슐·원·다이아·화살표)과 두께 조절
- 배치 옵션: 랜덤 / 하프 랜덤 / 맥스 랜덤 (맥스 랜덤은 롱노트 중인 라인과 너무 빠른 연타를 피함)
- 채보 JSON 내보내기

## 개발
```
npm install
npm start          # 실행
npm test           # 채보 엔진 테스트 (합성 음원으로 BPM·박 위치·편의 규칙 검증)
npm run dist:win   # Windows 빌드 (dist/)
```
main에 푸시하면 GitHub Actions가 Windows 빌드를 만들어 `package.json` 버전으로 릴리스를 올립니다 (버전을 올리면 새 릴리스).

## 구조
- `src/engine.js` — 음악 분석 + 규칙 기반 채보 생성 (DOM 없음, Node에서 테스트 가능)
- `src/index.html` — 게임 화면 (빌드 시 엔진이 인라인되어 `app/index.html` 생성)
- `main.js`, `preload.js`, `library.js` — Electron 창과 노래 라이브러리(디스크 저장)

## 다음 단계
- 공개 채보 데이터(osu!mania 등)로 학습한 배치 모델로 규칙 기반 생성기 교체
- 가변 BPM 곡 지원, 곡 라이브러리 저장
