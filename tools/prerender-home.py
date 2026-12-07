#!/usr/bin/env python3
"""심야오락실 메인 페이지(index.html) 게임 목록 정적 프리렌더.

네이버(Yeti)처럼 자바스크립트를 실행하지 않는 검색 로봇도 게임 45종의
제목·한 줄 설명·장르·플레이 링크를 HTML 원문에서 읽을 수 있게,
`games.json` 의 목록을 `index.html` 의 진열장(#shelf)과 추천 레일
(#featRail) 안에 정적 HTML로 미리 넣어 둔다.

- 표시 내용은 `assets/home.js` 가 Korean(기본값)으로 그리는 카드와
  같은 마크업·같은 문구다. 페이지가 열리면 home.js 가 그 자리를
  games.json 기준으로 다시 그리므로(innerHTML 교체) 중복 카드는
  생기지 않고, 이후 필터·검색·다국어 동작도 그대로다.
- 게임을 추가·수정했으면 이 스크립트를 다시 돌려 주세요:

    python3 tools/prerender-home.py

필요: 표준 라이브러리만 사용한다.
"""
from __future__ import annotations

import html
import json
import re
import sys
from pathlib import Path

REPO = Path(__file__).resolve().parent.parent
GAMES_JSON = REPO / "games.json"
INDEX_HTML = REPO / "index.html"

DEFAULT_COVER = "assets/covers/_default.svg"
FALLBACK_IMG = "this.onerror=null;this.src='" + DEFAULT_COVER + "'"

SHELF_START = "<!-- prerender:shelf (tools/prerender-home.py 가 games.json 에서 생성) -->"
SHELF_END = "<!-- /prerender:shelf -->"
RAIL_START = "<!-- prerender:featRail (tools/prerender-home.py 가 games.json 에서 생성) -->"
RAIL_END = "<!-- /prerender:featRail -->"


def esc(s: object) -> str:
    return html.escape(str(s if s is not None else ""), quote=True)


def safe_path(p: str) -> str:
    """home.js 의 safePath 와 같은 규칙(허용 접두어, ..·:// 금지)."""
    s = str(p or "")
    if s.startswith(("assets/", "game/")) and ".." not in s and "://" not in s:
        return s
    return ""


def play_url(game_id: str) -> str:
    return "play.html?id=" + game_id


def badge_for(g: dict, picks: list[dict]) -> str:
    """home.js 진열장 배지와 같은 규칙. '이어서'는 브라우저마다 달라
    정적 원문에서는 만들지 않는다(접속 후 home.js 가 붙인다)."""
    if g.get("isNew"):
        return '<span class="badge new">신작</span>'
    if any(p["id"] == g["id"] for p in picks):
        return '<span class="badge">추천</span>'
    return ""


def shelf_card(g: dict, picks: list[dict]) -> str:
    cover = safe_path(g.get("cover")) or DEFAULT_COVER
    title = g.get("title", "")
    return (
        '<a class="card" href="' + esc(play_url(g["id"])) + '"'
        + (' data-new="1"' if g.get("isNew") else "")
        + ">"
        + '<div class="thumb">'
        + '<img src="' + esc(cover) + '" alt="' + esc(title + " 커버")
        + '" loading="lazy" onerror="' + FALLBACK_IMG + '">'
        + badge_for(g, picks)
        + "</div>"
        + '<div class="info">'
        + '<div class="ttl"><h3>' + esc(title) + "</h3>"
        + '<span class="g">' + esc(g.get("genre", "")) + "</span></div>"
        + "<p>" + esc(g.get("blurb", "")) + "</p>"
        + '<div class="foot"><span>' + esc(g.get("players", ""))
        + '</span><span class="pl">PLAY ▶</span></div>'
        + "</div></a>"
    )


def rail_card(g: dict, i: int) -> str:
    cover = safe_path(g.get("cover")) or DEFAULT_COVER
    title = g.get("title", "")
    tag = "추천 " + str(i + 1).zfill(2)
    return (
        '<a class="feat" href="' + esc(play_url(g["id"])) + '">'
        + '<img src="' + esc(cover) + '" alt="' + esc(title + " 커버") + '"'
        + ("" if i == 0 else ' loading="lazy"')
        + ' onerror="' + FALLBACK_IMG + '">'
        + '<div class="veil"></div>'
        + ('<span class="new">신작</span>' if g.get("isNew") else "")
        + '<div class="go" aria-hidden="true">↗</div>'
        + '<div class="txt">'
        + '<span class="tag">' + esc(tag) + "</span>"
        + "<h3>" + esc(title) + "</h3>"
        + '<p class="desc">' + esc(g.get("blurb", "")) + "</p>"
        + "</div></a>"
    )


def replace_block(doc: str, start: str, end: str, inner: str, fallback_sel: str) -> str:
    """마커 사이를 새로 채운다. 마커가 없으면 fallback_sel 로 찾은 컨테이너
    안쪽을 통째로 마커+내용으로 바꾼다(처음 한 번)."""
    pat = re.compile(re.escape(start) + r".*?" + re.escape(end), re.S)
    if pat.search(doc):
        return pat.sub(lambda m: start + inner + end, doc, count=1)

    # 컨테이너 열림 태그(id= 기준)를 찾아 그 내용을 교체한다.
    pat_sel = re.compile(
        r'(<div[^>]*' + re.escape(fallback_sel) + r'[^>]*>)(.*?)(</div>)',
        re.S,
    )
    m = pat_sel.search(doc)
    if not m:
        raise SystemExit("index.html 에서 " + fallback_sel + " 컨테이너를 찾지 못했습니다.")
    return doc[: m.start()] + m.group(1) + start + inner + end + m.group(3) + doc[m.end():]


def main() -> int:
    data = json.loads(GAMES_JSON.read_text(encoding="utf-8"))
    games = data["games"]
    featured = [g for g in games if g.get("featured")]
    picks = (featured if featured else games)[:5]

    shelf_html = "\n        ".join(shelf_card(g, picks) for g in games)
    rail_html = "\n        ".join(rail_card(g, i) for i, g in enumerate(picks))

    doc = INDEX_HTML.read_text(encoding="utf-8")
    doc = replace_block(doc, SHELF_START, SHELF_END, shelf_html, 'id="shelf"')
    doc = replace_block(doc, RAIL_START, RAIL_END, rail_html, 'id="featRail"')
    INDEX_HTML.write_text(doc, encoding="utf-8")
    print(f"index.html 프리렌더 갱신: 진열장 {len(games)}종, 추천 레일 {len(picks)}종")
    return 0


if __name__ == "__main__":
    sys.exit(main())
