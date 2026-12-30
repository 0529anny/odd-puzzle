# V4 변경 내역

V3 파일 242개 기준: 수정 36개, 추가 66개, 삭제 1개, 그대로 205개.
(이 문서와 SHA256SUMS.txt는 비교에서 제외했습니다.)

## 빠른 확인
- `sw.js` 둘째 줄이 `odd-puzzle-4`이면 V4입니다. V3는 `odd-puzzle-3`입니다.
- `assets/bg/` 폴더와 `js/themes.js`의 `BACKDROPS`가 있으면 V4입니다.
- 해시 확인: 이 폴더에서 `shasum -a 256 -c SHA256SUMS.txt`

## 수정 사항과 위치
1. 랜딩: 첫 화면을 보이는 높이에 맞춰 배치, 타이틀 크기와 굵기 축소 — `index.html`, `css/app.css` (`.fold`, `.hero`, `.pitch`)
2. 달력 화면: 전체 꾸미기 / 오늘의 조각 두 버튼, 하단 메뉴는 일정·테마·저장, 오늘 표시, 오늘 일정 한 줄, 다른 달은 날짜 골라 꾸미기 — `js/app.js` (`refreshBar`, `daySheet`, `overlay`)
3. 사진 탭: 내 사진 / 테마 배경, 랜덤 꾸미기 — `js/editor.js` (`photo`), `js/themes.js` (`BACKDROPS`), `assets/bg/`
4. 테마별 화면 분위기, Moonlight 다크 화면 — `css/app.css` (`[data-theme]`), `js/themes.js` (`tone`), `assets/ui/room-*`
   테마 변경 시 고정 조각은 원래 소재까지 유지, 고정하지 않은 조각의 이전 색과 장식은 제거 — `js/auto.js` (`retheme`), `js/engine.js` (`renderPiece`)
5. 로고 25px → 18px, 모든 화면의 헤더 높이 통일 — `css/app.css`
6. 달력 완성도
   - 사진 배치, 포토카드 규격 통일, 장식과 텍스처 비율 — `js/auto.js` (`autofill`)
   - 돌기와 홈을 피하는 얼굴 크롭 — `js/photo.js` (`autoCrop`), 가까이 찍은 얼굴 인식 — `js/finder.js`
   - 사진 색감 보정, 날짜 대비, 물결 빛 줄이기, 월·연도 표기 정리, 키링 위치 — `js/engine.js`

## 바뀌지 않은 것
- 데이터 구조와 저장 방식(`js/state.js`, `js/store.js`), 이미지 저장, 퍼즐 비율 1:1.15와 외곽선, 키링과 아크릴 케이스. V1부터 V3까지 만든 달력은 그대로 열립니다.

## 추가
- assets/bg/grape-aurora.webp
- assets/bg/grape-crystal.webp
- assets/bg/grape-flower.webp
- assets/bg/grape-holo.webp
- assets/bg/grape-satin.webp
- assets/bg/grape-sky.webp
- assets/bg/ice-drops.webp
- assets/bg/ice-ice.webp
- assets/bg/ice-ripple.webp
- assets/bg/ice-sea.webp
- assets/bg/ice-silver.webp
- assets/bg/ice-sky.webp
- assets/bg/lace-cream.webp
- assets/bg/lace-film.webp
- assets/bg/lace-flower.webp
- assets/bg/lace-gold.webp
- assets/bg/lace-lace.webp
- assets/bg/lace-window.webp
- assets/bg/milk-flower.webp
- assets/bg/milk-milk.webp
- assets/bg/milk-pearl.webp
- assets/bg/milk-ribbon.webp
- assets/bg/milk-satin.webp
- assets/bg/milk-sunset.webp
- assets/bg/moon-chrome.webp
- assets/bg/moon-land.webp
- assets/bg/moon-moon.webp
- assets/bg/moon-night.webp
- assets/bg/moon-satin.webp
- assets/bg/moon-sea.webp
- assets/bg/s/grape-aurora.webp
- assets/bg/s/grape-crystal.webp
- assets/bg/s/grape-flower.webp
- assets/bg/s/grape-holo.webp
- assets/bg/s/grape-satin.webp
- assets/bg/s/grape-sky.webp
- assets/bg/s/ice-drops.webp
- assets/bg/s/ice-ice.webp
- assets/bg/s/ice-ripple.webp
- assets/bg/s/ice-sea.webp
- assets/bg/s/ice-silver.webp
- assets/bg/s/ice-sky.webp
- assets/bg/s/lace-cream.webp
- assets/bg/s/lace-film.webp
- assets/bg/s/lace-flower.webp
- assets/bg/s/lace-gold.webp
- assets/bg/s/lace-lace.webp
- assets/bg/s/lace-window.webp
- assets/bg/s/milk-flower.webp
- assets/bg/s/milk-milk.webp
- assets/bg/s/milk-pearl.webp
- assets/bg/s/milk-ribbon.webp
- assets/bg/s/milk-satin.webp
- assets/bg/s/milk-sunset.webp
- assets/bg/s/moon-chrome.webp
- assets/bg/s/moon-land.webp
- assets/bg/s/moon-moon.webp
- assets/bg/s/moon-night.webp
- assets/bg/s/moon-satin.webp
- assets/bg/s/moon-sea.webp
- assets/ui/room-grape.webp
- assets/ui/room-ice.webp
- assets/ui/room-lace.webp
- assets/ui/room-milk.webp
- assets/ui/room-moon.webp
- assets/ui/room-plain.webp

## 수정
- README.md
- assets/moon/t-haze1.webp
- assets/moon/t-holo.webp
- assets/moon/t-lace.webp
- assets/ui/hero-glint.webp
- assets/ui/hero.webp
- assets/ui/hp1.webp
- assets/ui/hp2.webp
- assets/ui/hp3.webp
- assets/ui/solo.webp
- assets/ui/tb-grape.webp
- assets/ui/tb-ice.webp
- assets/ui/tb-lace.webp
- assets/ui/tb-milk.webp
- assets/ui/tb-moon.webp
- assets/ui/th-grape.webp
- assets/ui/th-ice.webp
- assets/ui/th-lace.webp
- assets/ui/th-milk.webp
- assets/ui/th-moon.webp
- assets/ui/wall.webp
- css/app.css
- icons/icon-180.png
- icons/icon-192.png
- icons/icon-512.png
- icons/og.jpg
- index.html
- js/app.js
- js/auto.js
- js/editor.js
- js/engine.js
- js/finder.js
- js/photo.js
- js/themes.js
- manifest.webmanifest
- sw.js

## 삭제
- assets/ui/room.webp
