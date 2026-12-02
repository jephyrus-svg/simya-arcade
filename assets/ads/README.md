# 인게임 광고판 (AdBoard)

게임 안의 배경 자리에 붙는 하우스 광고판입니다. 지금은 **「90초 과학」(@headamscience) 테스트 배너 1건**만 켜져 있습니다.

- `ads.js` — 로더(의존성 없음). 게임은 이 파일만 불러오고, 광고 그림·기간·링크는 `ads.json`이 정합니다.
- `ads.json` — 광고 목록과 슬롯 정의. **그림을 갈아 끼우거나 기간을 정할 때 이 파일만 고칩니다.**
- `creative/` — 512×128 PNG 크리에이티브. 외부 핫링크 없이 이 저장소에서 직접 서빙합니다.

## 게임에 붙는 코드 (3줄)

```html
<script src="../../assets/ads/ads.js"></script>
```

```js
if (window.AdBoard) AdBoard.init({ genres: ['슈팅'], slots: ['shoot.sky', 'title.strip'] });
var ad = AdBoard.pick('shoot.sky');                    // 없으면 null
AdBoard.draw(ctx, ad, x, y, w, h, { alpha: 0.9 });     // 그렸으면 true, 아니면 기본 그래픽
```

캔버스 게임의 타이틀 화면처럼 DOM 띠가 필요한 곳은 `AdBoard.mountOverlay(host, 'title.strip')`를 씁니다.

## 원칙

1. 광고는 **배경 레이어**에만. 적·플레이어·히트박스·HUD와 겹치지 않습니다.
2. 진행 중 화면의 광고판은 **클릭을 받지 않습니다**. 클릭은 타이틀·결과 화면의 띠에서만, 항상 새 창(`rel="noopener noreferrer sponsored"`).
3. **광고가 없거나 실패하면 아무것도 그리지 않습니다.** (`?ads=off`로 확인) 게임은 원래 그래픽 그대로 돌아갑니다.
4. 'AD' 표기는 로더가 그립니다. 표기를 넣을 수 없을 만큼 작은 자리에는 광고를 그리지 않습니다.
5. 크리에이티브: 512×128(4:1), 40KB 이하, 가장자리 8px 안전 여백.

## 운영

| 하고 싶은 일 | 하는 법 |
|---|---|
| 배너 그림 교체 | 같은 파일명으로 PNG 교체 → 커밋 |
| 노출 기간 | `ads.json`의 `start` / `end` (`YYYY-MM-DD`, 그날 포함) |
| 즉시 내리기 | 해당 항목 `enabled: false` |
| 다른 광고 켜기 | `enabled: true` (심야오락실·후원·광고자리 안내가 꺼진 채로 들어 있음) |
| 광고 끈 상태 확인 | 게임 주소 뒤에 `?ads=off` |

광고 기준(금지 업종·기법)과 슬롯 배치 설계는 `work/인게임-광고/설계.md`(작업 폴더)에 있습니다.
