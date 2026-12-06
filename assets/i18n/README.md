# 다국어 사이트 (ko · en · ja · zh-Hans · hi)

심야오락실(All Night Arcade)의 언어 파일입니다. 외부 CDN 없이 정적 파일만 씁니다.

## 파일

| 파일 | 역할 |
|---|---|
| `site.js` | 사이트 화면 사전 `window.SIMYA_I18N_SITE` — index.html·play.html 의 고정 문구 144키 × 5개 언어 |
| `games.js` | 게임 카드·플레이 제목/설명 사전 `window.SIMYA_I18N_GAMES` — 게임 43종 × 4개 언어(en·ja·zh-Hans·hi). 한국어는 `games.json` 원문 |
| `lang.js` | 사이트 런타임 `window.I18N` — 언어 결정, DOM 반영, 언어 선택 UI, 게임에 `?lang=` 넘기기 |
| `lang.css` | 언어 선택 UI + 언어별 줄바꿈 보정 |
| `game-i18n.js` | 게임 안쪽 런타임 `window.I18N`(게임 전용) — `I18N.load(['_common','게임id'])` |
| `_common/*.json` | 게임 공통 문구(시작·일시정지·점수 등) |
| `{gameId}/*.json` | 게임별 문구. 5개 언어가 다 있는 게임: hwayong, simya-fight, neon2048, neondefense, neonhorizon |
| `{gameId}/ko.json` | 나머지 게임은 한국어 문자열만 추출해 둔 상태(추후 번역용) |

## 불러오는 순서

```html
<link rel="stylesheet" href="assets/i18n/lang.css" />
<script src="assets/i18n/site.js"></script>
<script src="assets/i18n/lang.js"></script>
...
<script src="assets/i18n/games.js"></script>  <!-- 홈: home.js 앞 -->
```

## 화면에 붙이는 방법

```html
<h2 data-i18n="sec2.title">게임 진열장</h2>                     <!-- 텍스트 -->
<p data-i18n-html="about.p1">…</p>                              <!-- <b> 등 허용 -->
<div aria-label="장르 필터" data-i18n-attr="aria-label=chips.aria"></div>
<title data-i18n-doc="doc.title">…</title>
```

* 값 안의 `{n}` `{g}` 는 `I18N.setVars({n:36,g:10})` 로 채운다. 홈은 `home.js` 가 games.json 을 읽은 뒤 채우고 다시 칠한다.
* 언어 결정 순서: `?lang=` > 스위처로 직접 고른 값(`localStorage(simya-arcade-lang-pick)`) > 이 탭에서 `?lang=` 로 정해진 값(`sessionStorage`) > 브라우저 언어(`navigator.languages`) > `ko`.
  * 지원하지 않는 외국어(fr·de·vi 등) 브라우저면 `en` 으로 연다. 브라우저 언어를 하나도 못 읽을 때만 `ko`.
  * 브라우저 언어는 **첫 방문에서만** 결과를 정한다. 감지 결과는 저장하지 않으므로, 나중에 브라우저 언어를 바꾸면 그대로 따라간다.
  * 저장하는 값은 스위처로 직접 고른 것뿐(`PICK_KEY`). 마지막으로 연 언어는 게임 iframe 용으로 `simya-arcade-lang`(`STORE_KEY`)에 따로 남는다.
  * 지금 언어가 어디서 왔는지는 `I18N.source()` → `"url" | "manual" | "tab" | "browser" | "default"`.
* 언어를 바꾸면 `localStorage` 와 주소의 `?lang=` 이 함께 바뀌고, `document` 에 `simya:langchange` 이벤트가 뜬다(화면 다시 그리기용).
* 게임으로 넘어갈 때는 `I18N.gameUrl(url)`(또는 `play.html?id=…&lang=xx`)로 언어를 붙인다. 게임 안의 `game-i18n.js` 가 같은 키로 언어를 읽는다.

## 상태

* 사이트 전체(홈·플레이 화면·게임 카드)는 8개 언어(ko·en·ja·zh-Hans·hi·es·pt·id)로 표시되고, 첫 방문에는 브라우저 언어로 열린다.
* 게임 안쪽 UI 번역은 **네온 호라이즌 3D** 가 연결되어 있다(`game/네온호라이즌3D/index.html` 의 `data-i18n` + 사전).
  나머지 게임은 사전(hwayong·simya-fight·neon2048·neondefense)이 준비되어 있고, 게임 파일에 `data-i18n` 을 붙이면 바로 동작한다.
* 게임 안의 한국어 원문은 사전이 없으면 그대로 나온다(폴백).
