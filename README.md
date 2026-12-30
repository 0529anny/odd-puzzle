# ODD PUZZLE, Pieces of 2027 (V4.1)

빌드 과정이 없는 정적 웹 앱입니다. 이 폴더를 그대로 올리면 동작합니다.

## 배포
- Vercel, Netlify, Cloudflare Pages, GitHub Pages: 새 프로젝트를 만들고 이 폴더를 루트로 올리세요. 빌드 명령은 비워 둡니다.
- HTTPS 주소에서만 홈 화면 추가와 오프라인 실행이 켜집니다.
- 새 버전을 올릴 때마다 `sw.js` 첫 줄의 `V` 값을 바꿔주세요.
- 링크 미리보기 이미지가 뜨지 않으면 `index.html`의 `og:image`를 `https://내주소/icons/og.jpg`처럼 전체 주소로 바꿔주세요.

로컬 확인: `npx serve .` 또는 `python3 -m http.server`

## 구조
- `js/state.js` 상태 구조. 조각의 디자인(`pieces`)과 하루 기록(`records`)을 분리하고, V1 데이터를 옮깁니다. V2, V3 데이터는 그대로 씁니다.
- `js/engine.js` 퍼즐 외곽선과 투명 아크릴 렌더링. 화면, 미리보기, 저장 이미지가 모두 이 코드를 씁니다.
- `js/themes.js` 다섯 테마의 소재, 사진 보정값, 오브제 구성, 인터페이스 컬러(`TONE`), 테마 배경 목록(`BACKDROPS`)
- `js/auto.js` 전체 꾸미기. 밀도 예산을 정한 뒤 이웃 조각끼리 겨루지 않게 자리를 바꿉니다.
- `js/finder.js` 얼굴 위치 찾기(사람, 고양이). 기기 안에서만 동작합니다.
- `js/photo.js` 사진 축소, 톤 분석, 크롭
- `css/app.css` 화면 스타일. 테마별 화면 색은 맨 위 `[data-theme]`에 있습니다.
- `js/app.js` 화면 흐름 / `js/editor.js` 조각 편집과 기록 / `js/save.js`, `js/export.js` 이미지 저장
- `js/store.js` IndexedDB 저장(V1부터 같은 저장소를 그대로 사용)
- `assets/ui/` 물결 빛, 그림자 속 빛, 테마별 벽 배경(`room-*`), 랜딩 이미지
- `assets/bg/` 테마 배경 30종(직접 제작), `assets/bg/s/`는 썸네일
- `assets/테마/` 오브제와 소재 이미지. `assets/sample/`은 직접 제작한 샘플 그림입니다.

## 데이터
사진과 달력은 사용자의 브라우저에만 저장되고 외부로 전송되지 않습니다.

## 글꼴 라이선스
Pretendard, Urbanist. 모두 SIL Open Font License입니다.

## 얼굴 찾기 데이터
`assets/finder.json`은 OpenCV의 haarcascade 데이터(Intel License)를 변환한 파일입니다.
