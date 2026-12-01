#!/usr/bin/env python3
"""심야오락실 OG 미리보기 이미지(1200x630)의 주소 줄을 다시 그린다.

`assets/og-image.png` 왼쪽 아래에는 사이트 주소가 **그림으로** 박혀 있다.
(원래는 `jephyrus-svg.github.io/simya-arcade`, 2026-12-01 커스텀 도메인 전환 뒤에는 `allnightarcade.com`.)
이 스크립트는 그 한 줄만 지우고(주변 배경으로 복원) 같은 서체·색·위치에 글자를 다시 그린다.
테두리·로고·부제·게임 화면 등 나머지 픽셀은 건드리지 않는다.

사용:
  python3 tools/make-og-image.py                     # assets/og-image.png 를 새 주소로 덮어쓴다
  python3 tools/make-og-image.py --size 25           # 원본과 같은 글자 크기(기본 32)
  python3 tools/make-og-image.py --text example.com --out /tmp/og.png
  python3 tools/make-og-image.py --plate /tmp/plate.png   # 글자 지운 바탕만 저장(검수용)

필요: pillow, numpy, opencv-python-headless
"""
from __future__ import annotations

import argparse
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

REPO = Path(__file__).resolve().parent.parent
DEFAULT_SRC = REPO / "assets" / "og-image.png"

FONT_CANDIDATES = [
    "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf",  # Helvetica/Arial 계열
    "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    "/System/Library/Fonts/Supplemental/Arial.ttf",
]

# 주소 글자가 사는 영역(1200x630 기준, 원본 실측): x 56..452, y 560..582 → 여유를 둔 상자
ZONE = (48, 466, 552, 590)  # x0, x1, y0, y1
ANCHOR_LEFT = 56            # 글자 왼쪽 끝
ANCHOR_BOTTOM = 582         # 글자 아래끝(descender)
TEXT_COLOR = (210, 205, 221)


def find_font() -> str:
    for p in FONT_CANDIDATES:
        if Path(p).exists():
            return p
    sys.exit("쓸 수 있는 폰트를 찾지 못했습니다. FONT_CANDIDATES 를 확인하세요.")


def erase_address(a: np.ndarray) -> np.ndarray:
    """ZONE 안의 밝은 글자 픽셀을 주변 배경(어두운 사진)으로 복원한다."""
    h, w, _ = a.shape
    x0, x1, y0, y1 = ZONE
    zone = a[y0:y1, x0:x1].astype(int)
    bright = (zone.max(axis=2) > 55) | (zone.min(axis=2) > 40)

    mask = np.zeros((h, w), np.uint8)
    mask[y0:y1, x0:x1] = (bright * 255).astype(np.uint8)
    mask = cv2.dilate(mask, np.ones((9, 9), np.uint8), iterations=1)

    bgr = cv2.cvtColor(a, cv2.COLOR_RGB2BGR)
    inpainted = cv2.cvtColor(cv2.inpaint(bgr, mask, 7, cv2.INPAINT_TELEA), cv2.COLOR_BGR2RGB)
    soft = np.asarray(Image.fromarray(inpainted).filter(ImageFilter.GaussianBlur(6))).astype(np.float32)

    fm = Image.fromarray((mask > 0).astype(np.uint8) * 255).filter(ImageFilter.GaussianBlur(4))
    feather = (np.asarray(fm).astype(np.float32) / 255.0)[..., None]
    out = inpainted.astype(np.float32) * (1 - feather) + soft * feather
    return np.clip(out, 0, 255).astype(np.uint8)


def draw_address(img: Image.Image, text: str, size: int) -> tuple[Image.Image, tuple[int, int, int, int]]:
    font = ImageFont.truetype(find_font(), size)
    probe = Image.new("RGBA", (2000, 200), (0, 0, 0, 0))
    ImageDraw.Draw(probe).text((50, 60), text, font=font, fill=TEXT_COLOR + (255,))
    bb = probe.getbbox()
    if bb is None:
        sys.exit("그릴 글자가 없습니다.")
    ox, oy = ANCHOR_LEFT - bb[0], ANCHOR_BOTTOM - bb[3]
    canvas = Image.new("RGBA", img.size, (0, 0, 0, 0))
    ImageDraw.Draw(canvas).text((ox + 50, oy + 60), text, font=font, fill=TEXT_COLOR + (255,))
    out = img.convert("RGBA")
    out.alpha_composite(canvas)
    return out.convert("RGB"), (ox + bb[0], oy + bb[1], ox + bb[2], oy + bb[3])


def verify(img: Image.Image, drawn: tuple[int, int, int, int]) -> list[str]:
    problems = []
    if img.size != (1200, 630):
        problems.append(f"크기가 1200x630 이 아님: {img.size}")
    a = np.asarray(img.convert("RGB")).astype(int)
    x0, x1, y0, y1 = ZONE
    tail = a[y0:y1, min(drawn[2] + 3, x1):x1]
    if tail.size and (tail.max(axis=2) > 100).sum() > 0:
        problems.append("주소 오른쪽에 지워지지 않은 밝은 글자 픽셀이 남아 있음")
    head = a[drawn[1]:drawn[3], drawn[0]:drawn[2]]
    if head.size == 0 or (head.max(axis=2) > 150).sum() < 200:
        problems.append("새 주소 글자가 그려지지 않은 것으로 보임")
    return problems


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--src", default=str(DEFAULT_SRC))
    p.add_argument("--out", default=None, help="기본: --src 를 그 자리에서 덮어씀")
    p.add_argument("--text", default="allnightarcade.com")
    p.add_argument("--size", type=int, default=32)
    p.add_argument("--plate", default=None, help="글자 지운 바탕 이미지만 저장할 경로")
    args = p.parse_args()

    src = Path(args.src).resolve()
    out = Path(args.out).resolve() if args.out else src
    im = Image.open(src).convert("RGB")
    if im.size != (1200, 630):
        sys.exit(f"원본 크기가 1200x630 이 아닙니다: {im.size}")

    plate = Image.fromarray(erase_address(np.asarray(im).copy()))
    if args.plate:
        Path(args.plate).parent.mkdir(parents=True, exist_ok=True)
        plate.save(args.plate)

    result, drawn = draw_address(plate, args.text, args.size)
    problems = verify(result, drawn)
    out.parent.mkdir(parents=True, exist_ok=True)
    result.save(out)
    print(f"저장: {out} ({result.size[0]}x{result.size[1]})")
    print(f"글자: {args.text!r} @ {args.size}px, 왼쪽 {ANCHOR_LEFT}px / 아래 {ANCHOR_BOTTOM}px, 색 {TEXT_COLOR}")
    if problems:
        print("검증 실패:")
        for x in problems:
            print("  -", x)
        sys.exit(1)
    print("검증 통과: 크기 1200x630, 옛 글자 잔여 없음, 새 주소 표시 확인")


if __name__ == "__main__":
    main()
