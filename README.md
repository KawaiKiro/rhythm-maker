# Rhythm Maker

DJMAX 스타일 혼자 하는 리듬게임 (PC). 노래 파일을 넣으면 채보를 자동으로 만들어 줍니다.

## 실행 방법 (Android)
1. 휴대폰으로 [Releases](../../releases)에서 `RhythmMaker.apk` 다운로드
2. 열어서 설치 ('출처를 알 수 없는 앱' 허용 필요)
3. 레인을 터치해서 플레이, 왼쪽 위 Ⅱ 버튼으로 일시정지. 넣은 노래는 앱 안에 저장돼요.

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
- **학습 패턴 채보 생성**: DJMAX 공개 채보(ez2pattern.kr, 4B 478 · 5B 425 · 6B 420개)에서 배운 통계로 라인 배치·동시치기·롱노트 비율·레벨을 정해요. 타이밍은 항상 노래 분석에서 나와요. 메뉴에서 '규칙 기반'으로 바꿔 비교할 수 있어요.
- 점수 · 등급(S+ ~ F) · **FEVER** 배율: 콤보를 이어가면 게이지가 차서 x1 → x5까지 올라가고, BREAK가 나면 x1로 돌아가요. 최고 점수 저장
- 채보 JSON 내보내기

## 개발
```
npm install
npm start          # 실행
npm test           # 채보 엔진 테스트 (합성 음원으로 BPM·박 위치·편의 규칙 검증)
npm run dist:win   # Windows 빌드 (dist/)
npm run android:prepare && npm run android:apk   # Android APK (Android SDK + JDK 21 필요)
```
main에 푸시하면 GitHub Actions가 Windows 빌드를 만들어 `package.json` 버전으로 릴리스를 올립니다 (버전을 올리면 새 릴리스).

## 구조
- `src/engine.js` — 음악 분석 + 규칙 기반 채보 생성 (DOM 없음, Node에서 테스트 가능)
- `src/index.html` — 게임 화면 (빌드 시 엔진이 인라인되어 `app/index.html` 생성)
- `main.js`, `preload.js`, `library.js` — Electron 창과 노래 라이브러리(디스크 저장)

## 학습 데이터
`src/model.json`은 채보 원본이 아니라 **집계 통계**만 담고 있어요: 박자 간격(8구간)별 '직전 노트 배치 → 다음 배치' 빈도(1·2차), 난이도대별 동시치기 크기 분포·롱노트 비율, 레벨별 최고 밀도(NPS) 중앙값. 10회 미만으로 나온 전이는 버려서 특정 곡 채보가 재현되지 않게 했어요. 수집·집계 스크립트는 `tools/aggregate.browser.js`.

## 다음 단계
- 리듬(타이밍)까지 학습: 음악 특징 ↔ 노트 위치를 함께 배우는 모델
- 가변 BPM 곡 지원, 곡 라이브러리 저장
