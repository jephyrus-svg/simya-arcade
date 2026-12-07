#!/usr/bin/env python3
"""심야오락실 — 게임별 정적 색인 페이지(/play/{id}/)·og 이미지·사이트맵 생성.

왜 필요한가
  · 지금까지 게임 45종은 `play.html?id={id}` 하나로만 열렸고 그 파일의
    canonical 이 전부 `/play.html` 이라, 검색엔진(특히 자바스크립트를 거의
    실행하지 않는 네이버 Yeti)에게는 게임 45종이 한 페이지로 합쳐져 보였다.
  · 그래서 게임마다 고유한 주소(`/play/{id}/`)를 가진 정적 HTML 을 만들고,
    제목·설명·og·JSON-LD·게임 소개 글을 HTML 원문에 직접 넣는다.
  · 페이지 안에서 게임은 기존과 똑같이 iframe 으로 바로 실행된다.
    (play.html 과 같은 CSS·같은 스크립트·같은 조작감)

무엇을 만드나
  1) play/{id}/index.html  — 게임 45종의 정적 색인 페이지
  2) assets/og/{id}.jpg     — 1200×630 공유 카드 이미지(커버 + 게임 이름)
  3) sitemap.xml            — 색인 대상만(메인 + 게임 45 + 안내 3)
  4) game/{게임}/ 파일의 canonical 을 /play/{id}/ 로 맞춤(중복 색인 방지)

게임을 추가·수정했으면 다시 돌린다:

    python3 tools/build-seo-pages.py

필요: Pillow (og 이미지 생성용). 페이지·사이트맵만 다시 만들려면 --no-og.
"""
from __future__ import annotations

import argparse
import html
import json
import re
import subprocess
from datetime import date
from pathlib import Path
from urllib.parse import quote

REPO = Path(__file__).resolve().parent.parent
GAMES_JSON = REPO / "games.json"
BASE = "https://allnightarcade.com/"
SITE = "심야오락실 (All Night Arcade)"
TODAY = date.today().isoformat()

DEFAULT_COVER = "assets/covers/_default.svg"


def esc(s: object) -> str:
    return html.escape(str(s if s is not None else ""), quote=True)


def clip(text: object, limit: int = 150) -> str:
    """한 줄로 접고 limit 자 근처에서 문장/어절 단위로 자른다."""
    t = re.sub(r"\s+", " ", str(text or "")).strip()
    if len(t) <= limit:
        return t
    cut = t[:limit]
    for sep in (". ", "! ", "? ", "。"):
        i = cut.rfind(sep)
        if i >= limit * 0.55:
            return cut[: i + 1].strip()
    i = cut.rfind(" ")
    if i >= limit * 0.6:
        cut = cut[:i]
    return cut.rstrip(" ,·…") + "…"


def load_games() -> list[dict]:
    data = json.loads(GAMES_JSON.read_text(encoding="utf-8"))
    return data["games"]


def play_path(gid: str) -> str:
    return f"play/{gid}/"


def play_url(gid: str) -> str:
    return BASE + play_path(gid)


def game_entry_rel(entry: str) -> str:
    """game/... 경로를 페이지 기준 상대 경로(../../game/...)로."""
    return "../../" + quote(entry, safe="/@:+~")


def genre_players(g: dict) -> str:
    bits = [b for b in (g.get("genre"), g.get("players")) if b]
    return " · ".join(bits)


def meta_description(g: dict) -> str:
    """네이버·구글 검色 결과에서 잘리지 않는 길이(약 120자)로 맞춘다."""
    base = clip(g.get("blurb") or g.get("about"), 108)
    return f"{base} 설치 없이 바로 플레이."


def page_title(g: dict) -> str:
    return f'{g["title"]} — 무료 {g.get("genre", "HTML5")} 게임 · 심야오락실'


def paragraphs(text: object) -> list[str]:
    out = []
    for part in str(text or "").split("\n\n"):
        t = re.sub(r"[ \t]+", " ", part).strip()
        if t:
            out.append(t)
    return out


def play_modes(g: dict) -> list[str] | str:
    players = str(g.get("players") or "")
    if "2인" in players or "2人" in players:
        return ["SinglePlayer", "MultiPlayer"]
    return "SinglePlayer"


def related_games(g: dict, games: list[dict], n: int = 6) -> list[dict]:
    same = [x for x in games if x["id"] != g["id"] and x.get("genre") == g.get("genre")]
    same.sort(key=lambda x: (not x.get("featured"), games.index(x)))
    picked = same[:n]
    if len(picked) < n:
        for x in games:
            if x["id"] == g["id"] or x in picked:
                continue
            if x.get("featured"):
                picked.append(x)
            if len(picked) >= n:
                break
    if len(picked) < n:
        for x in games:
            if x["id"] == g["id"] or x in picked:
                continue
            picked.append(x)
            if len(picked) >= n:
                break
    return picked[:n]


GA_SNIPPET = """  <!-- Google Analytics (GA4) — allnightarcade.com 측정 ID -->
  <script async src="https://www.googletagmanager.com/gtag/js?id=G-22HECYH76B"></script>
  <script>
    window.dataLayer = window.dataLayer || [];
    function gtag(){dataLayer.push(arguments);}
    gtag('js', new Date());
    gtag('config', 'G-22HECYH76B');
  </script>
"""


def json_ld(g: dict, games: list[dict]) -> str:
    video_game = {
        "@context": "https://schema.org",
        "@type": "VideoGame",
        "@id": play_url(g["id"]) + "#videogame",
        "name": g["title"],
        "url": play_url(g["id"]),
        "description": clip(g.get("about") or g.get("blurb"), 400),
        "image": BASE + f'assets/og/{g["id"]}.jpg',
        "screenshot": BASE + g["cover"],
        "genre": g.get("genre"),
        "gamePlatform": ["Web browser"],
        "applicationCategory": "Game",
        "operatingSystem": "Any (웹 브라우저)",
        "playMode": play_modes(g),
        "inLanguage": "ko",
        "isAccessibleForFree": True,
        "offers": {
            "@type": "Offer",
            "price": "0",
            "priceCurrency": "KRW",
            "availability": "https://schema.org/InStock",
        },
        "publisher": {
            "@type": "Organization",
            "name": "심야오락실",
            "alternateName": "All Night Arcade",
            "url": BASE,
            "logo": BASE + "assets/og-image.png",
        },
        "isPartOf": {
            "@type": "WebSite",
            "name": "심야오락실",
            "url": BASE,
        },
    }
    crumbs = {
        "@context": "https://schema.org",
        "@type": "BreadcrumbList",
        "itemListElement": [
            {"@type": "ListItem", "position": 1, "name": "심야오락실", "item": BASE},
            {"@type": "ListItem", "position": 2, "name": "무료 게임", "item": BASE + "#shelf"},
            {"@type": "ListItem", "position": 3, "name": g["title"], "item": play_url(g["id"])},
        ],
    }
    return (
        '  <script type="application/ld+json">\n'
        + json.dumps(video_game, ensure_ascii=False, separators=(",", ":"))
        + "\n  </script>\n"
        + '  <script type="application/ld+json">\n'
        + json.dumps(crumbs, ensure_ascii=False, separators=(",", ":"))
        + "\n  </script>\n"
    )


def about_block(g: dict, games: list[dict]) -> str:
    out: list[str] = []
    out.append('    <article id="arcade-about" class="aa aa-flow">')
    out.append('      <p class="aa-kicker">SIMYA ARCADE · GAME NOTE</p>')
    out.append(f'      <h1>{esc(g["title"])} — 게임 소개</h1>')
    bits = [b for b in (g.get("genre"), g.get("players")) if b]
    bits.append("최고 기록 저장" if g.get("record") else "기록 저장 없음")
    out.append(f'      <p class="aa-meta">{esc(" · ".join(bits))}</p>')
    for para in paragraphs(g.get("about")) or paragraphs(g.get("blurb")):
        out.append(f"      <p>{esc(para)}</p>")

    if g.get("howto") or g.get("controls"):
        out.append("      <h2>조작법</h2>")
        if g.get("howto"):
            out.append(f'      <p>{esc(g["howto"])}</p>')
        if g.get("controls"):
            out.append(f'      <p>키보드 기준: {esc(g["controls"])}</p>')

    tips = g.get("tips") or []
    if tips:
        out.append("      <h2>공략 팁</h2>")
        out.append("      <ul>")
        for tip in tips:
            out.append(f"        <li>{esc(tip)}</li>")
        out.append("      </ul>")

    rel = related_games(g, games)
    if rel:
        out.append("      <h2>이런 게임도 있어요</h2>")
        out.append('      <ul class="aa-games">')
        for x in rel:
            out.append(
                "        <li>"
                f'<a href="../{esc(x["id"])}/">'
                f'<img src="../../{esc(x["cover"])}" alt="{esc(x["title"])} 커버" loading="lazy" width="160" height="90" '
                f"onerror=\"this.onerror=null;this.src='../../{DEFAULT_COVER}'\">"
                f'<b>{esc(x["title"])}</b><small>{esc(genre_players(x))}</small>'
                "</a></li>"
            )
        out.append("      </ul>")

    out.append('      <p class="aa-links">')
    links = [
        ('<a href="#top" id="backTop">게임 화면으로 ↑</a>', None),
        ('<a href="../../index.html">오락실 홈</a>', None),
        ('<a href="../../index.html#shelf">게임 45종 전체</a>', None),
        ('<a href="../../guide/">게임 이용 안내</a>', None),
        ('<a href="../../about/">사이트 소개</a>', None),
        ('<a href="../../terms/">이용약관</a>', None),
        ('<a href="../../privacy/">개인정보처리방침</a>', None),
        ('<a href="../../contact/">문의</a>', None),
    ]
    out.append("        " + '<span class="aa-dot">·</span>'.join(a for a, _ in links))
    out.append("      </p>")
    out.append("    </article>")
    return "\n".join(out)


def build_page(g: dict, games: list[dict]) -> str:
    gid = g["id"]
    title = page_title(g)
    desc = meta_description(g)
    og_img = BASE + f'assets/og/{gid}.jpg'
    entry = game_entry_rel(g["entry"])
    rel = related_games(g, games)
    og_alt = f'{g["title"]} — {g.get("genre", "게임")} 게임 플레이 화면'

    return f"""<!DOCTYPE html>
<html lang="ko">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1, user-scalable=no" />
{GA_SNIPPET}  <meta name="theme-color" content="#07060a" />
  <title>{esc(title)}</title>
  <meta name="description" content="{esc(desc)}" />
  <meta name="robots" content="index,follow,max-image-preview:large" />
  <link rel="canonical" href="{esc(play_url(gid))}" />
  <link rel="icon" href="../../assets/favicon.svg" type="image/svg+xml" />

  <!-- Open Graph / 공유 카드 -->
  <meta property="og:type" content="website" />
  <meta property="og:site_name" content="{esc(SITE)}" />
  <meta property="og:locale" content="ko_KR" />
  <meta property="og:url" content="{esc(play_url(gid))}" />
  <meta property="og:title" content="{esc(title)}" />
  <meta property="og:description" content="{esc(desc)}" />
  <meta property="og:image" content="{esc(og_img)}" />
  <meta property="og:image:secure_url" content="{esc(og_img)}" />
  <meta property="og:image:type" content="image/jpeg" />
  <meta property="og:image:width" content="1200" />
  <meta property="og:image:height" content="630" />
  <meta property="og:image:alt" content="{esc(og_alt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="{esc(title)}" />
  <meta name="twitter:description" content="{esc(desc)}" />
  <meta name="twitter:image" content="{esc(og_img)}" />
  <meta name="twitter:image:alt" content="{esc(og_alt)}" />

{json_ld(g, games)}  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@500;800&family=Press+Start+2P&display=swap" rel="stylesheet" />
  <link rel="stylesheet" href="../../assets/arcade.css" />
  <link rel="stylesheet" href="../../assets/i18n/lang.css" />
  <link rel="stylesheet" href="../../assets/arcade-about.css" />

  <!-- 다국어: 사전(ko·en·ja·zh-Hans·hi·es·pt·id) → 런타임 (?lang= 로 같은 페이지의 문구만 바뀐다) -->
  <script src="../../assets/i18n/site.js"></script>
  <script src="../../assets/i18n/lang.js"></script>
</head>
<body data-game-id="{esc(gid)}" data-doc-lock>
  <header class="playbar" id="top">
    <a href="../../index.html" data-i18n="play.back">← 오락실</a>
    <h1 id="title" data-i18n="play.loading">{esc(g["title"])}</h1>
    <span class="hint" id="hint">{esc(g.get("controls") or "")}</span>
    <span id="langHost" class="langpick-host"></span>
    <a class="playbar-about" href="#arcade-about" data-i18n="play.about">게임 소개 ↓</a>
    <button type="button" id="fs" data-i18n="play.fs">전체화면</button>
    <button type="button" class="fb-open" data-feedback-open="bar"><span class="fb-ico" aria-hidden="true">💬</span><span class="fb-txt">피드백</span></button>
  </header>
  <iframe id="stage" title="{esc(g["title"])} 게임 화면" src="{esc(entry)}?lang=ko" allow="fullscreen; gamepad; autoplay" tabindex="0"></iframe>
  <script src="../../assets/i18n/games.js"></script>

  <main>
{about_block(g, games)}
  </main>

  <footer class="site-foot">
    <div class="site-foot-in">
      <div class="site-foot-links">
        <a href="../../index.html" data-i18n="foot.home">오락실 홈</a>
        <a href="../../guide/" data-i18n="foot.how">게임 이용 안내</a>
        <a href="../../about/" data-i18n="foot.about">소개</a>
        <a href="../../terms/" data-i18n="foot.terms">이용약관</a>
        <a href="../../privacy/" data-i18n="foot.privacy">개인정보처리방침</a>
        <a href="../../contact/" data-i18n="foot.contact">문의</a>
        <a href="#" data-feedback-open>💬 <span class="fb-txt">피드백</span></a>
        <a href="https://github.com/jephyrus-svg/simya-arcade" target="_blank" rel="noopener" data-i18n="foot.github">GitHub</a>
      </div>
      <span class="site-foot-copy">© 2026 심야오락실 · 무료로 즐기는 브라우저 게임</span>
    </div>
  </footer>

  <script src="../../assets/arcade.js"></script>
  <script src="../../assets/play-about.js"></script>
  <script src="../../assets/feedback.js"></script>
  <script src="../../assets/daily.js"></script>
  <script>
    /* 이 페이지는 게임 하나만을 위한 정적 페이지라 id 를 주소가 아니라 인자로 넘긴다. */
    Arcade.bootPlay("{esc(gid)}");

    /* 게임 iframe 이 뜨면 클릭하지 않아도 키보드 입력이 바로 게임으로 들어가도록 자동 포커스. */
    (function () {{
      var stage = document.getElementById("stage");
      if (!stage) return;

      function focusStage() {{
        try {{ stage.focus({{ preventScroll: true }}); }} catch (e) {{ try {{ stage.focus(); }} catch (e2) {{}} }}
        try {{
          if (stage.contentWindow && stage.contentDocument) stage.contentWindow.focus();
        }} catch (e) {{ /* 교차 출처면 iframe 포커스만으로 충분 */ }}
      }}

      stage.addEventListener("load", focusStage);
      window.addEventListener("load", focusStage);
      document.addEventListener("visibilitychange", function () {{
        if (!document.hidden) focusStage();
      }});
      setTimeout(focusStage, 250);
      setTimeout(focusStage, 900);
      setTimeout(focusStage, 1800);

      window.addEventListener("hashchange", function () {{
        if (location.hash === "#arcade-about") return;
        setTimeout(focusStage, 60);
      }});
    }})();
  </script>
</body>
</html>
"""


def build_play_pages(games: list[dict]) -> int:
    written = 0
    for g in games:
        out = REPO / "play" / g["id"] / "index.html"
        out.parent.mkdir(parents=True, exist_ok=True)
        body = build_page(g, games)
        if not out.exists() or out.read_text(encoding="utf-8") != body:
            out.write_text(body, encoding="utf-8")
            written += 1
    return written


# ----------------------------------------------------------------- og 이미지
def _font(size: int):
    from PIL import ImageFont

    for path in (
        "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Bold.otf",
        "/usr/share/fonts/pickle-hwp/NotoSansCJKkr-Regular.otf",
        "/usr/share/fonts/opentype/noto/NotoSansCJK-Bold.ttc",
        "/usr/share/fonts/truetype/nanum/NanumGothicBold.ttf",
    ):
        if Path(path).exists():
            try:
                return ImageFont.truetype(path, size)
            except OSError:
                continue
    return ImageFont.load_default()


def build_og_images(games: list[dict]) -> int:
    from PIL import Image, ImageDraw, ImageFilter, ImageOps

    W, H = 1200, 630
    band_top = 452
    out_dir = REPO / "assets" / "og"
    out_dir.mkdir(parents=True, exist_ok=True)
    made = 0

    for g in games:
        dest = out_dir / f'{g["id"]}.jpg'
        cover = REPO / g["cover"]
        if not cover.exists() or cover.suffix.lower() == ".svg":
            cover = None

        canvas = Image.new("RGB", (W, H), (7, 6, 10))
        if cover:
            try:
                src = Image.open(cover).convert("RGB")
            except Exception:
                src = None
            if src:
                # 배경: 커버를 꽉 채워 흐리게
                bg = ImageOps.fit(src, (W, H), Image.LANCZOS).filter(ImageFilter.GaussianBlur(22))
                bg = Image.blend(bg, Image.new("RGB", (W, H), (7, 6, 10)), 0.45)
                canvas.paste(bg, (0, 0))
                # 앞: 잘리지 않게 비율 유지(contain)해서 위쪽에
                box_w, box_h = 1010, band_top - 60
                fg = ImageOps.contain(src, (box_w, box_h), Image.LANCZOS)
                fx = (W - fg.width) // 2
                fy = 30 + (box_h - fg.height) // 2
                canvas.paste(fg, (fx, fy))

        draw = ImageDraw.Draw(canvas)
        # 아래 글자 띠
        draw.rectangle([0, band_top, W, H], fill=(9, 8, 14))
        draw.rectangle([0, band_top, W, band_top + 3], fill=(61, 240, 255))

        title = g["title"]
        size = 56
        font = _font(size)
        while draw.textlength(title, font=font) > W - 120 and size > 30:
            size -= 2
            font = _font(size)
        draw.text((60, band_top + 34), title, font=font, fill=(239, 234, 246), stroke_width=1, stroke_fill=(239, 234, 246))

        sub_font = _font(25)
        sub = f'{g.get("genre", "")} · {g.get("players", "")} · 심야오락실 allnightarcade.com'
        draw.text((62, band_top + 116), sub, font=sub_font, fill=(164, 155, 180))

        tag_font = _font(19)
        tag = "무료 HTML5 게임 · 설치 없이 바로 플레이"
        draw.text((W - 60, band_top + 126), tag, font=tag_font, fill=(140, 220, 245), anchor="ra")

        canvas.save(dest, "JPEG", quality=86, optimize=True, progressive=True)
        made += 1
    return made


# ----------------------------------------------------------------- 사이트맵
def git_lastmod(path: str) -> str:
    try:
        r = subprocess.run(
            ["git", "-C", str(REPO), "log", "-1", "--format=%cs", "--", path],
            capture_output=True,
            text=True,
            timeout=20,
        )
        d = r.stdout.strip()
        if re.fullmatch(r"\d{4}-\d{2}-\d{2}", d or ""):
            return d
    except Exception:
        pass
    return TODAY


# ------------------------------------------------ 메인 페이지 구조화 데이터
ITEMLIST_RE = re.compile(
    r'\{"@context":"https://schema.org","@type":"ItemList".*?\}\s*</script>', re.S
)


def patch_index_itemlist(games: list[dict]) -> bool:
    """index.html 의 게임 목록 JSON-LD(ItemList)를 games.json 기준으로 다시 쓴다."""
    path = REPO / "index.html"
    src = path.read_text(encoding="utf-8")
    payload = {
        "@context": "https://schema.org",
        "@type": "ItemList",
        "@id": "https://allnightarcade.com/#games",
        "name": f"심야오락실 무료 게임 {len(games)}종",
        "numberOfItems": len(games),
        "itemListOrder": "https://schema.org/ItemListOrderAscending",
        "itemListElement": [
            {
                "@type": "ListItem",
                "position": i + 1,
                "name": g["title"],
                "url": play_url(g["id"]),
            }
            for i, g in enumerate(games)
        ],
    }
    new = json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + "\n  </script>"
    out, n = ITEMLIST_RE.subn(lambda _m: new, src, count=1)
    if n and out != src:
        path.write_text(out, encoding="utf-8")
        return True
    return False


def write_sitemap(games: list[dict]) -> None:
    rows: list[tuple[str, str, str]] = [
        (BASE, TODAY, "1.0"),
    ]
    for g in games:
        rows.append((play_url(g["id"]), TODAY, "0.8"))
    for path, prio in (("about/", "0.6"), ("guide/", "0.6"), ("contact/", "0.4")):
        rows.append((BASE + path, git_lastmod(path + "index.html"), prio))

    lines = [
        '<?xml version="1.0" encoding="UTF-8"?>',
        '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    ]
    for loc, lastmod, prio in rows:
        lines.append("  <url>")
        lines.append(f"    <loc>{esc(loc)}</loc>")
        lines.append(f"    <lastmod>{lastmod}</lastmod>")
        lines.append(f"    <priority>{prio}</priority>")
        lines.append("  </url>")
    lines.append("</urlset>")
    lines.append("")
    (REPO / "sitemap.xml").write_text("\n".join(lines), encoding="utf-8")


# ----------------------------------------------------- 게임 파일 canonical 정리
CANON_RE = re.compile(
    r'\r?\n?[ \t]*<link\b[^>]*\brel\s*=\s*["\']?canonical["\']?[^>]*>[ \t]*', re.I
)


def patch_game_head(g: dict) -> str:
    path = REPO / g["entry"]
    if not path.exists():
        return "missing"
    with open(path, encoding="utf-8-sig", newline="") as fh:
        src = fh.read()
    head_open = re.search(r"<head[^>]*>", src, re.I)
    head_close = src.lower().find("</head>")
    if not head_open or head_close < 0:
        return "nohead"
    head = src[head_open.end(): head_close]

    new_head = CANON_RE.sub("", head)

    add = f'\n<link rel="canonical" href="{play_url(g["id"])}" />'
    if not re.search(r'<meta[^>]+name\s*=\s*["\']description', new_head, re.I):
        add += f'\n<meta name="description" content="{esc(meta_description(g))}" />'
    if not re.search(r'<meta[^>]+name\s*=\s*["\']robots', new_head, re.I):
        add += '\n<meta name="robots" content="index,follow" />'

    cm = re.search(r'<meta[^>]+charset[^>]*>', new_head, re.I)
    at = cm.end() if cm else 0
    new_head = new_head[:at] + add + new_head[at:]

    out = src[: head_open.end()] + new_head + src[head_close:]
    if out == src:
        return "same"
    with open(path, "w", encoding="utf-8-sig" if src.startswith("\ufeff") else "utf-8", newline="") as fh:
        fh.write(out)
    return "patched"


def main() -> int:
    ap = argparse.ArgumentParser()
    ap.add_argument("--no-og", action="store_true", help="og 이미지는 건너뛴다")
    ap.add_argument("--no-game-head", action="store_true", help="game/*/ canonical 패치는 건너뛴다")
    args = ap.parse_args()

    games = load_games()
    print(f"games.json: {len(games)}종")

    pages = build_play_pages(games)
    print(f"play/{{id}}/index.html: {len(games)}개 확인, {pages}개 갱신")

    if not args.no_og:
        print(f"assets/og/*.jpg: {build_og_images(games)}개 생성")

    write_sitemap(games)
    print("sitemap.xml 갱신")

    print("index.html ItemList:", "갱신" if patch_index_itemlist(games) else "변동 없음")

    if not args.no_game_head:
        res: dict[str, int] = {}
        for g in games:
            r = patch_game_head(g)
            res[r] = res.get(r, 0) + 1
        print("game 파일 canonical:", ", ".join(f"{k}={v}" for k, v in sorted(res.items())))

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
