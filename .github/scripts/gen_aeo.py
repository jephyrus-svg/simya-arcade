#!/usr/bin/env python3
"""심야오락실의 AI 검색용 파일을 games.json 하나에서 생성한다.

만드는 것
  - llms.txt        : AI 에이전트가 처음 읽는 사이트 요약 + 게임 40종 목록
  - api/games.json  : 안정 경로의 공개 게임 목록(JSON)

왜 생성하나
  games.json 이 유일한 원본이다. 손으로 쓴 사본은 게임이 늘 때 어긋나므로
  이 스크립트로만 만들고, 게임이 추가·수정되면 다시 돌린다.
  (.github/workflows/sync-aeo.yml 이 main 에 games.json 변경이 들어올 때 자동으로 돌린다.)

쓰는 법
  python3 .github/scripts/gen_aeo.py           # 파일을 새로 쓴다
  python3 .github/scripts/gen_aeo.py --check   # 파일이 게임 목록과 어긋나면 종료코드 1
  python3 .github/scripts/gen_aeo.py --check --quiet   # 조용히 확인만 (CI/점검용)

표준 라이브러리만 쓴다.
"""
from __future__ import annotations

import argparse
import hashlib
import json
import sys
from pathlib import Path
from urllib.parse import quote

ROOT = Path(__file__).resolve().parents[2]
GAMES_JSON = ROOT / "games.json"
LLMS_TXT = ROOT / "llms.txt"
API_DIR = ROOT / "api"
API_GAMES = API_DIR / "games.json"

SITE_URL = "https://allnightarcade.com"
SITE_NAME = "심야오락실"
SITE_NAME_EN = "All Night Arcade"
PLAY_URL = SITE_URL + "/play.html?id={id}"

# 실제 사이트가 지원하는 언어 (index.html 의 hreflang 과 같다).
LANGUAGES = [
    ("ko", "한국어", "", "기본 언어"),
    ("en", "English", "?lang=en", ""),
    ("ja", "日本語", "?lang=ja", ""),
    ("zh-Hans", "简体中文", "?lang=zh-Hans", ""),
    ("hi", "हिन्दी", "?lang=hi", ""),
]


def one_line(text: str) -> str:
    """여러 줄 문장을 목록 한 줄로 만든다."""
    return " ".join(str(text).split())


def load_games() -> tuple[dict, list[dict], str]:
    raw = GAMES_JSON.read_bytes()
    data = json.loads(raw.decode("utf-8"))
    games = data["games"]
    digest = hashlib.sha256(raw).hexdigest()[:8]
    return data, games, digest


def public_game(game: dict) -> dict:
    """게임 하나를 공개 API 형태로. 주소는 절대 URL 로 만든다."""
    gid = game["id"]
    entry = game.get("entry", "").lstrip("/")
    out = {
        "id": gid,
        "title": game.get("title", gid),
        "genre": game.get("genre", ""),
        "players": game.get("players", ""),
        "blurb": one_line(game.get("blurb", "")),
        "about": game.get("about", "").strip(),
        "howto": one_line(game.get("howto", "")),
        "controls": one_line(game.get("controls", "")),
        "url": PLAY_URL.format(id=quote(gid, safe="-_.~")),
    }
    if entry:
        out["play_url"] = SITE_URL + "/" + quote(entry, safe="/-_.~")
    if game.get("cover"):
        out["cover"] = SITE_URL + "/" + quote(game["cover"].lstrip("/"), safe="/-_.~")
    out["featured"] = bool(game.get("featured"))
    return out


def build_api(games: list[dict], meta: dict, digest: str) -> dict:
    return {
        "site": f"{SITE_NAME} ({SITE_NAME_EN})",
        "description": one_line(meta.get("tagline", "")),
        "homepage": SITE_URL + "/",
        "summary": SITE_URL + "/llms.txt",
        "source": SITE_URL + "/games.json",
        "data_digest": digest,
        "game_count": len(games),
        "languages": [
            {"code": code, "name": name, "url": SITE_URL + "/" + suffix}
            for code, name, suffix, _ in LANGUAGES
        ],
        "facts": {
            "free": True,
            "signup_required": False,
            "install_required": False,
            "mobile_supported": True,
            "storage": "최고 점수와 진행은 서버가 아니라 플레이 중인 브라우저에 저장됩니다.",
        },
        "games": [public_game(g) for g in games],
    }


def build_llms(games: list[dict], meta: dict, digest: str) -> str:
    by_genre: dict[str, list[dict]] = {}
    for g in games:
        by_genre.setdefault(g.get("genre") or "기타", []).append(g)

    lines: list[str] = []
    lines.append(f"# {SITE_NAME} ({SITE_NAME_EN})")
    lines.append("")
    lines.append(
        "> 설치 없이 브라우저에서 바로 하는 무료 웹 게임 오락실. 90년대 오락실 감성의 네온 게임과 "
        f"추억의 클래식 게임 {len(games)}종을 한곳에 모았습니다. 키보드와 휴대폰 터치를 모두 지원하고, "
        "회원가입·설치·결제가 필요 없습니다."
    )
    lines.append("")
    lines.append(f"- 홈: {SITE_URL}/")
    lines.append(
        f"- 게임 목록(JSON): {SITE_URL}/api/games.json — {len(games)}종의 id·이름·장르·인원·설명·조작·플레이 링크"
    )
    lines.append(f"- 플레이 화면: {SITE_URL}/play.html?id={{게임 id}} — 게임 아래에 소개·조작법·공략 팁")
    lines.append(f"- 사이트 소개: {SITE_URL}/about/")
    lines.append(f"- 플레이 가이드: {SITE_URL}/guide/")
    lines.append(f"- 데이터 기준: games.json {len(games)}종 (digest {digest})")
    lines.append("")
    lines.append("## 언어별 진입점")
    lines.append("")
    lines.append("같은 페이지에서 ?lang= 만 바뀝니다. 게임 목록·조작법은 언어와 무관하게 같습니다.")
    lines.append("")
    for code, name, suffix, note in LANGUAGES:
        tail = f" ({note})" if note else ""
        lines.append(f"- {name} [{code}]: {SITE_URL}/{suffix}{tail}")
    lines.append("")
    lines.append("## 기본 사실")
    lines.append("")
    lines.append("- 요금: 모든 게임 무료. 구매·구독·인앱 결제 없음.")
    lines.append("- 가입: 회원가입과 로그인 없이 바로 플레이.")
    lines.append("- 설치: 없음. HTML5 웹 게임이라 브라우저만 있으면 실행.")
    lines.append("- 기기: 데스크톱·태블릿·휴대폰 브라우저. 게임마다 키보드 조작과 화면 터치 버튼을 함께 제공.")
    lines.append("- 기록: 최고 점수·진행은 서버로 보내지 않고 지금 쓰는 브라우저에만 저장.")
    lines.append(
        "- 구조: 정적 사이트. 게임 하나가 한 폴더이고, 실행 파일은 game/{게임 폴더}/index.html, "
        "사람이 보는 소개·조작법은 play.html?id={게임 id} 에 있습니다."
    )
    lines.append("")
    lines.append(f"## 게임 ({len(games)}종)")
    lines.append("")
    lines.append("장르별로 묶었습니다. 마침표 앞이 인원, 뒤가 한 줄 설명입니다.")
    lines.append("")

    for genre, items in by_genre.items():
        lines.append(f"### {genre} ({len(items)})")
        lines.append("")
        for g in items:
            gid = quote(g["id"], safe="-_.~")
            title = g.get("title", g["id"])
            players = one_line(g.get("players", "")).rstrip(".")
            blurb = one_line(g.get("blurb", "")).rstrip(".")
            note = f"{players}. {blurb}" if players else blurb
            lines.append(f"- [{title}]({PLAY_URL.format(id=gid)}): {note}")
        lines.append("")

    two_player = [g for g in games if "2인" in g.get("players", "")]
    if two_player:
        lines.append("## 둘이서 (같은 화면 2인)")
        lines.append("")
        lines.append("인원 표기가 1~2인인 게임입니다. 한 화면에서 번갈아 두거나 함께 플레이합니다.")
        lines.append("")
        for g in two_player:
            lines.append(
                f"- [{g.get('title', g['id'])}]({PLAY_URL.format(id=quote(g['id'], safe='-_.~'))}): "
                f"{g.get('genre', '')} · {one_line(g.get('players', ''))}"
            )
        lines.append("")
    lines.append("## 이 문서에 대해")
    lines.append("")
    lines.append(
        "이 파일은 games.json 에서 자동 생성됩니다(.github/scripts/gen_aeo.py). "
        f"게임이 늘거나 바뀌면 같은 경로에서 갱신되고, digest 로 최신 여부를 확인할 수 있습니다. "
        f"현재 digest {digest}."
    )
    lines.append("")
    return "\n".join(lines)


def dump_api(api: dict) -> str:
    return json.dumps(api, ensure_ascii=False, indent=2) + "\n"


def main(argv: list[str]) -> int:
    parser = argparse.ArgumentParser(description="llms.txt 와 api/games.json 을 games.json 에서 생성")
    parser.add_argument("--check", action="store_true", help="파일이 최신이 아니면 종료코드 1")
    parser.add_argument("--quiet", action="store_true", help="성공 시 아무것도 출력하지 않는다")
    args = parser.parse_args(argv)

    meta, games, digest = load_games()
    want_llms = build_llms(games, meta, digest)
    want_api = dump_api(build_api(games, meta, digest))

    targets = [(LLMS_TXT, want_llms), (API_GAMES, want_api)]

    if args.check:
        stale = []
        for path, want in targets:
            have = path.read_text(encoding="utf-8") if path.exists() else ""
            if have != want:
                stale.append(path.relative_to(ROOT).as_posix())
        if stale:
            print("out of date: " + ", ".join(stale))
            if not args.quiet:
                print("run: python3 .github/scripts/gen_aeo.py")
            return 1
        if not args.quiet:
            print(f"ok: llms.txt, api/games.json match games.json ({len(games)} games, digest {digest})")
        return 0

    API_DIR.mkdir(parents=True, exist_ok=True)
    changed = []
    for path, want in targets:
        have = path.read_text(encoding="utf-8") if path.exists() else None
        if have != want:
            path.write_text(want, encoding="utf-8")
            changed.append(path.relative_to(ROOT).as_posix())
    if not args.quiet:
        print(f"games: {len(games)}, digest {digest}")
        print("updated: " + (", ".join(changed) if changed else "nothing (already current)"))
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
