#!/usr/bin/env python3
"""
Shinobi Savaş Masası — Museum-Grade Ukiyo-e / Sumi-e Woodblock SVG Art Generator
Generates 36 self-contained traditional Japanese Sumi-e & Ukiyo-e woodblock SVG
artworks (viewBox 0 0 360 480) over Pillow-processed gouache parchment backdrops
from our 14 hand-painted JPEG assets.

Art Direction (Anti-Slop):
- ZERO cartoon faces, ZERO oval heads, ZERO dot eyes, ZERO rectangular torsos,
  ZERO smiley masks.
- Every piece is an authentic asymmetrical Japanese woodblock print featuring
  flowing calligraphic sumi-e ink washes, dramatic weaponry, spirit creatures,
  traditional carved Noh/Hannya/Kitsune masks, origami storms, Hokusai waves,
  elemental dragons, and backlit ink-cloak drapery over real gouache textures.
- Zero <text> elements; every SVG validated XML and strictly under 120 KB.
"""

from __future__ import annotations

import base64
import io
import math
import random
import xml.etree.ElementTree as ET
from pathlib import Path
from typing import Callable, Dict, List, Tuple

from PIL import Image, ImageDraw, ImageEnhance, ImageFilter, ImageOps

ROOT = Path(r"C:\Users\Administrator\.gemini\antigravity\scratch\shinobi-war-table")
ART_DIR = ROOT / "assets" / "art"
W, H = 360, 480


# ============================================================================
# 1. PILLOW GOUACHE BACKDROP ENGINE
# ============================================================================

_IMAGE_CACHE: Dict[str, Image.Image] = {}


def load_source_jpg(filename: str) -> Image.Image:
    if filename not in _IMAGE_CACHE:
        img = Image.open(ART_DIR / filename).convert("RGB")
        _IMAGE_CACHE[filename] = img
    return _IMAGE_CACHE[filename].copy()


def build_gouache_backdrop(
    src_name: str,
    crop_box: Tuple[float, float, float, float],
    tint_rgb: Tuple[int, int, int],
    tint_strength: float = 0.28,
    blur_radius: float = 1.4,
    contrast: float = 0.96,
    brightness: float = 0.94,
    saturation: float = 0.90,
    halo_center: Tuple[float, float] = (0.5, 0.36),
    halo_rgb: Tuple[int, int, int] = (248, 228, 185),
    halo_alpha: float = 0.38,
    vignette_strength: float = 0.56,
    flip_h: bool = False,
    seed: int = 1,
    quality: int = 80,
) -> str:
    img = load_source_jpg(src_name)
    if flip_h:
        img = ImageOps.mirror(img)

    sw, sh = img.size
    x0, y0, x1, y1 = crop_box
    crop = img.crop((int(sw * x0), int(sh * y0), int(sw * x1), int(sh * y1)))
    crop = crop.resize((W, H), Image.Resampling.LANCZOS)

    if blur_radius > 0:
        crop = crop.filter(ImageFilter.GaussianBlur(radius=blur_radius))

    crop = ImageEnhance.Color(crop).enhance(saturation)
    crop = ImageEnhance.Contrast(crop).enhance(contrast)
    crop = ImageEnhance.Brightness(crop).enhance(brightness)

    tint_layer = Image.new("RGB", (W, H), tint_rgb)
    crop = Image.blend(crop, tint_layer, tint_strength)

    rgba = crop.convert("RGBA")
    overlay = Image.new("RGBA", (W, H), (0, 0, 0, 0))
    odraw = ImageDraw.Draw(overlay)
    hx, hy = int(W * halo_center[0]), int(H * halo_center[1])
    for i in range(14, 0, -1):
        rad = int(215 * (i / 14.0))
        a = int(255 * halo_alpha * ((1.0 - (i / 15.0)) ** 1.6) * 0.35)
        odraw.ellipse(
            [hx - rad, hy - rad, hx + rad, hy + rad],
            fill=(halo_rgb[0], halo_rgb[1], halo_rgb[2], a),
        )

    for i in range(12):
        inset = int(i * 10)
        a = int(255 * vignette_strength * ((1.0 - i / 12.0) ** 2.0) * 0.38)
        odraw.rectangle(
            [inset, inset, W - 1 - inset, H - 1 - inset],
            outline=(20, 12, 8, a),
            width=12,
        )

    rgba = Image.alpha_composite(rgba, overlay)

    # Organic washi paper fibers
    rng = random.Random(seed * 131 + 17)
    fdraw = ImageDraw.Draw(rgba)
    for _ in range(120):
        fx = rng.randint(6, W - 7)
        fy = rng.randint(6, H - 7)
        fl = rng.randint(5, 18)
        ang = rng.uniform(0, math.pi)
        fx2 = int(fx + math.cos(ang) * fl)
        fy2 = int(fy + math.sin(ang) * fl)
        col = (246, 234, 210, rng.randint(14, 34)) if rng.random() > 0.44 else (40, 26, 16, rng.randint(14, 30))
        fdraw.line([(fx, fy), (fx2, fy2)], fill=col, width=1)

    buf = io.BytesIO()
    rgba.convert("RGB").save(buf, format="JPEG", quality=quality, optimize=True, progressive=True)
    b64 = base64.b64encode(buf.getvalue()).decode("ascii")
    return f"data:image/jpeg;base64,{b64}"


# ============================================================================
# 2. CALLIGRAPHIC SUMI-E / UKIYO-E VECTOR PRIMITIVES
# ============================================================================

def fmt(n: float) -> str:
    return f"{n:.1f}"


def svg_enso(cx: float, cy: float, r: float, color: str = "#1a130e", width: float = 10.0, opacity: float = 0.55, rot: float = -35.0) -> str:
    """Traditional Zen calligraphic Enso ink-brush ring."""
    return f"""
    <g transform="translate({fmt(cx)},{fmt(cy)}) rotate({fmt(rot)})" opacity="{fmt(opacity)}">
      <path d="M {fmt(-r)} 0 C {fmt(-r)} {fmt(-r*0.64)}, {fmt(-r*0.58)} {fmt(-r)}, 0 {fmt(-r)}
               C {fmt(r*0.62)} {fmt(-r)}, {fmt(r)} {fmt(-r*0.56)}, {fmt(r)} 0
               C {fmt(r)} {fmt(r*0.58)}, {fmt(r*0.55)} {fmt(r*0.98)}, {fmt(-r*0.18)} {fmt(r*0.96)}
               C {fmt(-r*0.62)} {fmt(r*0.94)}, {fmt(-r*0.88)} {fmt(r*0.62)}, {fmt(-r*0.92)} {fmt(r*0.26)}"
            fill="none" stroke="{color}" stroke-width="{fmt(width)}" stroke-linecap="round" filter="url(#sumi-edge)"/>
    </g>"""


def svg_moon(cx: float, cy: float, r: float, fill: str = "#f4e7cb", stroke: str = "#8a6830", glow: str = "#e8c488") -> str:
    return f"""
    <g>
      <circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r * 1.44)}" fill="{glow}" opacity="0.25" filter="url(#wash-blur)"/>
      <circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r)}" fill="{fill}" stroke="{stroke}" stroke-width="1.6" opacity="0.93"/>
      <path d="M {fmt(cx - r*0.55)} {fmt(cy - r*0.24)} Q {fmt(cx - r*0.16)} {fmt(cy - r*0.52)} {fmt(cx + r*0.24)} {fmt(cy - r*0.18)}
               Q {fmt(cx - r*0.1)} {fmt(cy - r*0.02)} {fmt(cx - r*0.55)} {fmt(cy - r*0.24)} Z"
            fill="#6e563c" opacity="0.16"/>
      <path d="M {fmt(cx + r*0.08)} {fmt(cy + r*0.16)} Q {fmt(cx + r*0.5)} {fmt(cy + r*0.04)} {fmt(cx + r*0.44)} {fmt(cy + r*0.48)}
               Q {fmt(cx + r*0.12)} {fmt(cy + r*0.44)} {fmt(cx + r*0.08)} {fmt(cy + r*0.16)} Z"
            fill="#6e563c" opacity="0.14"/>
    </g>"""


def svg_ukiyoe_cloud(x: float, y: float, scale: float = 1.0, fill: str = "#eadbc0", stroke: str = "#2a1d14", opacity: float = 0.78) -> str:
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) scale({fmt(scale)})" opacity="{fmt(opacity)}">
      <path d="M -68 12 C -68 -4, -48 -12, -34 -8 C -26 -24, 2 -28, 16 -14 C 32 -22, 56 -12, 58 6
               C 72 8, 72 22, 52 22 L -56 22 C -72 22, -74 14, -68 12 Z"
            fill="{fill}" stroke="{stroke}" stroke-width="2.1" stroke-linejoin="round"/>
      <path d="M -42 12 C -26 6, -4 8, 14 14 C 28 10, 44 10, 52 14"
            fill="none" stroke="{stroke}" stroke-width="1.4" opacity="0.45" stroke-linecap="round"/>
    </g>"""


def svg_akatsuki_cloud(x: float, y: float, scale: float = 0.65, rot: float = 0.0, opacity: float = 0.94) -> str:
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})" opacity="{fmt(opacity)}">
      <path d="M -46 8 C -52 -6, -34 -18, -20 -10 C -14 -28, 12 -30, 22 -14 C 38 -20, 56 -8, 50 8
               C 58 18, 42 26, 26 20 C 16 28, -4 28, -14 20 C -28 28, -50 22, -46 8 Z"
            fill="#a41c1a" stroke="#f2e4ca" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M -18 4 C -10 -8, 6 -8, 12 2 C 16 10, 6 16, 0 10 C -4 6, 0 2, 4 4"
            fill="none" stroke="#f2e4ca" stroke-width="2.0" stroke-linecap="round" opacity="0.9"/>
      <path d="M -32 10 C -26 4, -18 8, -22 14"
            fill="none" stroke="#f2e4ca" stroke-width="1.8" stroke-linecap="round" opacity="0.82"/>
    </g>"""


def svg_ink_splatter(seed: int, cx: float, cy: float, spread_x: float, spread_y: float, count: int = 30, color: str = "#16100b", accent: str = "#a62a20") -> str:
    rng = random.Random(seed)
    parts = []
    for i in range(count):
        ang = rng.uniform(0, math.tau)
        dist = rng.random() ** 0.72
        px = cx + math.cos(ang) * spread_x * dist
        py = cy + math.sin(ang) * spread_y * dist
        r = rng.uniform(0.9, 4.4) * (1.15 - dist * 0.6)
        col = accent if (i % 5 == 0) else color
        op = rng.uniform(0.30, 0.84)
        if rng.random() > 0.35:
            parts.append(f'<circle cx="{fmt(px)}" cy="{fmt(py)}" r="{fmt(r)}" fill="{col}" opacity="{fmt(op)}"/>')
        else:
            rx = r * rng.uniform(1.5, 3.2)
            ry = r * rng.uniform(0.38, 0.78)
            rot = rng.uniform(0, 180)
            parts.append(
                f'<ellipse cx="{fmt(px)}" cy="{fmt(py)}" rx="{fmt(rx)}" ry="{fmt(ry)}" '
                f'transform="rotate({fmt(rot)} {fmt(px)} {fmt(py)})" fill="{col}" opacity="{fmt(op)}"/>'
            )
    return "<g>" + "".join(parts) + "</g>"


def svg_pine_bough(x: float, y: float, flip: bool = False, scale: float = 1.0) -> str:
    sx = -scale if flip else scale
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) scale({fmt(sx)},{fmt(scale)})">
      <path d="M -14 14 C 24 4, 62 -12, 108 6 C 122 10, 136 2, 150 -6"
            fill="none" stroke="#18120c" stroke-width="6.2" stroke-linecap="round"/>
      <path d="M 38 -2 C 52 -18, 66 -26, 88 -22"
            fill="none" stroke="#18120c" stroke-width="4.0" stroke-linecap="round"/>
      <g fill="#1f3626" stroke="#101a12" stroke-width="1.4">
        <path d="M 16 -4 C 24 -24, 46 -28, 60 -12 C 44 -4, 30 -2, 16 -4 Z"/>
        <path d="M 60 -20 C 74 -38, 98 -38, 112 -18 C 94 -12, 76 -12, 60 -20 Z"/>
        <path d="M 92 2 C 106 -16, 132 -18, 150 0 C 128 10, 108 10, 92 2 Z"/>
        <path d="M 122 -6 C 134 -24, 156 -24, 168 -6 C 150 2, 134 2, 122 -6 Z"/>
      </g>
    </g>"""


def svg_crow(x: float, y: float, scale: float = 1.0, rot: float = 0.0, fill: str = "#130d0a", opacity: float = 0.94) -> str:
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})" opacity="{fmt(opacity)}">
      <path d="M 0 0 C -12 -18, -32 -28, -50 -22 C -38 -14, -46 -6, -34 -4 C -42 2, -26 6, -12 4
               L -20 14 L -6 10 L 4 16 L 8 6 C 20 8, 36 0, 48 -14 C 36 -14, 24 -20, 10 -6
               C 14 -14, 20 -18, 28 -18 C 18 -24, 8 -20, 2 -8 L 10 -10 L 4 -2 Z"
            fill="{fill}"/>
      <circle cx="8" cy="-7" r="1.4" fill="#d43226"/>
    </g>"""


def svg_origami_crane(x: float, y: float, scale: float = 1.0, rot: float = 0.0, fill: str = "#f6f0e3", shade: str = "#dfd3be") -> str:
    """Crisp traditional folded Japanese origami tsuru (crane)."""
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})">
      <polygon points="0,4 -42,-26 -14,-8 0,4" fill="{shade}" stroke="#2a2224" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="0,4 44,-22 14,-4 0,4" fill="{fill}" stroke="#2a2224" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="-14,-8 0,-18 14,-4 0,10" fill="{fill}" stroke="#2a2224" stroke-width="1.5" stroke-linejoin="round"/>
      <polygon points="10,-2 28,16 36,12 18,4" fill="{shade}" stroke="#2a2224" stroke-width="1.4" stroke-linejoin="round"/>
      <polygon points="-10,-2 -26,18 -14,6" fill="{fill}" stroke="#2a2224" stroke-width="1.4" stroke-linejoin="round"/>
    </g>"""


def svg_hannya_mask(x: float, y: float, scale: float = 1.0, rot: float = 0.0, pigment: str = "#b83224", accent: str = "#e8b848") -> str:
    """Traditional carved Japanese Hannya/Oni woodblock demon mask — fierce, angular, ZERO smiley look."""
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})">
      <!-- Twin Curved Carved Horns -->
      <path d="M -22 -28 C -30 -48, -22 -64, -12 -68 C -16 -54, -12 -40, -10 -30 Z" fill="{accent}" stroke="#160c0a" stroke-width="2.2"/>
      <path d="M 22 -28 C 30 -48, 22 -64, 12 -68 C 16 -54, 12 -40, 10 -30 Z" fill="{accent}" stroke="#160c0a" stroke-width="2.2"/>
      <!-- Angular Carved Wooden Cheek & Chin Planes -->
      <path d="M -32 -16 C -34 -34, 34 -34, 32 -16 L 36 4 L 22 28 L 10 38 L -10 38 L -22 28 L -36 4 Z"
            fill="#efe3cc" stroke="#160c0a" stroke-width="2.6" stroke-linejoin="round"/>
      <!-- Lacquered Mineral Pigment War-Paint -->
      <path d="M -28 -22 Q 0 -32 28 -22 L 24 0 L 14 -10 L 0 -2 L -14 -10 L -24 0 Z" fill="{pigment}" opacity="0.9"/>
      <path d="M -30 4 L -16 14 L -20 26 M 30 4 L 16 14 L 20 26" fill="none" stroke="{pigment}" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Deep Hollow Shadowed Slanted Demon Eyes -->
      <polygon points="-24,-6 -6,-1 -12,7 -26,2" fill="#120908"/>
      <polygon points="24,-6 6,-1 12,7 26,2" fill="#120908"/>
      <circle cx="-15" cy="1" r="2.2" fill="{accent}"/>
      <circle cx="15" cy="1" r="2.2" fill="{accent}"/>
      <!-- Fierce Snarling Hannya Fang Mouth -->
      <path d="M -20 18 Q 0 12 20 18 L 16 29 Q 0 23 -16 29 Z" fill="#140908" stroke="{pigment}" stroke-width="1.6"/>
      <polygon points="-13,18 -9,26 -6,18" fill="#f5ede0"/>
      <polygon points="13,18 9,26 6,18" fill="#f5ede0"/>
    </g>"""


def svg_kitsune_mask(x: float, y: float, scale: float = 1.0, rot: float = 0.0, stripe: str = "#a8241c") -> str:
    """Sleek traditional porcelain Japanese Kitsune / ANBU mask with sharp fox ears & calligraphic markings."""
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})">
      <path d="M -36 -18 L -28 -62 L -6 -30 L 6 -30 L 28 -62 L 36 -18
               C 40 16, 22 44, 0 54 C -22 44, -40 16, -36 -18 Z"
            fill="#f4ecdc" stroke="#18120e" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M -24 -48 L -14 -30 L -26 -24 Z M 24 -48 L 14 -30 L 26 -24 Z" fill="{stripe}" opacity="0.88"/>
      <!-- Right Chiaroscuro Mask Shadow -->
      <path d="M 4 -30 L 28 -62 L 36 -18 C 40 16, 22 44, 0 54 C 12 34, 16 4, 4 -30 Z" fill="#6b5642" opacity="0.14"/>
      <!-- Razor-Sharp Calligraphic Eye Slits -->
      <path d="M -28 -2 Q -16 -10 -5 -1 Q -16 5 -28 -2 Z" fill="#16100e"/>
      <path d="M 28 -2 Q 16 -10 5 -1 Q 16 5 28 -2 Z" fill="#16100e"/>
      <!-- Crimson Temple & Cheek Brushstrokes -->
      <path d="M -26 -14 L -8 -22 L 0 -10 L 8 -22 L 26 -14" fill="none" stroke="{stripe}" stroke-width="3.0" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M -28 16 Q -14 22 -6 20 M 28 16 Q 14 22 6 20" fill="none" stroke="{stripe}" stroke-width="2.6" stroke-linecap="round"/>
      <path d="M -5 34 L 0 39 L 5 34" fill="none" stroke="#18120e" stroke-width="2.2" stroke-linecap="round"/>
    </g>"""


def svg_kunai(x: float, y: float, scale: float = 1.0, rot: float = 0.0, three_prong: bool = False, blade_fill: str = "#dfd8cb", wrap_fill: str = "#efe3cb") -> str:
    if three_prong:
        blade = f"""
        <path d="M 0 -74 L 14 -34 L 34 -32 L 15 -8 L 6 10 L -6 10 L -15 -8 L -34 -32 L -14 -34 Z"
              fill="{blade_fill}" stroke="#1a130e" stroke-width="2.4" stroke-linejoin="round"/>
        <path d="M 0 -72 L 14 -34 L 34 -32 L 15 -8 L 6 10 L 0 10 Z" fill="#9c9387" opacity="0.45"/>
        <path d="M 0 -72 L 0 8 M -29 -30 L 0 -12 L 29 -30" fill="none" stroke="#3c342e" stroke-width="1.6"/>
        """
    else:
        blade = f"""
        <path d="M 0 -58 L 15 -14 L 5 8 L -5 8 L -15 -14 Z"
              fill="{blade_fill}" stroke="#1a130e" stroke-width="2.2" stroke-linejoin="round"/>
        <path d="M 0 -56 L 15 -14 L 5 8 L 0 8 Z" fill="#9c9387" opacity="0.42"/>
        <path d="M 0 -56 L 0 7" stroke="#4a423a" stroke-width="1.5"/>
        """
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})">
      {blade}
      <rect x="-4.5" y="8" width="9" height="34" rx="1.6" fill="{wrap_fill}" stroke="#1a130e" stroke-width="2.0"/>
      <path d="M -4.5 14 L 4.5 18 M -4.5 22 L 4.5 26 M -4.5 30 L 4.5 34" stroke="#8f241a" stroke-width="2.0"/>
      <circle cx="0" cy="52" r="10" fill="none" stroke="#1a130e" stroke-width="3.6"/>
      <circle cx="0" cy="52" r="10" fill="none" stroke="{blade_fill}" stroke-width="1.4"/>
    </g>"""


def svg_shuriken(x: float, y: float, scale: float = 1.0, rot: float = 0.0) -> str:
    return f"""
    <g transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})">
      <path d="M 0 -28 L 7 -7 L 28 0 L 7 7 L 0 28 L -7 7 L -28 0 L -7 -7 Z"
            fill="#d4cdc0" stroke="#1a130e" stroke-width="2" stroke-linejoin="round"/>
      <circle cx="0" cy="0" r="5" fill="#2c2119" stroke="#1a130e" stroke-width="1.4"/>
    </g>"""


def svg_lightning_bolt(pts: List[Tuple[float, float]], color: str = "#f7e6a8", glow: str = "#d89c32", width: float = 3.6) -> str:
    d = "M " + " L ".join(f"{fmt(x)} {fmt(y)}" for x, y in pts)
    return f"""
    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <path d="{d}" stroke="{glow}" stroke-width="{fmt(width * 3.1)}" opacity="0.36" filter="url(#wash-blur)"/>
      <path d="{d}" stroke="#1c140e" stroke-width="{fmt(width * 1.45)}" opacity="0.65"/>
      <path d="{d}" stroke="{color}" stroke-width="{fmt(width)}"/>
    </g>"""


def svg_hokusai_wave(y_base: float, amp: float = 52.0, color_dark: str = "#1a3548", color_mid: str = "#2f5d78", foam: str = "#efe4cc") -> str:
    return f"""
    <g>
      <path d="M -10 {fmt(H + 10)} L -10 {fmt(y_base)}
               C 44 {fmt(y_base - amp*1.12)}, 96 {fmt(y_base - amp*1.48)}, 154 {fmt(y_base - amp*0.65)}
               C 198 {fmt(y_base - amp*0.05)}, 236 {fmt(y_base - amp*1.22)}, 298 {fmt(y_base - amp*0.92)}
               C 332 {fmt(y_base - amp*0.72)}, 354 {fmt(y_base - amp*0.32)}, 370 {fmt(y_base)}
               L 370 {fmt(H + 10)} Z"
            fill="{color_dark}" stroke="#121c24" stroke-width="2.4"/>
      <path d="M -10 {fmt(y_base + 18)}
               C 54 {fmt(y_base - amp*0.6)}, 114 {fmt(y_base - amp*0.8)}, 176 {fmt(y_base - amp*0.1)}
               C 232 {fmt(y_base + amp*0.35)}, 286 {fmt(y_base - amp*0.5)}, 370 {fmt(y_base + 12)}"
            fill="none" stroke="{color_mid}" stroke-width="8" opacity="0.68"/>
      <path d="M 38 {fmt(y_base - amp*0.8)} C 68 {fmt(y_base - amp*1.32)}, 118 {fmt(y_base - amp*1.38)}, 148 {fmt(y_base - amp*0.72)}
               C 130 {fmt(y_base - amp*0.86)}, 110 {fmt(y_base - amp*0.95)}, 90 {fmt(y_base - amp*0.86)}
               C 76 {fmt(y_base - amp*1.04)}, 56 {fmt(y_base - amp*0.96)}, 38 {fmt(y_base - amp*0.8)} Z"
            fill="{foam}" stroke="#1a242c" stroke-width="1.5"/>
      <path d="M 224 {fmt(y_base - amp*0.68)} C 254 {fmt(y_base - amp*1.16)}, 294 {fmt(y_base - amp*1.12)}, 326 {fmt(y_base - amp*0.74)}
               C 304 {fmt(y_base - amp*0.84)}, 284 {fmt(y_base - amp*0.92)}, 264 {fmt(y_base - amp*0.78)} Z"
            fill="{foam}" stroke="#1a242c" stroke-width="1.4"/>
    </g>"""


def svg_sharingan_ring(cx: float, cy: float, r: float, mangekyo: bool = False, tomoe: int = 3, opacity: float = 0.88) -> str:
    parts = [
        f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*1.22)}" fill="#c82e24" opacity="{fmt(opacity*0.24)}" filter="url(#wash-blur)"/>',
        f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r)}" fill="#9e1916" stroke="#180a08" stroke-width="{fmt(max(2.2, r*0.055))}" opacity="{fmt(opacity)}"/>',
        f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.88)}" fill="none" stroke="#d43d2c" stroke-width="{fmt(max(1.3, r*0.03))}" opacity="{fmt(opacity*0.85)}"/>',
    ]
    if mangekyo:
        for k in range(3):
            ang = k * 120 - 30
            parts.append(f"""
            <g transform="translate({fmt(cx)},{fmt(cy)}) rotate({ang})" opacity="{fmt(opacity)}">
              <path d="M 0 0 C {fmt(r*0.28)} {fmt(-r*0.18)}, {fmt(r*0.64)} {fmt(-r*0.42)}, {fmt(r*0.46)} {fmt(-r*0.86)}
                       C {fmt(r*0.24)} {fmt(-r*0.58)}, {fmt(-r*0.04)} {fmt(-r*0.45)}, 0 0 Z"
                    fill="#140908"/>
            </g>""")
        parts.append(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.16)}" fill="#cc2820" stroke="#140908" stroke-width="2" opacity="{fmt(opacity)}"/>')
    else:
        parts.append(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.56)}" fill="none" stroke="#160908" stroke-width="{fmt(max(1.5, r*0.035))}" opacity="{fmt(opacity)}"/>')
        parts.append(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.18)}" fill="#160908" opacity="{fmt(opacity)}"/>')
        for k in range(tomoe):
            ang = math.radians(k * (360 / tomoe) - 90)
            tx = cx + math.cos(ang) * r * 0.56
            ty = cy + math.sin(ang) * r * 0.56
            deg = math.degrees(ang) + 90
            parts.append(f"""
            <g transform="translate({fmt(tx)},{fmt(ty)}) rotate({fmt(deg)})" opacity="{fmt(opacity)}">
              <circle cx="0" cy="0" r="{fmt(r*0.11)}" fill="#160908"/>
              <path d="M 0 {fmt(-r*0.11)} C {fmt(r*0.16)} {fmt(-r*0.06)}, {fmt(r*0.14)} {fmt(r*0.16)}, {fmt(r*0.02)} {fmt(r*0.2)}
                       C {fmt(r*0.06)} {fmt(r*0.09)}, {fmt(r*0.05)} 0, 0 {fmt(r*0.08)} Z" fill="#160908"/>
            </g>""")
    return "<g>" + "".join(parts) + "</g>"


def svg_rinnegan_rings(cx: float, cy: float, r: float, color: str = "#b7a5c2", opacity: float = 0.62) -> str:
    parts = [f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r)}" fill="{color}" opacity="{fmt(opacity * 0.36)}"/>']
    for frac in [1.0, 0.82, 0.64, 0.46, 0.28]:
        parts.append(
            f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r * frac)}" fill="none" '
            f'stroke="#1b1422" stroke-width="{fmt(max(1.6, r*0.024))}" opacity="{fmt(opacity)}"/>'
        )
    parts.append(f'<circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.09)}" fill="#1b1422" opacity="{fmt(opacity)}"/>')
    return "<g>" + "".join(parts) + "</g>"


def svg_rasengan(cx: float, cy: float, r: float, core: str = "#f7fcff", mid: str = "#6cb6df", outer: str = "#26648e") -> str:
    return f"""
    <g>
      <circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*1.65)}" fill="{mid}" opacity="0.34" filter="url(#wash-blur)"/>
      <circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r)}" fill="{outer}" stroke="#193d58" stroke-width="1.8" opacity="0.86"/>
      <circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.72)}" fill="{mid}" opacity="0.78"/>
      <circle cx="{fmt(cx)}" cy="{fmt(cy)}" r="{fmt(r*0.36)}" fill="{core}" opacity="0.96"/>
      <path d="M {fmt(cx-r*0.98)} {fmt(cy-r*0.1)} C {fmt(cx-r*0.56)} {fmt(cy-r*0.98)}, {fmt(cx+r*0.76)} {fmt(cy-r*0.84)}, {fmt(cx+r*0.98)} {fmt(cy+r*0.05)}
               C {fmt(cx+r*0.62)} {fmt(cy+r*0.94)}, {fmt(cx-r*0.66)} {fmt(cy+r*0.86)}, {fmt(cx-r*0.62)} {fmt(cy-r*0.1)}"
            fill="none" stroke="{core}" stroke-width="2.6" stroke-linecap="round" opacity="0.92"/>
      <path d="M {fmt(cx-r*0.18)} {fmt(cy-r*0.84)} C {fmt(cx+r*0.66)} {fmt(cy-r*0.56)}, {fmt(cx+r*0.66)} {fmt(cy+r*0.56)}, {fmt(cx-r*0.12)} {fmt(cy+r*0.78)}"
            fill="none" stroke="#dbf2fd" stroke-width="1.9" stroke-linecap="round" opacity="0.86"/>
    </g>"""


def svg_petal(x: float, y: float, scale: float = 1.0, rot: float = 0.0, fill: str = "#e8a0a4") -> str:
    return f"""
    <path d="M 0 -9 C 6 -7, 8 1, 0 9 C -8 1, -6 -7, 0 -9 Z"
          transform="translate({fmt(x)},{fmt(y)}) rotate({fmt(rot)}) scale({fmt(scale)})"
          fill="{fill}" stroke="#7a3a40" stroke-width="0.9" opacity="0.90"/>"""


def svg_woodblock_frame(accent: str = "#8a6830") -> str:
    return f"""
    <g pointer-events="none">
      <rect x="8" y="8" width="{W-16}" height="{H-16}" fill="none" stroke="#1c140e" stroke-width="2.2" opacity="0.58"/>
      <rect x="13" y="13" width="{W-26}" height="{H-26}" fill="none" stroke="{accent}" stroke-width="1.1" opacity="0.54"/>
      <path d="M 8 28 L 28 28 L 28 8 M {W-8} 28 L {W-28} 28 L {W-28} 8
               M 8 {H-28} L 28 {H-28} L 28 {H-8} M {W-8} {H-28} L {W-28} {H-28} L {W-28} {H-8}"
            fill="none" stroke="{accent}" stroke-width="1.8" opacity="0.68"/>
    </g>"""


def wrap_svg(backdrop_uri: str, body_layers: str, frame_accent: str = "#9a7438") -> str:
    return f"""<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}">
  <defs>
    <filter id="wash-blur" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="5.5"/>
    </filter>
    <filter id="soft-glow" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="3.0"/>
    </filter>
    <filter id="sumi-edge" x="-6%" y="-6%" width="112%" height="112%">
      <feTurbulence type="fractalNoise" baseFrequency="0.045" numOctaves="2" seed="7" result="noise"/>
      <feDisplacementMap in="SourceGraphic" in2="noise" scale="1.8" xChannelSelector="R" yChannelSelector="G"/>
    </filter>
    <linearGradient id="sumi-cloak" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#2c231e"/>
      <stop offset="55%" stop-color="#191310"/>
      <stop offset="100%" stop-color="#0d0908"/>
    </linearGradient>
    <linearGradient id="akatsuki-robe" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#29191a"/>
      <stop offset="52%" stop-color="#150c0d"/>
      <stop offset="100%" stop-color="#090506"/>
    </linearGradient>
    <linearGradient id="hokage-white" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#f9f2e4"/>
      <stop offset="68%" stop-color="#e3d2b4"/>
      <stop offset="100%" stop-color="#bba27c"/>
    </linearGradient>
    <linearGradient id="flame-grad" x1="0" y1="1" x2="0" y2="0">
      <stop offset="0%" stop-color="#9e2418"/>
      <stop offset="52%" stop-color="#d65c24"/>
      <stop offset="100%" stop-color="#f5c95e"/>
    </linearGradient>
    <linearGradient id="gold-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f8e3a8"/>
      <stop offset="50%" stop-color="#d49b36"/>
      <stop offset="100%" stop-color="#875818"/>
    </linearGradient>
    <linearGradient id="sand-grad" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#ecd092"/>
      <stop offset="55%" stop-color="#c49449"/>
      <stop offset="100%" stop-color="#7a5220"/>
    </linearGradient>
    <linearGradient id="steel-grad" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0%" stop-color="#f0eae0"/>
      <stop offset="48%" stop-color="#aba398"/>
      <stop offset="100%" stop-color="#4c4742"/>
    </linearGradient>
    <linearGradient id="mist-veil" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="#eadfc9" stop-opacity="0"/>
      <stop offset="74%" stop-color="#d8cbb0" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="#19110c" stop-opacity="0.72"/>
    </linearGradient>
  </defs>
  <image href="{backdrop_uri}" x="0" y="0" width="{W}" height="{H}" preserveAspectRatio="xMidYMid slice"/>
  {body_layers}
  <rect x="0" y="324" width="{W}" height="156" fill="url(#mist-veil)" pointer-events="none"/>
  {svg_woodblock_frame(frame_accent)}
</svg>"""


# ============================================================================
# 3. 36 BESPOKE MUSEUM-GRADE UKIYO-E / SUMI-E COMPOSITIONS
# ============================================================================

def art_naruto_hokage() -> str:
    """Seventh Hokage: Nine golden Kurama flame-tails spiraling around a radiant Rasengan & billowing flame-hemmed Hokage cloak."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.04, 0.0, 0.94, 0.88), (222, 158, 62), 0.24, 1.4, halo_center=(0.5, 0.36), halo_rgb=(255, 228, 138), halo_alpha=0.56, seed=201)
    tails = []
    for i, ang in enumerate([-78, -58, -38, -18, 0, 18, 38, 58, 78]):
        rad = math.radians(ang - 90)
        ex = 180 + math.cos(rad) * 168
        ey = 216 + math.sin(rad) * 182
        c1x = 180 + math.cos(rad - 0.32) * 84
        c1y = 216 + math.sin(rad - 0.32) * 88
        c2x = 180 + math.cos(rad + 0.26) * 134
        c2y = 216 + math.sin(rad + 0.26) * 142
        tails.append(
            f'<path d="M 180 228 C {fmt(c1x)} {fmt(c1y)}, {fmt(c2x)} {fmt(c2y)}, {fmt(ex)} {fmt(ey)} '
            f'C {fmt(c2x+10)} {fmt(c2y+12)}, {fmt(c1x+12)} {fmt(c1y+14)}, 180 242 Z" '
            f'fill="url(#flame-grad)" opacity="{fmt(0.54 if i%2 else 0.78)}" stroke="#7a2a10" stroke-width="1.4"/>'
        )
    layers = f"""
    {svg_moon(180, 168, 92, fill="#fbf0cc", stroke="#c28328", glow="#f2b846")}
    {svg_enso(180, 184, 124, color="#b85a1c", width=8.5, opacity=0.42)}
    <g filter="url(#sumi-edge)">{''.join(tails)}</g>
    {svg_pine_bough(-14, 46, flip=False, scale=0.84)}
    {svg_pine_bough(374, 58, flip=True, scale=0.78)}
    <!-- Swirling Hokage White Flame-Hemmed Cloak Sweeping Across Lower Horizon -->
    <g filter="url(#sumi-edge)">
      <path d="M -12 468 C 36 344, 126 306, 224 316 C 284 322, 336 292, 372 254 L 372 478 L -12 478 Z"
            fill="url(#hokage-white)" stroke="#241810" stroke-width="3.0"/>
      <path d="M -8 414 L 24 364 L 58 408 L 96 352 L 136 402 L 178 346 L 218 398 L 260 342 L 298 386 L 340 326 L 372 368 L 372 478 L -8 478 Z"
            fill="#b82c1e" stroke="#24120c" stroke-width="2.4" stroke-linejoin="round"/>
      <!-- Subtle Crimson Kurama Spirit Seal Arc -->
      <path d="M 118 276 Q 180 242 242 276" fill="none" stroke="#8f2418" stroke-width="3.2" opacity="0.65" stroke-linecap="round"/>
    </g>
    <!-- Radiant Central Rasengan Whirlpool -->
    {svg_rasengan(180, 184, 54)}
    {svg_ink_splatter(201, 180, 184, 158, 165, 32, color="#3a200e", accent="#f2be42")}
    """
    return wrap_svg(bg, layers, "#d49b36")


def art_sasuke_hokage() -> str:
    """Shadow Hokage: Sweeping twilight Susanoo wings, diagonally slashing Kusanagi blade with Chidori arcs, Mangekyo & Rinnegan."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.12, 0.04, 0.96, 0.92), (38, 42, 78), 0.38, 1.5, brightness=0.84, halo_center=(0.5, 0.34), halo_rgb=(176, 158, 224), halo_alpha=0.42, flip_h=True, seed=202)
    layers = f"""
    {svg_moon(252, 108, 60, fill="#ede4f2", stroke="#5d4c7a", glow="#9478c4")}
    <!-- Ethereal Feathered Susanoo Wings Arching Across Twilight Sky -->
    <g opacity="0.62" filter="url(#soft-glow)">
      <path d="M 180 286 C 102 242, 34 166, 26 78 C 68 118, 118 148, 166 196
               C 116 184, 68 176, 36 144 C 76 198, 118 232, 174 268 Z" fill="#5e3e8e"/>
      <path d="M 180 286 C 258 242, 326 166, 334 78 C 292 118, 242 148, 194 196
               C 244 184, 292 176, 324 144 C 284 198, 242 232, 186 268 Z" fill="#5e3e8e"/>
    </g>
    <!-- Dual Dojutsu Emblems: Crimson Mangekyo & Rippled Lilac Rinnegan -->
    {svg_sharingan_ring(112, 126, 40, mangekyo=True, opacity=0.86)}
    {svg_rinnegan_rings(248, 136, 42, color="#b49cd4", opacity=0.76)}
    <!-- Billowing Shadow Cloak Sweeping Across Lower Frame -->
    <g filter="url(#sumi-edge)">
      <path d="M -10 474 C 44 332, 128 292, 224 314 C 282 328, 332 308, 370 284 L 370 478 L -10 478 Z"
            fill="url(#sumi-cloak)" stroke="#0e0a12" stroke-width="3.0"/>
      <path d="M 38 474 C 86 356, 152 322, 242 342" fill="none" stroke="#7d64a8" stroke-width="2.6" opacity="0.48"/>
      <!-- Monumental Kusanagi Katana Slashing Diagonally Across Frame -->
      <path d="M 38 358 L 314 114 L 330 116 L 54 374 Z" fill="url(#steel-grad)" stroke="#14101a" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M 48 364 L 320 120" stroke="#ffffff" stroke-width="1.6" opacity="0.82"/>
      <rect x="20" y="362" width="42" height="11" rx="2.5" transform="rotate(-41 40 368)" fill="#1d1826" stroke="#a68ed4" stroke-width="1.8"/>
      <ellipse cx="64" cy="346" rx="14" ry="5" transform="rotate(49 64 346)" fill="#4c3e66" stroke="#14101a" stroke-width="2"/>
    </g>
    <!-- Crackling Indigo-White Chidori Arcs Along Blade -->
    {svg_lightning_bolt([(86, 326), (144, 248), (176, 266), (242, 182), (274, 198), (334, 108)], color="#f2f4ff", glow="#6e86dc", width=3.8)}
    {svg_lightning_bolt([(122, 286), (186, 206), (218, 224), (296, 134)], color="#ffffff", glow="#9274d4", width=2.2)}
    {svg_ink_splatter(202, 184, 232, 156, 165, 28, color="#120e1a", accent="#8462c4")}
    """
    return wrap_svg(bg, layers, "#725c94")


def art_itachi_anbu() -> str:
    """Itachi ANBU: Silver moon behind gnarled Konoha pines, porcelain Kitsune ANBU mask, drawn tanto blade & swooping sumi-e raven flock."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.0, 0.08, 0.88, 0.94), (54, 68, 66), 0.28, 1.4, brightness=0.86, halo_center=(0.56, 0.28), halo_rgb=(244, 238, 220), halo_alpha=0.46, seed=203)
    layers = f"""
    {svg_moon(208, 132, 78, fill="#f5eedb", stroke="#7d725e", glow="#dfd5be")}
    {svg_pine_bough(-18, 306, flip=False, scale=1.28)}
    {svg_pine_bough(382, 62, flip=True, scale=0.86)}
    {svg_crow(78, 86, 0.88, -18)}
    {svg_crow(156, 62, 0.58, 12)}
    {svg_crow(302, 88, 0.78, 22)}
    {svg_crow(292, 192, 0.72, -14)}
    <g filter="url(#sumi-edge)">
      <!-- Drawn ANBU Tanto Blade Crossing Behind Porcelain Mask -->
      <path d="M 52 296 L 314 146 L 326 154 L 64 312 Z" fill="url(#steel-grad)" stroke="#141210" stroke-width="2.4"/>
      <rect x="40" y="298" width="32" height="10" rx="2" transform="rotate(-30 56 303)" fill="#241f1e" stroke="#a6241c" stroke-width="1.6"/>
      <!-- Dark Billowing ANBU Cloak Corner -->
      <path d="M -8 476 C 46 352, 152 326, 256 364 C 306 382, 344 374, 370 356 L 370 478 L -8 478 Z"
            fill="#1c2024" stroke="#0d0f12" stroke-width="2.8"/>
      <!-- Iconic Porcelain Kitsune ANBU Mask as Heroic Centerpiece -->
      {svg_kitsune_mask(176, 198, scale=1.52, rot=-6, stripe="#a8241c")}
    </g>
    {svg_crow(88, 268, 1.04, -22)}
    {svg_crow(276, 316, 0.84, 18)}
    {svg_ink_splatter(203, 180, 200, 150, 160, 24, color="#14110f", accent="#a6241c")}
    """
    return wrap_svg(bg, layers, "#5e6d68")


def art_itachi_akatsuki() -> str:
    """Itachi Akatsuki: Colossal crimson Mangekyo blood-moon, flock of sumi-e ravens, roaring black Amaterasu flames & Akatsuki red cloud."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.04, 0.0, 0.96, 0.92), (122, 20, 18), 0.26, 1.4, halo_center=(0.5, 0.34), halo_rgb=(238, 92, 68), halo_alpha=0.46, seed=204)
    layers = f"""
    <!-- Colossal Crimson Blood-Moon with Razor-Sharp 3-Blade Mangekyo Pinwheel -->
    {svg_sharingan_ring(180, 162, 108, mangekyo=True, opacity=0.90)}
    {svg_enso(180, 162, 134, color="#160808", width=7.5, opacity=0.52)}
    <!-- Explosive Flock of Calligraphic Ravens Bursting Across Moon -->
    {svg_crow(72, 92, 1.02, -22)}
    {svg_crow(294, 86, 0.92, 18)}
    {svg_crow(308, 208, 0.82, 14)}
    {svg_crow(56, 224, 0.86, -16)}
    {svg_crow(146, 246, 0.72, 22)}
    {svg_crow(238, 258, 0.88, -24)}
    <g filter="url(#sumi-edge)">
      <!-- Billowing Obsidian Akatsuki Cloak Sweep Across Foreground -->
      <path d="M -10 476 C 48 334, 132 292, 232 318 C 288 332, 336 306, 370 274 L 370 478 L -10 478 Z"
            fill="url(#akatsuki-robe)" stroke="#0d0505" stroke-width="3.2"/>
      <!-- Roaring Black Amaterasu Flames Licking Upward -->
      <path d="M 18 424 C 36 346, 56 302, 88 262 C 78 318, 102 346, 94 394 C 112 356, 128 332, 148 308 C 142 358, 154 392, 140 434 Z"
            fill="#0b0606" stroke="#c8281c" stroke-width="2.2"/>
      <path d="M 342 414 C 322 336, 302 292, 272 254 C 282 308, 260 338, 268 386 C 248 352, 236 334, 218 312 C 224 360, 214 392, 228 432 Z"
            fill="#0b0606" stroke="#c8281c" stroke-width="2.2"/>
      {svg_akatsuki_cloud(128, 386, 0.66, -8)}
      {svg_akatsuki_cloud(266, 396, 0.58, 12)}
    </g>
    {svg_ink_splatter(204, 180, 210, 165, 175, 36, color="#120707", accent="#cc261c")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_sasori_suna() -> str:
    """Sasori Suna: Traditional wooden Kugutsu marionette control cross-bar radiating pale-teal chakra silk threads over dunes & crossed puppet blades."""
    bg = build_gouache_backdrop("hero-suna.jpg", (0.04, 0.02, 0.94, 0.92), (192, 134, 58), 0.24, 1.4, halo_center=(0.5, 0.36), halo_rgb=(246, 224, 170), halo_alpha=0.45, seed=205)
    threads = []
    anchors = [(-56, -20), (-26, -10), (0, 28), (26, -10), (56, -20)]
    targets = [(52, 404), (118, 394), (180, 382), (242, 394), (308, 404)]
    for (ax, ay), (tx, ty) in zip(anchors, targets):
        sx, sy = 180 + ax, 122 + ay
        threads.append(f'<path d="M {fmt(sx)} {fmt(sy)} Q {fmt((sx+tx)/2)} {fmt((sy+ty)/2 + 18)} {fmt(tx)} {fmt(ty)}" fill="none" stroke="#85dce0" stroke-width="2.2" opacity="0.88"/>')
        threads.append(f'<path d="M {fmt(sx)} {fmt(sy)} Q {fmt((sx+tx)/2)} {fmt((sy+ty)/2 + 18)} {fmt(tx)} {fmt(ty)}" fill="none" stroke="#36848c" stroke-width="5.6" opacity="0.28" filter="url(#soft-glow)"/>')
    layers = f"""
    {svg_moon(180, 138, 78, fill="#f7e6c2", stroke="#b0762c", glow="#e5ad56")}
    {svg_ukiyoe_cloud(68, 86, 0.72, fill="#ebd4a6", stroke="#6a461e", opacity=0.68)}
    {svg_ukiyoe_cloud(296, 118, 0.68, fill="#ebd4a6", stroke="#6a461e", opacity=0.66)}
    <g>{''.join(threads)}</g>
    <g filter="url(#sumi-edge)">
      <!-- Traditional Carved Wooden Kugutsu Puppeteer Control Cross-Bar -->
      <g transform="translate(180,122) rotate(-10)">
        <rect x="-78" y="-9" width="156" height="18" rx="4" fill="#6b4424" stroke="#22130a" stroke-width="2.6"/>
        <rect x="-10" y="-44" width="20" height="88" rx="4" fill="#82542e" stroke="#22130a" stroke-width="2.6"/>
        <circle cx="0" cy="0" r="11" fill="#d49b36" stroke="#22130a" stroke-width="2.2"/>
        <circle cx="-62" cy="0" r="4" fill="#85dce0"/>
        <circle cx="62" cy="0" r="4" fill="#85dce0"/>
      </g>
      <!-- Poised Crossed Puppeteer Scroll & Hidden Steel Blades Suspended in Mid-Air -->
      {svg_kunai(116, 266, scale=1.18, rot=-32)}
      {svg_kunai(244, 266, scale=1.18, rot=32)}
      <!-- Rolled Suna Summoning Scroll in Center -->
      <g transform="translate(180,268) rotate(12)">
        <rect x="-26" y="-56" width="52" height="112" rx="12" fill="#e6d4b2" stroke="#2a1b0e" stroke-width="2.8"/>
        <rect x="-28" y="-22" width="56" height="44" fill="#8c3224" stroke="#26120c" stroke-width="2.2"/>
        <circle cx="0" cy="0" r="13" fill="#e6d4b2" stroke="#26120c" stroke-width="2"/>
        <circle cx="0" cy="0" r="5" fill="#8c3224"/>
      </g>
      <!-- Sweeping Golden Desert Dunes Below -->
      <path d="M -10 478 L -10 382 Q 96 342 184 378 Q 274 412 370 356 L 370 478 Z"
            fill="url(#sand-grad)" stroke="#4a2e12" stroke-width="2.6"/>
    </g>
    {svg_ink_splatter(205, 180, 250, 152, 160, 24, color="#4a3018", accent="#68c6ca")}
    """
    return wrap_svg(bg, layers, "#b57a2e")


def art_sasori_akatsuki() -> str:
    """Sasori Akatsuki: Dramatic curved metallic Hiruko scorpion blade tail dripping violet venom over iron-sand vortex & Akatsuki clouds."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.06, 0.08, 0.96, 0.98), (128, 42, 24), 0.28, 1.5, halo_center=(0.5, 0.36), halo_rgb=(228, 138, 86), halo_alpha=0.42, flip_h=True, seed=206)
    # Swirling black iron-sand magnetic ribbons
    layers = f"""
    {svg_moon(164, 152, 84, fill="#f2d6ba", stroke="#8f241c", glow="#d65838")}
    <!-- Swirling Black Iron Sand Magnetic Storm -->
    <g filter="url(#sumi-edge)" opacity="0.82">
      <path d="M 18 286 C 46 132, 198 62, 336 146 C 258 118, 114 152, 74 282 Z" fill="#1b161c" stroke="#0c090e" stroke-width="2"/>
      <path d="M 344 316 C 282 386, 122 396, 32 326 C 118 354, 242 342, 314 278 Z" fill="#1b161c" stroke="#0c090e" stroke-width="2"/>
    </g>
    <!-- Taut Scarlet Chakra Puppet Strings Cutting Across Sky -->
    <g opacity="0.85">
      <line x1="22" y1="74" x2="338" y2="274" stroke="#d4362c" stroke-width="1.8"/>
      <line x1="48" y1="42" x2="328" y2="322" stroke="#d4362c" stroke-width="1.5"/>
      <line x1="336" y1="68" x2="28" y2="296" stroke="#d4362c" stroke-width="1.6"/>
    </g>
    <g filter="url(#sumi-edge)">
      <!-- Monumental Segmented Forged-Iron Scorpion Tail Arcing Overhead -->
      <path d="M 224 446 C 316 368, 344 226, 286 126 C 252 68, 178 48, 126 84 C 108 96, 96 114, 88 134
               L 124 120 C 154 96, 212 96, 240 138 C 284 206, 256 322, 168 416 Z"
            fill="url(#steel-grad)" stroke="#140b0c" stroke-width="3.0" stroke-linejoin="round"/>
      <!-- Armored Segment Ribs Along Tail -->
      <path d="M 304 224 L 258 228 M 298 172 L 252 184 M 272 122 L 234 146 M 224 84 L 204 114 M 168 74 L 164 106"
            stroke="#1a1012" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Razor-Sharp Poisoned Stinger & Dripping Violet Venom -->
      <path d="M 128 84 L 58 144 L 122 124 Z" fill="#742c82" stroke="#160a0e" stroke-width="2.6" stroke-linejoin="round"/>
      <path d="M 62 162 C 56 176, 68 182, 62 192 C 56 182, 68 176, 62 162 Z" fill="#8c369c" stroke="#240c2a" stroke-width="1.2"/>
      <circle cx="76" cy="206" r="4.5" fill="#8c369c"/>
      <circle cx="64" cy="226" r="3.2" fill="#8c369c"/>
      <!-- Carved Scarlet Puppet Core & Akatsuki Cloak Sweep -->
      <path d="M -10 478 C 52 356, 152 332, 266 368 C 312 382, 348 378, 370 366 L 370 478 Z"
            fill="url(#akatsuki-robe)" stroke="#0d0606" stroke-width="3"/>
      {svg_akatsuki_cloud(114, 404, 0.64, -8)}
      {svg_akatsuki_cloud(268, 412, 0.56, 10)}
    </g>
    {svg_ink_splatter(206, 180, 210, 160, 165, 32, color="#1a0d0e", accent="#8c3296")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_kisame_kiri() -> str:
    """Kisame Kiri: Monumental bandage-wrapped Samehada greatsword thrust through crashing Hokusai waves amid circling ocean sharks."""
    bg = build_gouache_backdrop("hero-kiri.jpg", (0.04, 0.04, 0.94, 0.92), (34, 78, 96), 0.28, 1.4, halo_center=(0.5, 0.34), halo_rgb=(214, 236, 240), halo_alpha=0.44, seed=207)
    layers = f"""
    {svg_moon(142, 122, 72, fill="#ecf2eb", stroke="#4d7280", glow="#9ec4cf")}
    <!-- Sleek Predatory Sumi-e Ocean Sharks Circling Through Indigo Mist -->
    <g filter="url(#sumi-edge)" fill="#163040" opacity="0.84">
      <path d="M 24 226 C 68 182, 134 176, 182 204 L 154 214 L 176 232 C 126 234, 74 242, 24 226 Z"/>
      <path d="M 88 188 L 112 150 L 128 190 Z"/>
      <path d="M 340 162 C 294 134, 242 138, 206 164 L 228 172 L 208 188 C 254 190, 298 186, 340 162 Z"/>
      <path d="M 282 142 L 262 110 L 248 144 Z"/>
    </g>
    <g filter="url(#sumi-edge)">
      <!-- Monumental Bandage-Wrapped Samehada Greatsword Surging Diagonally -->
      <path d="M 78 398 L 254 64 C 278 72, 304 98, 298 134 L 138 424 Z"
            fill="#e6dbc2" stroke="#16222a" stroke-width="3.2" stroke-linejoin="round"/>
      <!-- Right-Side Shadow Shading on Samehada -->
      <path d="M 276 82 C 296 96, 302 116, 298 134 L 138 424 L 108 410 Z" fill="#a89a7e" opacity="0.46"/>
      <!-- Overlapping Linen Bandage Wraps -->
      <path d="M 232 104 L 292 136 M 212 144 L 274 176 M 190 184 L 252 216 M 168 226 L 230 258 M 146 268 L 208 300 M 124 310 L 186 342"
            stroke="#4d4234" stroke-width="2.6"/>
      <!-- Fluttering Unwound Bandage Ribbons in Wind -->
      <path d="M 252 108 C 298 92, 326 112, 346 96 C 328 122, 294 124, 258 128 Z" fill="#efe6d2" stroke="#222a30" stroke-width="1.8"/>
      <path d="M 184 226 C 122 212, 76 232, 36 218 C 68 244, 118 246, 174 244 Z" fill="#efe6d2" stroke="#222a30" stroke-width="1.8"/>
      <!-- Hilt & Skull Pommel -->
      <path d="M 62 414 L 94 374 L 118 394 L 84 434 Z" fill="#2c2420" stroke="#10181e" stroke-width="2.4"/>
    </g>
    {svg_hokusai_wave(358, 58, "#142c3c", "#2d5f7a", "#f0e7d4")}
    {svg_ink_splatter(207, 184, 240, 160, 165, 28, color="#142a38", accent="#ede4ce")}
    """
    return wrap_svg(bg, layers, "#274e63")


def art_kisame_akatsuki() -> str:
    """Kisame Akatsuki: Jagged unwrapped shark-scale Samehada cleaving a circular Water Dome vortex with twin leaping water sharks."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.04, 0.04, 0.94, 0.94), (28, 60, 86), 0.34, 1.5, halo_center=(0.5, 0.38), halo_rgb=(176, 214, 228), halo_alpha=0.42, seed=208)
    layers = f"""
    <!-- Giant Surging Circular Water Dome Vortex -->
    <circle cx="180" cy="212" r="142" fill="#1d4c68" opacity="0.38" stroke="#a6d2e0" stroke-width="2.6"/>
    <path d="M 46 218 C 60 108, 166 56, 264 104 C 324 136, 332 232, 276 296" fill="none" stroke="#e4f0f2" stroke-width="4.8" opacity="0.62" stroke-linecap="round"/>
    <path d="M 314 204 C 300 310, 194 358, 98 312 C 42 284, 34 192, 86 128" fill="none" stroke="#5393b0" stroke-width="6.8" opacity="0.58" stroke-linecap="round"/>
    <g filter="url(#sumi-edge)">
      <!-- Twin Ferocious Leaping Sumi-e Water Sharks -->
      <path d="M 28 164 C 72 98, 152 84, 208 118 C 178 128, 166 138, 178 152 C 130 154, 84 174, 42 212 L 58 176 Z"
            fill="#22526e" stroke="#0d1e2a" stroke-width="2.6"/>
      <path d="M 98 102 L 122 68 L 140 102 Z" fill="#1a3e54" stroke="#0d1e2a" stroke-width="2.2"/>
      <path d="M 332 256 C 288 318, 208 332, 152 298 C 182 288, 194 278, 182 264 C 230 262, 276 242, 318 204 L 302 240 Z"
            fill="#1e4862" stroke="#0d1e2a" stroke-width="2.6"/>
      <!-- Jagged Unwrapped Shark-Scale Samehada Blade Slashing Diagonally -->
      <path d="M 86 382 L 246 72 L 284 96 L 268 122 L 282 146 L 260 172 L 270 198 L 244 226 L 250 252 L 220 282 L 222 308 L 132 406 Z"
            fill="#243a52" stroke="#0b131c" stroke-width="3.0" stroke-linejoin="round"/>
      <path d="M 116 370 L 258 92" stroke="#7aa6c2" stroke-width="2.2" opacity="0.65"/>
      <!-- Akatsuki Red Clouds Drifting Over Storm Waves -->
      {svg_akatsuki_cloud(84, 344, 0.60, -10)}
      {svg_akatsuki_cloud(278, 134, 0.54, 12)}
    </g>
    {svg_hokusai_wave(388, 48, "#142a3a", "#2d607c", "#ece2cc")}
    {svg_ink_splatter(208, 180, 210, 160, 165, 30, color="#122634", accent="#b5261e")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_deidara_iwa() -> str:
    """Deidara Iwa: Graceful soaring ivory-clay owl/falcon gliding over terracotta Iwa crags with concentric golden blast rings."""
    bg = build_gouache_backdrop("hero-iwa.jpg", (0.04, 0.0, 0.94, 0.90), (192, 122, 68), 0.24, 1.4, halo_center=(0.5, 0.34), halo_rgb=(252, 224, 156), halo_alpha=0.50, seed=209)
    layers = f"""
    <!-- Golden-Terracotta Detonation Rings in Canyon Sky -->
    <circle cx="180" cy="168" r="118" fill="#f0b64a" opacity="0.24" filter="url(#wash-blur)"/>
    <circle cx="180" cy="168" r="96" fill="none" stroke="#c94f22" stroke-width="2.6" stroke-dasharray="12 6" opacity="0.76"/>
    <circle cx="180" cy="168" r="68" fill="#f7e4b6" stroke="#b86b24" stroke-width="2.2" opacity="0.88"/>
    <g filter="url(#sumi-edge)">
      <!-- Graceful Sculpted Porcelain-Clay Falcon Soaring Across Frame -->
      <path d="M 14 218 C 68 142, 132 146, 180 198 C 228 146, 292 142, 346 218
               C 300 242, 252 262, 212 256 L 180 338 L 148 256 C 108 262, 60 242, 14 218 Z"
            fill="#f5ede0" stroke="#2c1d12" stroke-width="3.0" stroke-linejoin="round"/>
      <!-- Sculpted Feather Ridges & Clay Tail Flutes -->
      <path d="M 46 216 Q 112 184 166 226 M 314 216 Q 248 184 194 226
               M 74 236 Q 124 212 162 242 M 286 236 Q 236 212 198 242"
            fill="none" stroke="#b8a68a" stroke-width="2.0" stroke-linecap="round"/>
      <path d="M 164 202 L 180 162 L 196 202 L 180 226 Z" fill="#e6dac4" stroke="#2c1d12" stroke-width="2.4"/>
      <circle cx="174" cy="188" r="2.2" fill="#2c1d12"/>
      <circle cx="186" cy="188" r="2.2" fill="#2c1d12"/>
      <!-- Fluttering Miniature Clay Cranes / Sparrows -->
      {svg_origami_crane(76, 108, 0.72, -16)}
      {svg_origami_crane(286, 114, 0.68, 18)}
      {svg_origami_crane(294, 304, 0.58, -12)}
      <!-- Jagged Iwa Terracotta Spires Below -->
      <path d="M -8 480 L 42 356 L 92 426 L 136 378 L 184 438 L 238 372 L 298 418 L 340 344 L 368 480 Z"
            fill="#4d281a" stroke="#1f100a" stroke-width="2.6"/>
    </g>
    {svg_ink_splatter(209, 180, 184, 155, 155, 28, color="#3b1d12", accent="#e3922c")}
    """
    return wrap_svg(bg, layers, "#8f3e29")


def art_deidara_akatsuki() -> str:
    """Deidara Akatsuki: Explosive vermilion-gold woodblock starburst framed by sweeping white clay dragon wings & Akatsuki red clouds."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.08, 0.02, 0.96, 0.90), (168, 52, 20), 0.28, 1.4, halo_center=(0.5, 0.36), halo_rgb=(255, 212, 118), halo_alpha=0.58, seed=210)
    rays = []
    for k in range(18):
        a1 = math.radians(k * 20)
        a2 = math.radians(k * 20 + 8.5)
        r_out = 186 if k % 2 == 0 else 136
        x1, y1 = 180 + math.cos(a1) * 44, 178 + math.sin(a1) * 44
        x2, y2 = 180 + math.cos((a1 + a2) / 2) * r_out, 178 + math.sin((a1 + a2) / 2) * r_out
        x3, y3 = 180 + math.cos(a2) * 44, 178 + math.sin(a2) * 44
        col = "#f5ce66" if k % 2 == 0 else "#d64420"
        rays.append(f'<polygon points="{fmt(x1)},{fmt(y1)} {fmt(x2)},{fmt(y2)} {fmt(x3)},{fmt(y3)}" fill="{col}" opacity="0.78"/>')
    layers = f"""
    <g>{''.join(rays)}</g>
    <circle cx="180" cy="178" r="64" fill="#fdf2cc" stroke="#c9461e" stroke-width="3.2" opacity="0.94"/>
    <circle cx="180" cy="178" r="102" fill="none" stroke="#f5d274" stroke-width="2.4" stroke-dasharray="14 8" opacity="0.82"/>
    <g filter="url(#sumi-edge)">
      <!-- Giant Sculpted Porcelain Clay Dragon Wings Sweeping Diagonally -->
      <path d="M 14 282 C 62 184, 134 188, 180 248 C 226 188, 298 184, 346 282
               C 298 312, 248 332, 206 322 L 180 398 L 154 322 C 112 332, 62 312, 14 282 Z"
            fill="#f4ecdc" stroke="#22140e" stroke-width="3.2" stroke-linejoin="round"/>
      <path d="M 48 278 Q 112 238 164 282 M 312 278 Q 248 238 196 282" fill="none" stroke="#b8a58a" stroke-width="2.2"/>
      <!-- Coiled White Clay Dragon Head Rising in Center of Blast -->
      <path d="M 156 244 C 148 198, 162 152, 180 124 C 198 152, 212 198, 204 244 Z"
            fill="#faf4e8" stroke="#22140e" stroke-width="2.6"/>
      <path d="M 164 156 L 142 128 M 196 156 L 218 128" stroke="#22140e" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Akatsuki Cloak Base & Red Clouds -->
      <path d="M -8 478 C 68 386, 292 386, 368 478 Z" fill="url(#akatsuki-robe)" stroke="#0f0707" stroke-width="2.8"/>
      {svg_akatsuki_cloud(94, 392, 0.58, -10)}
      {svg_akatsuki_cloud(266, 392, 0.58, 10)}
      {svg_origami_crane(74, 104, 0.68, -22)}
      {svg_origami_crane(288, 108, 0.68, 22)}
    </g>
    {svg_ink_splatter(210, 180, 178, 168, 168, 36, color="#1a0c0a", accent="#f2b846")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_obito_genin() -> str:
    """Obito Genin: Roaring coiled Katon fireball dragon over autumn Konoha pines, crimson two-tomoe Sharingan moon & iconic amber goggles."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.04, 0.10, 0.94, 0.96), (176, 98, 48), 0.26, 1.5, halo_center=(0.5, 0.36), halo_rgb=(248, 202, 134), halo_alpha=0.48, seed=211)
    layers = f"""
    {svg_sharingan_ring(256, 118, 52, mangekyo=False, tomoe=2, opacity=0.82)}
    {svg_pine_bough(-14, 54, flip=False, scale=0.92)}
    <g filter="url(#sumi-edge)">
      <!-- Roaring Coiled Vermilion-Gold Katon Fireball Surging Diagonally -->
      <circle cx="152" cy="222" r="98" fill="#e06624" opacity="0.34" filter="url(#wash-blur)"/>
      <path d="M 32 324 C 14 236, 62 146, 152 134 C 228 124, 294 176, 272 248
               C 254 304, 184 328, 132 302 C 194 294, 234 256, 224 208 C 212 162, 146 154, 102 194 C 66 226, 56 274, 32 324 Z"
            fill="url(#flame-grad)" stroke="#681c10" stroke-width="2.8"/>
      <path d="M 98 228 C 102 184, 148 164, 186 184 C 212 200, 206 248, 168 262 C 136 272, 94 256, 98 228 Z"
            fill="#fce49e" opacity="0.86"/>
      <!-- Iconic Brass-Rimmed Amber Shinobi Goggles Draped Across Wind-Swept Navy Scarf -->
      <path d="M 18 378 C 98 334, 248 336, 344 374 C 318 418, 226 436, 132 426 C 72 420, 34 404, 18 378 Z"
            fill="#1f2d44" stroke="#0e1420" stroke-width="2.8"/>
      <path d="M 82 362 Q 180 338 278 362" fill="none" stroke="#18120e" stroke-width="11" stroke-linecap="round"/>
      <circle cx="144" cy="356" r="26" fill="#e68928" stroke="#1c120c" stroke-width="4.2"/>
      <circle cx="216" cy="356" r="26" fill="#e68928" stroke="#1c120c" stroke-width="4.2"/>
      <circle cx="144" cy="356" r="20" fill="none" stroke="#f6cf86" stroke-width="1.6" opacity="0.7"/>
      <circle cx="216" cy="356" r="20" fill="none" stroke="#f6cf86" stroke-width="1.6" opacity="0.7"/>
      <path d="M 132 346 Q 140 340 150 344 M 204 346 Q 212 340 222 344" fill="none" stroke="#fff4d0" stroke-width="3.2" stroke-linecap="round" opacity="0.8"/>
    </g>
    {svg_ink_splatter(211, 168, 224, 155, 155, 28, color="#26140c", accent="#e36d24")}
    """
    return wrap_svg(bg, layers, "#2e5c3e")


def art_tobi_akatsuki() -> str:
    """Tobi Akatsuki: Dramatic asymmetrical woodblock close-up of the carved lacquered burnt-orange spiral mask inside a warped Kamui vortex."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.02, 0.04, 0.96, 0.96), (118, 26, 16), 0.28, 1.5, halo_center=(0.54, 0.38), halo_rgb=(238, 128, 60), halo_alpha=0.46, seed=212)
    # Warped Kamui space-time spiral lines pulling violently into the Sharingan eye (204, 198)
    spirals = []
    for k in range(14):
        ang = math.radians(k * (360 / 14))
        sx = 204 + math.cos(ang) * 215
        sy = 198 + math.sin(ang) * 235
        c1x = 204 + math.cos(ang + 0.65) * 124
        c1y = 198 + math.sin(ang + 0.65) * 128
        c2x = 204 + math.cos(ang + 1.18) * 58
        c2y = 198 + math.sin(ang + 1.18) * 58
        col = "#e06224" if k % 2 == 0 else "#180a0a"
        spirals.append(
            f'<path d="M {fmt(sx)} {fmt(sy)} C {fmt(c1x)} {fmt(c1y)}, {fmt(c2x)} {fmt(c2y)}, 204 198" '
            f'fill="none" stroke="{col}" stroke-width="{fmt(3.8 if k%2==0 else 2.4)}" opacity="0.66" stroke-linecap="round"/>'
        )
    layers = f"""
    <g>{''.join(spirals)}</g>
    <g filter="url(#sumi-edge)">
      <!-- Billowing Dark Akatsuki Ink Shadows Framing Lower Corners -->
      <path d="M -10 478 C 52 344, 152 322, 264 358 C 314 374, 348 364, 370 344 L 370 478 Z"
            fill="url(#akatsuki-robe)" stroke="#0d0505" stroke-width="3.2"/>
      <!-- Monumental Asymmetrical Carved Burnt-Orange Spiral Mask -->
      <g transform="translate(182,198) rotate(-5)">
        <path d="M -78 -34 C -82 -98, 82 -98, 78 -34 C 78 36, 46 88, 0 100 C -46 88, -78 36, -78 -34 Z"
              fill="#d9611e" stroke="#1c0b07" stroke-width="3.6"/>
        <path d="M -64 -34 C -68 -82, 46 -86, 56 -34 C 58 22, 28 68, -12 82 C -46 66, -64 20, -64 -34 Z"
              fill="#e87a2e" opacity="0.54"/>
        <!-- Deep Carved Black Spiral Grooves Converging on Right Eyehole (22, 0) -->
        <path d="M 22 0 C 8 -36, -38 -42, -58 -6 C -74 28, -48 72, 0 84" fill="none" stroke="#1f0c07" stroke-width="4.6" stroke-linecap="round"/>
        <path d="M 22 0 C 42 -32, 72 -10, 66 28 C 60 60, 32 82, -10 90" fill="none" stroke="#1f0c07" stroke-width="4.2" stroke-linecap="round"/>
        <path d="M 22 0 C 22 -46, -6 -76, -42 -70" fill="none" stroke="#1f0c07" stroke-width="4.0" stroke-linecap="round"/>
        <path d="M 22 0 C -10 14, -46 18, -74 0" fill="none" stroke="#1f0c07" stroke-width="4.0" stroke-linecap="round"/>
        <path d="M 22 0 C 48 4, 68 -28, 60 -58" fill="none" stroke="#1f0c07" stroke-width="3.8" stroke-linecap="round"/>
        <!-- Single Shadowed Almond Eye-Slit Gleaming Crimson Sharingan -->
        <path d="M 2 0 Q 22 -16 42 0 Q 22 14 2 0 Z" fill="#100606" stroke="#240c07" stroke-width="2.4"/>
        <circle cx="22" cy="0" r="8.2" fill="#d4221a"/>
        <circle cx="22" cy="0" r="3.2" fill="#100606"/>
      </g>
      {svg_akatsuki_cloud(102, 404, 0.62, -10)}
      {svg_akatsuki_cloud(274, 412, 0.56, 12)}
    </g>
    {svg_ink_splatter(212, 204, 198, 164, 174, 34, color="#140707", accent="#e36d24")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_orochimaru_sannin() -> str:
    """Orochimaru Sannin: Colossal coiling emerald-and-ivory Great Serpent winding through Konoha pines, gleaming Kusanagi katana & braided violet shimenawa rope."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.04, 0.06, 0.92, 0.94), (48, 76, 56), 0.30, 1.5, halo_center=(0.5, 0.36), halo_rgb=(220, 232, 196), halo_alpha=0.42, seed=213)
    layers = f"""
    {svg_pine_bough(-14, 48, flip=False, scale=0.92)}
    {svg_pine_bough(374, 68, flip=True, scale=0.86)}
    <g filter="url(#sumi-edge)">
      <!-- Gleaming Kusanagi Katana Piercing Diagonally Behind Serpent -->
      <path d="M 52 388 L 304 94 L 318 96 L 68 402 Z" fill="url(#steel-grad)" stroke="#141c16" stroke-width="2.6"/>
      <!-- Colossal Coiled Giant Sumi-e Serpent Winding Dynamically Across Frame -->
      <path d="M 22 444 C 4 328, 38 228, 126 196 C 216 164, 286 132, 272 78
               C 298 118, 316 184, 266 244 C 212 308, 102 324, 104 444 Z"
            fill="#274b38" stroke="#0f1c14" stroke-width="3.2"/>
      <path d="M 48 444 C 36 336, 68 254, 146 226 C 212 202, 264 176, 276 136"
            fill="none" stroke="#dfd4b8" stroke-width="11" opacity="0.72" stroke-linecap="round"/>
      <!-- Fierce Carved Serpent Head, Fangs & Golden Slit Eye -->
      <path d="M 192 104 L 278 68 L 306 112 L 260 144 L 204 134 Z" fill="#1e3c2d" stroke="#0e1a12" stroke-width="2.8" stroke-linejoin="round"/>
      <path d="M 278 106 L 316 122 L 266 134 Z" fill="#8f2424"/>
      <polygon points="274,110 282,126 288,112" fill="#f5efe0"/>
      <ellipse cx="256" cy="96" rx="9" ry="5" transform="rotate(-14 256 96)" fill="#eebc32" stroke="#101a12" stroke-width="1.6"/>
      <line x1="256" y1="91" x2="256" y2="101" stroke="#101a12" stroke-width="2.2"/>
      <path d="M 304 124 L 336 136 L 324 142 L 334 152" fill="none" stroke="#c22820" stroke-width="2.4" stroke-linecap="round"/>
      <!-- Iconic Braided Violet Shimenawa Rope Bow Draped Across Lower Foreground -->
      <path d="M 28 366 C 118 326, 242 326, 332 366 C 314 406, 46 406, 28 366 Z"
            fill="#613a72" stroke="#1c0e24" stroke-width="3.0"/>
      <path d="M 78 346 L 106 394 M 126 338 L 154 396 M 176 336 L 204 396 M 226 338 L 254 394 M 274 348 L 296 388"
            stroke="#32183e" stroke-width="3.0"/>
    </g>
    {svg_ink_splatter(213, 180, 210, 155, 165, 28, color="#15241b", accent="#7a4692")}
    """
    return wrap_svg(bg, layers, "#2e5c3e")


def art_orochimaru_akatsuki() -> str:
    """Orochimaru Akatsuki: Writhing knot of ivory sumi-e vipers coiling around a dark triple-tomoe curse-mark halo & crimson Akatsuki cloud."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.04, 0.06, 0.96, 0.96), (76, 24, 46), 0.32, 1.5, halo_center=(0.5, 0.36), halo_rgb=(218, 182, 118), halo_alpha=0.42, seed=214)
    layers = f"""
    <!-- Forbidden Triple-Tomoe Curse Seal Halo Behind -->
    <circle cx="180" cy="182" r="108" fill="none" stroke="#d49b36" stroke-width="2.8" stroke-dasharray="10 6" opacity="0.72"/>
    {svg_sharingan_ring(180, 182, 86, mangekyo=False, tomoe=3, opacity=0.68)}
    <g filter="url(#sumi-edge)">
      <!-- Writhing Knot of Sinuous Ivory Sumi-e Vipers Bursting Outward -->
      <path d="M 180 342 C 92 316, 24 238, 54 146 C 72 92, 128 84, 152 118 C 114 128, 98 164, 112 204 C 126 244, 168 278, 192 316 Z"
            fill="#f2e9d8" stroke="#181014" stroke-width="2.8"/>
      <path d="M 180 342 C 268 316, 336 238, 306 146 C 288 92, 232 84, 208 118 C 246 128, 262 164, 248 204 C 234 244, 192 278, 168 316 Z"
            fill="#f2e9d8" stroke="#181014" stroke-width="2.8"/>
      <path d="M 180 378 C 134 294, 132 194, 180 96 C 228 194, 226 294, 180 378 Z"
            fill="#e6dac4" stroke="#181014" stroke-width="2.8" opacity="0.92"/>
      <!-- Piercing Slit Golden Serpent Eyes -->
      <ellipse cx="102" cy="116" rx="7" ry="4" fill="#e8b832" stroke="#140a0e" stroke-width="1.4"/>
      <line x1="102" y1="112" x2="102" y2="120" stroke="#140a0e" stroke-width="2"/>
      <ellipse cx="258" cy="116" rx="7" ry="4" fill="#e8b832" stroke="#140a0e" stroke-width="1.4"/>
      <line x1="258" y1="112" x2="258" y2="120" stroke="#140a0e" stroke-width="2"/>
      <ellipse cx="180" cy="128" rx="8" ry="4.5" fill="#e8b832" stroke="#140a0e" stroke-width="1.4"/>
      <line x1="180" y1="123" x2="180" y2="133" stroke="#140a0e" stroke-width="2.2"/>
      <!-- Akatsuki Cloak Horizon & Red Cloud -->
      <path d="M -10 478 C 66 368, 294 368, 370 478 Z" fill="url(#akatsuki-robe)" stroke="#0d0608" stroke-width="3"/>
      {svg_akatsuki_cloud(180, 404, 0.68, 0)}
    </g>
    {svg_ink_splatter(214, 180, 210, 160, 165, 32, color="#160a10", accent="#d49b36")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_pain_akatsuki() -> str:
    """Pain Akatsuki: Towering Amegakure iron rain-towers, colossal concentric Rinnegan ripple rings, 6 black chakra rods, levitating gravity sphere & silver rain."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.02, 0.0, 0.94, 0.92), (76, 46, 62), 0.32, 1.5, halo_center=(0.5, 0.34), halo_rgb=(218, 198, 236), halo_alpha=0.48, seed=215)
    rng = random.Random(215)
    rain = []
    for _ in range(56):
        rx = rng.uniform(12, 348)
        ry = rng.uniform(14, 410)
        rl = rng.uniform(24, 58)
        rain.append(f'<line x1="{fmt(rx)}" y1="{fmt(ry)}" x2="{fmt(rx-9)}" y2="{fmt(ry+rl)}" stroke="#e6e0da" stroke-width="1.2" opacity="{fmt(rng.uniform(0.24, 0.62))}"/>')
    # Six Black Chakra Receiver Rods Radiating Around Central Gravity Orb
    rods = []
    for ang in [-135, -90, -45, 45, 90, 135]:
        rad = math.radians(ang)
        x1, y1 = 180 + math.cos(rad) * 58, 166 + math.sin(rad) * 58
        x2, y2 = 180 + math.cos(rad) * 144, 166 + math.sin(rad) * 144
        rods.append(f'<line x1="{fmt(x1)}" y1="{fmt(y1)}" x2="{fmt(x2)}" y2="{fmt(y2)}" stroke="#140e16" stroke-width="5.2" stroke-linecap="round"/>')
        rods.append(f'<line x1="{fmt(x1)}" y1="{fmt(y1)}" x2="{fmt(x2)}" y2="{fmt(y2)}" stroke="#9c8aa8" stroke-width="1.4" stroke-linecap="round" opacity="0.65"/>')
    layers = f"""
    <!-- Colossal Concentric Rippled Rinnegan Rings Radiating Across Storm Sky -->
    {svg_rinnegan_rings(180, 166, 132, color="#b8a4cc", opacity=0.72)}
    <g filter="url(#sumi-edge)">
      {''.join(rods)}
      <!-- Levitating Fractured Chibaku Tensei Gravity Sphere -->
      <circle cx="180" cy="166" r="40" fill="#2d2630" stroke="#100c14" stroke-width="2.8"/>
      <path d="M 152 156 L 178 140 L 204 158 L 194 188 L 160 186 Z" fill="#4e4452" stroke="#141018" stroke-width="1.8"/>
      <circle cx="180" cy="166" r="10" fill="#140c18" stroke="#c8b4dc" stroke-width="2"/>
      <!-- Towering Industrial Iron Rain-Towers & Pipes of Amegakure -->
      <g fill="#1b161e" stroke="#0c090e" stroke-width="2.2">
        <rect x="20" y="246" width="44" height="234"/>
        <polygon points="20,246 42,204 64,246"/>
        <rect x="296" y="232" width="46" height="248"/>
        <polygon points="296,232 319,190 342,232"/>
        <rect x="74" y="308" width="32" height="172"/>
        <rect x="254" y="298" width="34" height="182"/>
        <path d="M 64 294 C 96 294, 96 338, 64 338 M 296 284 C 264 284, 264 328, 296 328" fill="none" stroke="#2c2530" stroke-width="7"/>
      </g>
      <!-- Backlit Silhouette of Cloaked Deva Path Standing on Spire (Pure Silhouette, No Face) -->
      <path d="M 148 346 C 142 384, 136 426, 132 478 L 228 478 C 224 426, 218 384, 212 346 L 194 326 L 166 326 Z"
            fill="url(#akatsuki-robe)" stroke="#b8a4cc" stroke-width="1.6"/>
      <path d="M 168 322 C 166 296, 194 296, 192 322 Z" fill="#140c12"/>
      {svg_akatsuki_cloud(180, 412, 0.56, 0)}
    </g>
    <g>{''.join(rain)}</g>
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_konan_akatsuki() -> str:
    """Konan Akatsuki: Sweeping asymmetrical origami paper-wing crescent bursting into a whirlwind of folded cranes & ivory paper rose."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.06, 0.02, 0.96, 0.94), (54, 52, 86), 0.30, 1.4, halo_center=(0.5, 0.36), halo_rgb=(246, 238, 226), halo_alpha=0.54, seed=216)
    wings = []
    for side in (-1, 1):
        for row, (ang, length, w_sheet) in enumerate([
            (-42, 162, 22), (-26, 174, 24), (-10, 166, 22), (8, 152, 20), (26, 128, 18), (44, 102, 16)
        ]):
            rad = math.radians(ang)
            bx, by = 180 + side * 14, 214 + row * 12
            tx = bx + side * math.cos(rad) * length
            ty = by + math.sin(rad) * length
            mx = (bx + tx) / 2
            my = (by + ty) / 2 - 14
            wings.append(
                f'<polygon points="{fmt(bx)},{fmt(by)} {fmt(mx)},{fmt(my - w_sheet*0.5)} {fmt(tx)},{fmt(ty)} {fmt(mx)},{fmt(my + w_sheet*0.7)}" '
                f'fill="#f6f0e3" stroke="#2a2226" stroke-width="1.7" opacity="{fmt(0.95 - row*0.04)}"/>'
            )
            wings.append(f'<line x1="{fmt(bx)}" y1="{fmt(by)}" x2="{fmt(tx)}" y2="{fmt(ty)}" stroke="#b8ab9a" stroke-width="1.1"/>')
    rng = random.Random(216)
    sheets = []
    for _ in range(28):
        px = rng.uniform(18, 342)
        py = rng.uniform(22, 396)
        rot = rng.uniform(0, 360)
        sz = rng.uniform(7, 16)
        sheets.append(
            f'<polygon points="0,{fmt(-sz)} {fmt(sz*0.65)},0 0,{fmt(sz)} {fmt(-sz*0.65)},0" '
            f'transform="translate({fmt(px)},{fmt(py)}) rotate({fmt(rot)})" '
            f'fill="#f7f1e6" stroke="#362c30" stroke-width="1.2" opacity="0.88"/>'
        )
    layers = f"""
    {svg_moon(180, 162, 84, fill="#f5ede0", stroke="#7c7088", glow="#dfd5e8")}
    <g filter="url(#sumi-edge)">
      {''.join(wings)}
      <!-- Delicate Layered Origami Paper Rose Emblem at Wing Convergence -->
      <g transform="translate(180,214)">
        <polygon points="0,-46 36,-14 24,34 -24,34 -36,-14" fill="#f7f2e8" stroke="#261e28" stroke-width="2.4" stroke-linejoin="round"/>
        <polygon points="0,-32 24,-10 16,22 -16,22 -24,-10" fill="#dfe5f2" stroke="#261e28" stroke-width="1.8" stroke-linejoin="round"/>
        <polygon points="0,-18 14,-4 8,12 -8,12 -14,-4" fill="#c6d0e8" stroke="#261e28" stroke-width="1.6"/>
        <polygon points="0,-7 6,0 0,7 -6,0" fill="#8f1d1d"/>
      </g>
      <!-- Swirling Folded Japanese Origami Cranes -->
      {svg_origami_crane(86, 102, 0.88, -18)}
      {svg_origami_crane(278, 108, 0.84, 16)}
      {svg_origami_crane(94, 336, 0.78, 22)}
      {svg_origami_crane(270, 332, 0.82, -20)}
      <!-- Akatsuki Red Cloud in Indigo Dusk -->
      {svg_akatsuki_cloud(180, 404, 0.64, 0)}
    </g>
    <g>{''.join(sheets)}</g>
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_kakuzu_akatsuki() -> str:
    """Kakuzu Akatsuki: Dramatic maelstrom of coiled black stitched tendrils cradling 4 fierce carved Japanese Hannya/Oni elemental masks."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.04, 0.06, 0.96, 0.96), (94, 40, 24), 0.30, 1.5, halo_center=(0.5, 0.38), halo_rgb=(228, 172, 104), halo_alpha=0.42, seed=217)
    tendrils = [
        "M 180 286 C 118 242, 76 196, 86 122",
        "M 180 286 C 242 242, 284 196, 274 122",
        "M 180 286 C 112 292, 66 306, 78 272",
        "M 180 286 C 248 292, 294 306, 282 272",
        "M 180 318 C 112 362, 54 398, 24 446",
        "M 180 318 C 248 362, 306 398, 336 446",
        "M 180 278 C 166 196, 174 128, 180 68",
    ]
    tendril_svg = []
    for d in tendrils:
        tendril_svg.append(f'<path d="{d}" fill="none" stroke="#120b0a" stroke-width="14" stroke-linecap="round"/>')
        tendril_svg.append(f'<path d="{d}" fill="none" stroke="#6b5648" stroke-width="2.2" stroke-dasharray="7 6" stroke-linecap="round"/>')
    layers = f"""
    {svg_enso(180, 212, 128, color="#180d0b", width=11, opacity=0.65)}
    <g filter="url(#sumi-edge)">
      {''.join(tendril_svg)}
      <!-- Central Dark Stitched Heart-Core Knot -->
      <circle cx="180" cy="242" r="34" fill="#180e0d" stroke="#8f1d1d" stroke-width="3.2"/>
      <path d="M 152 242 L 208 242 M 164 232 L 164 252 M 180 230 L 180 254 M 196 232 L 196 252" stroke="#d8c4a0" stroke-width="2.2"/>
      <!-- 4 Fierce Carved Elemental Hannya/Oni Masks (Fire, Lightning, Wind, Water) -->
      {svg_hannya_mask(92, 124, scale=0.88, rot=-12, pigment="#b82e20", accent="#f2c44c")}
      {svg_hannya_mask(268, 124, scale=0.88, rot=12, pigment="#c48a24", accent="#f8e08a")}
      {svg_hannya_mask(84, 278, scale=0.84, rot=-8, pigment="#2e6b58", accent="#a8d8c4")}
      {svg_hannya_mask(276, 278, scale=0.84, rot=8, pigment="#24527a", accent="#9cc8e6")}
      <!-- Akatsuki Cloak Horizon & Red Cloud -->
      <path d="M -10 478 C 68 386, 292 386, 370 478 Z" fill="url(#akatsuki-robe)" stroke="#0d0606" stroke-width="3"/>
      {svg_akatsuki_cloud(180, 412, 0.64, 0)}
    </g>
    {svg_ink_splatter(217, 180, 224, 160, 165, 32, color="#140b0a", accent="#c93824")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_hidan_akatsuki() -> str:
    """Hidan Akatsuki: Monumental triple-bladed crimson war-scythe & coiled iron chain slashing across a chalk-white Jashin ritual triangle sigil."""
    bg = build_gouache_backdrop("spell-akatsuki.jpg", (0.04, 0.04, 0.96, 0.96), (138, 22, 20), 0.28, 1.4, halo_center=(0.5, 0.36), halo_rgb=(242, 108, 86), halo_alpha=0.46, seed=218)
    # Iron chain links sweeping from scythe handle
    chain = []
    for k in range(10):
        cx = 58 + k * 24
        cy = 372 + math.sin(k * 0.7) * 18
        chain.append(f'<ellipse cx="{fmt(cx)}" cy="{fmt(cy)}" rx="11" ry="6" transform="rotate({fmt(20 if k%2 else -20)} {fmt(cx)} {fmt(cy)})" fill="none" stroke="#241c1a" stroke-width="4.2"/>')
        chain.append(f'<ellipse cx="{fmt(cx)}" cy="{fmt(cy)}" rx="11" ry="6" transform="rotate({fmt(20 if k%2 else -20)} {fmt(cx)} {fmt(cy)})" fill="none" stroke="#a69c92" stroke-width="1.4"/>')
    layers = f"""
    <!-- Stark Chalk-White Calligraphic Jashin Triangle-in-Circle Ritual Sigil -->
    <g filter="url(#sumi-edge)" opacity="0.88">
      <circle cx="180" cy="206" r="126" fill="#240808" fill-opacity="0.34" stroke="#f2e4cc" stroke-width="5.2"/>
      <polygon points="180,82 288,270 72,270" fill="none" stroke="#f2e4cc" stroke-width="4.6" stroke-linejoin="round"/>
      <circle cx="180" cy="206" r="114" fill="none" stroke="#b8221c" stroke-width="2.0"/>
    </g>
    <g filter="url(#sumi-edge)">
      <!-- Monumental Triple-Bladed Crimson War-Scythe Slashing Across Sigil -->
      <line x1="62" y1="398" x2="306" y2="96" stroke="#1c1412" stroke-width="10.5" stroke-linecap="round"/>
      <line x1="62" y1="398" x2="306" y2="96" stroke="#8c8076" stroke-width="3.2" stroke-linecap="round"/>
      <!-- Three Sweeping Razor Crimson Scythe Blades -->
      <path d="M 304 98 C 242 42, 152 38, 80 88 C 156 80, 224 98, 276 132 Z" fill="#c2221c" stroke="#180807" stroke-width="3.0"/>
      <path d="M 274 136 C 224 98, 158 96, 102 134 C 164 128, 214 140, 250 166 Z" fill="#a81b16" stroke="#180807" stroke-width="2.8"/>
      <path d="M 248 172 C 208 146, 162 146, 122 174 C 166 170, 200 178, 226 198 Z" fill="#8f1612" stroke="#180807" stroke-width="2.6"/>
      <!-- Blade Edge Specular Highlights -->
      <path d="M 96 84 C 162 56, 232 60, 294 98" fill="none" stroke="#f6c4b8" stroke-width="1.8" opacity="0.72"/>
      {''.join(chain)}
      {svg_akatsuki_cloud(266, 398, 0.62, 10)}
    </g>
    {svg_ink_splatter(218, 184, 198, 168, 172, 42, color="#140606", accent="#d4241c")}
    """
    return wrap_svg(bg, layers, "#8f1d1d")


def art_gaara_genin() -> str:
    """Gaara Genin: Cracked clay desert sand gourd suspended amid a roaring sandstorm curling into a clawed Shukaku sand-talon."""
    bg = build_gouache_backdrop("hero-suna.jpg", (0.04, 0.04, 0.96, 0.94), (178, 114, 52), 0.26, 1.4, halo_center=(0.5, 0.34), halo_rgb=(248, 214, 152), halo_alpha=0.48, seed=219)
    layers = f"""
    {svg_moon(258, 106, 60, fill="#f6e7c6", stroke="#9e6d2c", glow="#e2ac52")}
    <g filter="url(#sumi-edge)">
      <!-- Colossal Surging Shukaku Sand-Talon Claw Rising From Left -->
      <path d="M 14 456 C 4 316, 22 176, 98 94 C 126 64, 164 62, 182 88
               L 150 116 L 182 126 L 146 154 L 172 176 C 118 208, 98 274, 118 356 L 14 456 Z"
            fill="url(#sand-grad)" stroke="#3b2610" stroke-width="3.0" stroke-linejoin="round"/>
      <!-- Iconic Massive Cracked-Clay Sand Gourd as Heroic Centerpiece -->
      <g transform="translate(212,248) rotate(12)">
        <path d="M -26 -112 C 26 -118, 62 -76, 48 -24 C 82 12, 78 92, 26 124
                 C -26 154, -78 106, -62 46 C -76 2, -66 -106, -26 -112 Z"
              fill="#d9b478" stroke="#2c1b0c" stroke-width="3.4"/>
        <!-- Gourd Neck Cork & Woven Rope Belt -->
        <rect x="-22" y="-128" width="44" height="20" rx="5" fill="#7d5228" stroke="#26160a" stroke-width="2.4"/>
        <path d="M -56 -22 Q 0 -6 52 -24 L 56 -6 Q 0 12 -60 -6 Z" fill="#efe2c8" stroke="#2a1a0c" stroke-width="2.4"/>
        <!-- Organic Clay Cracks & Swirling Sand Pouring From Gourd -->
        <path d="M -26 26 L -8 48 L -22 72 M 16 18 L 32 46 L 18 68" fill="none" stroke="#4f3318" stroke-width="2.2" stroke-linecap="round"/>
      </g>
      <!-- Sweeping Foreground Golden Sandstorm Wave -->
      <path d="M -10 404 C 102 332, 236 396, 370 326 L 370 478 L -10 478 Z"
            fill="url(#sand-grad)" stroke="#3b2610" stroke-width="2.8" opacity="0.94"/>
    </g>
    {svg_ink_splatter(219, 172, 236, 162, 165, 36, color="#6e4a1e", accent="#f0cb7c")}
    """
    return wrap_svg(bg, layers, "#b57a2e")


def art_gaara_kazekage() -> str:
    """Gaara Kazekage: Regal ceremonial broad Kazekage hat with jade silk crest & veil above a swirling golden sand-lotus protective barrier."""
    bg = build_gouache_backdrop("hero-suna.jpg", (0.06, 0.0, 0.96, 0.90), (186, 128, 56), 0.24, 1.4, halo_center=(0.5, 0.34), halo_rgb=(252, 224, 162), halo_alpha=0.54, flip_h=True, seed=220)
    layers = f"""
    <!-- Radiant Golden Sand-Lotus Protective Barrier Halo -->
    <circle cx="180" cy="186" r="126" fill="none" stroke="#d8a246" stroke-width="3.2" opacity="0.72"/>
    <path d="M 42 268 C 66 138, 134 80, 180 80 C 226 80, 294 138, 318 268
             C 272 204, 226 164, 180 164 C 134 164, 88 204, 42 268 Z"
          fill="url(#sand-grad)" opacity="0.64" stroke="#6b461c" stroke-width="2.4"/>
    <g filter="url(#sumi-edge)">
      <!-- Crimson-Burgundy Kazekage Mantle Sweeping Across Horizon -->
      <path d="M -10 478 C 52 332, 142 292, 242 316 C 296 328, 340 308, 370 288 L 370 478 Z"
            fill="#7a2422" stroke="#220c0a" stroke-width="3.2"/>
      <path d="M 38 476 C 98 358, 182 328, 286 356" fill="none" stroke="#d8a246" stroke-width="2.6" opacity="0.6"/>
      <!-- Ceremonial Kazekage Broad Hat & Flowing Jade-Trimmed Veil -->
      <path d="M 102 224 C 92 276, 86 322, 92 362 L 268 362 C 274 322, 268 276, 258 224 Z"
            fill="#f2e6ce" stroke="#2a1a0e" stroke-width="2.4" opacity="0.90"/>
      <path d="M 52 214 Q 180 118 308 214 Q 180 242 52 214 Z" fill="#f5ead4" stroke="#24160c" stroke-width="3.2"/>
      <path d="M 76 204 Q 180 140 284 204" fill="none" stroke="#2b6b62" stroke-width="13" opacity="0.88"/>
      <polygon points="180,128 210,174 150,174" fill="#2b6b62" stroke="#162e2a" stroke-width="2.6"/>
      <!-- Sweeping Golden Sand Shield Wave Foreground -->
      <path d="M -10 412 C 92 340, 268 340, 370 412 L 370 478 L -10 478 Z"
            fill="url(#sand-grad)" stroke="#4d3112" stroke-width="2.6" opacity="0.92"/>
    </g>
    {svg_ink_splatter(220, 180, 250, 158, 165, 28, color="#6b461a", accent="#f2cf7c")}
    """
    return wrap_svg(bg, layers, "#b57a2e")


def art_minato() -> str:
    """Minato: Monumental angled 3-pronged Flying Raijin Kunai, crackling golden Yellow Flash lightning streaks, cerulean Rasengan & billowing flame-hemmed Hokage cloak corner."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.04, 0.0, 0.94, 0.90), (218, 172, 74), 0.26, 1.4, halo_center=(0.5, 0.36), halo_rgb=(255, 234, 146), halo_alpha=0.56, seed=221)
    layers = f"""
    <!-- Golden Yellow-Flash Calligraphic Speed Streaks Splitting Sky -->
    {svg_lightning_bolt([(18, 368), (118, 262), (146, 278), (244, 168), (274, 182), (346, 74)], color="#fff7cc", glow="#e8ab32", width=6.2)}
    {svg_lightning_bolt([(38, 224), (128, 144), (156, 158), (258, 62)], color="#fbe69e", glow="#d69426", width=3.4)}
    {svg_lightning_bolt([(112, 392), (212, 294), (242, 306), (342, 204)], color="#fbe69e", glow="#d69426", width=2.8)}
    {svg_pine_bough(-14, 344, flip=False, scale=0.96)}
    <!-- Billowing Fourth Hokage White Flame-Hemmed Cloak Corner -->
    <g filter="url(#sumi-edge)">
      <path d="M -12 478 C 34 358, 118 326, 212 346 C 276 360, 328 342, 372 316 L 372 478 Z"
            fill="url(#hokage-white)" stroke="#241810" stroke-width="3.0"/>
      <path d="M -8 424 L 26 378 L 62 418 L 102 368 L 144 414 L 188 364 L 232 412 L 278 362 L 324 406 L 372 356 L 372 478 L -8 478 Z"
            fill="#b82c1e" stroke="#24120c" stroke-width="2.4"/>
      <!-- Monumental Iconic Three-Pronged Flying Raijin Kunai Piercing Center -->
      {svg_kunai(194, 210, scale=2.05, rot=36, three_prong=True)}
    </g>
    <!-- Luminous Cerulean Rasengan Orbiting Kunai -->
    {svg_rasengan(106, 168, 42)}
    {svg_ink_splatter(221, 184, 206, 158, 165, 30, color="#3b2810", accent="#f5c94c")}
    """
    return wrap_svg(bg, layers, "#d4a238")


def art_raikage_a() -> str:
    """Raikage A: Roaring golden-white thunderbolts splitting storm peaks, crackling Lightning Armor aura & embossed hammered-gold Kumo champion crest."""
    bg = build_gouache_backdrop("hero-kumo.jpg", (0.04, 0.02, 0.96, 0.92), (146, 114, 42), 0.28, 1.4, halo_center=(0.5, 0.36), halo_rgb=(252, 234, 156), halo_alpha=0.55, seed=222)
    layers = f"""
    {svg_ukiyoe_cloud(86, 78, 0.95, fill="#383028", stroke="#16120e", opacity=0.84)}
    {svg_ukiyoe_cloud(274, 84, 0.95, fill="#383028", stroke="#16120e", opacity=0.84)}
    <!-- Roaring Thunderbolts Converging on Center Impact -->
    {svg_lightning_bolt([(58, 20), (116, 122), (88, 140), (168, 224)], color="#fff9d4", glow="#e0a228", width=5.6)}
    {svg_lightning_bolt([(306, 24), (248, 124), (274, 142), (192, 224)], color="#fff9d4", glow="#e0a228", width=5.6)}
    {svg_lightning_bolt([(20, 248), (104, 266), (82, 290), (164, 246)], color="#f7e8a4", glow="#6cb0dc", width=3.6)}
    {svg_lightning_bolt([(342, 252), (256, 268), (278, 292), (196, 246)], color="#f7e8a4", glow="#6cb0dc", width=3.6)}
    <g filter="url(#sumi-edge)">
      <!-- Crackling Lightning Armor Impact Aura & Hammered-Gold Kumo Crest -->
      <circle cx="180" cy="224" r="102" fill="#f5d468" opacity="0.24" filter="url(#wash-blur)"/>
      <circle cx="180" cy="224" r="78" fill="none" stroke="#f7e294" stroke-width="3.4" stroke-dasharray="16 8"/>
      <polygon points="180,128 258,184 234,282 126,282 102,184" fill="url(#gold-grad)" stroke="#241608" stroke-width="3.6" stroke-linejoin="round"/>
      <polygon points="180,148 238,192 220,264 140,264 122,192" fill="#3a2816" stroke="#f5d882" stroke-width="2.2"/>
      <!-- Inner Thunder-Bolt Emblem -->
      <polygon points="192,158 152,222 182,222 166,262 212,198 182,198" fill="#fff4c4" stroke="#8a5a14" stroke-width="2"/>
      <!-- Billowing White Raikage Haori Sweep Below -->
      <path d="M -10 478 C 54 362, 146 336, 236 356 C 292 368, 336 354, 370 334 L 370 478 Z"
            fill="url(#hokage-white)" stroke="#241910" stroke-width="3"/>
    </g>
    {svg_ink_splatter(222, 180, 224, 162, 165, 32, color="#2b1e0e", accent="#f7d862")}
    """
    return wrap_svg(bg, layers, "#8c6d23")


def art_killer_bee() -> str:
    """Killer Bee: Dramatic radial fan of seven gleaming curved shinobi blades slashing across sweeping Eight-Tails octopus tentacles & curved bull horns."""
    bg = build_gouache_backdrop("hero-kumo.jpg", (0.06, 0.04, 0.96, 0.94), (168, 102, 46), 0.26, 1.4, halo_center=(0.5, 0.38), halo_rgb=(248, 210, 132), halo_alpha=0.48, flip_h=True, seed=223)
    tentacles = [
        "M 180 302 C 74 282, 16 206, 44 102 C 66 164, 106 226, 178 264 Z",
        "M 180 302 C 286 282, 344 206, 316 102 C 294 164, 254 226, 182 264 Z",
        "M 180 326 C 88 372, 28 344, 18 256 C 58 298, 114 316, 180 296 Z",
        "M 180 326 C 272 372, 332 344, 342 256 C 302 298, 246 316, 180 296 Z",
    ]
    blades = []
    for ang in [-132, -104, -76, -48, -20, 8, 36]:
        rad = math.radians(ang)
        x1, y1 = 180 + math.cos(rad) * 32, 232 + math.sin(rad) * 32
        x2, y2 = 180 + math.cos(rad) * 168, 232 + math.sin(rad) * 168
        blades.append(f'<line x1="{fmt(x1)}" y1="{fmt(y1)}" x2="{fmt(x2)}" y2="{fmt(y2)}" stroke="#1a120c" stroke-width="8.0" stroke-linecap="round"/>')
        blades.append(f'<line x1="{fmt(x1)}" y1="{fmt(y1)}" x2="{fmt(x2)}" y2="{fmt(y2)}" stroke="#f0e8d8" stroke-width="3.8" stroke-linecap="round"/>')
    layers = f"""
    {svg_moon(180, 164, 82, fill="#f7e4b8", stroke="#9e6a24", glow="#e6ac48")}
    <g filter="url(#sumi-edge)">
      <!-- Massive Sweeping Crimson-Ochre Eight-Tails Octopus Tentacles -->
      {''.join(f'<path d="{d}" fill="#9e3a26" stroke="#240e0a" stroke-width="2.8" opacity="0.88"/>' for d in tentacles)}
      <!-- Iconic Curved Eight-Tails Bull Horns Crest -->
      <path d="M 118 228 C 68 188, 56 122, 92 78 C 84 128, 102 174, 146 206 Z" fill="#efe2c4" stroke="#22140c" stroke-width="2.8"/>
      <path d="M 242 228 C 292 188, 304 122, 268 78 C 276 128, 258 174, 214 206 Z" fill="#efe2c4" stroke="#22140c" stroke-width="2.8"/>
      <!-- Acrobatic Radial Fan of Seven Gleaming Curved Shinobi Blades -->
      {''.join(blades)}
      <!-- Flowing White Kumo Scarf Ribbon Across Center -->
      <path d="M 18 338 C 102 288, 246 322, 344 268 C 314 334, 216 376, 112 366 C 64 362, 36 354, 18 338 Z"
            fill="#f5efe2" stroke="#241a12" stroke-width="2.8"/>
    </g>
    {svg_ink_splatter(223, 180, 224, 162, 165, 30, color="#36180e", accent="#e6a838")}
    """
    return wrap_svg(bg, layers, "#8c6d23")


def art_mei_terumi() -> str:
    """Mei Terumi: Breathtaking yin-yang elemental duel of a roaring molten lava serpent & ghostly pale-jade corrosive mist dragon over coastal waves."""
    bg = build_gouache_backdrop("hero-kiri.jpg", (0.04, 0.04, 0.94, 0.94), (56, 78, 92), 0.28, 1.4, halo_center=(0.5, 0.38), halo_rgb=(236, 198, 172), halo_alpha=0.46, flip_h=True, seed=224)
    layers = f"""
    {svg_moon(180, 152, 78, fill="#f2e7d2", stroke="#527278", glow="#d8b8a4")}
    <g filter="url(#sumi-edge)">
      <!-- Left Yin-Yang Spiral: Roaring Molten Lava-Vermilion Dragon -->
      <path d="M 38 342 C 12 224, 62 112, 168 98 C 228 90, 268 134, 246 184
               C 226 226, 164 234, 134 202 C 176 202, 206 176, 194 148 C 178 118, 114 134, 92 198 C 72 254, 82 308, 114 352 Z"
            fill="url(#flame-grad)" stroke="#5c1810" stroke-width="2.8"/>
      <!-- Right Yin-Yang Spiral: Ghostly Pale-Jade Corrosive Mist Serpent -->
      <path d="M 322 142 C 348 260, 298 372, 192 386 C 132 394, 92 350, 114 300
               C 134 258, 196 250, 226 282 C 184 282, 154 308, 166 336 C 182 366, 246 350, 268 286 C 288 230, 278 176, 246 132 Z"
            fill="#88bfb2" stroke="#244a42" stroke-width="2.8" opacity="0.90"/>
      {svg_ukiyoe_cloud(284, 128, 0.78, fill="#dff0ea", stroke="#294c46", opacity=0.78)}
      {svg_ukiyoe_cloud(76, 304, 0.74, fill="#f2bc8c", stroke="#782818", opacity=0.78)}
    </g>
    {svg_hokusai_wave(388, 52, "#193648", "#2d5d76", "#efe5d0")}
    {svg_ink_splatter(224, 180, 224, 160, 165, 28, color="#223e4e", accent="#d95826")}
    """
    return wrap_svg(bg, layers, "#274e63")


def art_onoki() -> str:
    """Onoki: Translucent luminous ivory-gold Particle Style (Jinton) crystalline hyper-cube & radiant core levitating above fractured Iwa basalt monoliths."""
    bg = build_gouache_backdrop("hero-iwa.jpg", (0.04, 0.04, 0.96, 0.94), (168, 94, 52), 0.26, 1.4, halo_center=(0.5, 0.36), halo_rgb=(254, 246, 220), halo_alpha=0.58, flip_h=True, seed=225)
    layers = f"""
    <!-- Jagged Iwa Canyon Crags & Levitating Basalt Monoliths -->
    <g filter="url(#sumi-edge)">
      <path d="M -8 480 L 48 342 L 106 416 L 164 362 L 214 424 L 278 348 L 328 408 L 368 334 L 368 480 Z"
            fill="#542c1c" stroke="#21100a" stroke-width="2.8"/>
      <polygon points="36,192 78,162 94,206 52,224" fill="#7a462c" stroke="#22120a" stroke-width="2.4"/>
      <polygon points="272,164 322,148 332,196 286,204" fill="#7a462c" stroke="#22120a" stroke-width="2.4"/>
      <polygon points="56,312 96,294 104,332 68,342" fill="#6b3a22" stroke="#22120a" stroke-width="2.2"/>
      <polygon points="264,302 308,288 314,328 274,336" fill="#6b3a22" stroke="#22120a" stroke-width="2.2"/>
    </g>
    <!-- Awe-Inspiring Luminous Translucent Particle Style (Jinton) Hyper-Cube & Core -->
    <g transform="translate(180,192)">
      <circle cx="0" cy="0" r="118" fill="#fff6d6" opacity="0.34" filter="url(#wash-blur)"/>
      <circle cx="0" cy="0" r="102" fill="none" stroke="#f5d882" stroke-width="2.0" stroke-dasharray="10 6" opacity="0.72"/>
      <polygon points="0,-96 86,-46 86,46 0,96 -86,46 -86,-46" fill="#f9f4e6" fill-opacity="0.46" stroke="#fff9e2" stroke-width="3.6" stroke-linejoin="round"/>
      <polygon points="0,-62 56,-30 56,30 0,62 -56,30 -56,-30" fill="#fff8e0" fill-opacity="0.34" stroke="#f2cf72" stroke-width="2.2"/>
      <line x1="0" y1="-96" x2="0" y2="0" stroke="#fff9e2" stroke-width="2.2" opacity="0.88"/>
      <line x1="0" y1="0" x2="86" y2="46" stroke="#fff9e2" stroke-width="2.2" opacity="0.88"/>
      <line x1="0" y1="0" x2="-86" y2="46" stroke="#fff9e2" stroke-width="2.2" opacity="0.88"/>
      <line x1="-86" y1="-46" x2="0" y2="0" stroke="#fff9e2" stroke-width="1.4" opacity="0.55"/>
      <line x1="86" y1="-46" x2="0" y2="0" stroke="#fff9e2" stroke-width="1.4" opacity="0.55"/>
      <circle cx="0" cy="0" r="24" fill="#ffffff" stroke="#e8b84a" stroke-width="3.2"/>
    </g>
    {svg_ink_splatter(225, 180, 210, 158, 165, 24, color="#422014", accent="#f7e2a8")}
    """
    return wrap_svg(bg, layers, "#8f3e29")


def art_sakura_kunoichi() -> str:
    """Sakura Kunoichi: Gnarled blossoming cherry bough releasing a petal storm over a radiant pale-jade chakra shockwave & violet Byakugo diamond crest."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.04, 0.04, 0.94, 0.92), (198, 134, 138), 0.26, 1.4, halo_center=(0.5, 0.40), halo_rgb=(254, 228, 230), halo_alpha=0.54, seed=226)
    rng = random.Random(226)
    petals = [svg_petal(rng.uniform(18, 342), rng.uniform(22, 386), rng.uniform(0.75, 1.55), rng.uniform(0, 360), "#f2b4bc" if i%2 else "#e28090") for i in range(36)]
    layers = f"""
    <!-- Shattered Earth Shockwave Arcs & Jade Healing-Strength Aura -->
    <circle cx="180" cy="236" r="118" fill="#6ec28e" opacity="0.30" filter="url(#wash-blur)"/>
    <circle cx="180" cy="236" r="92" fill="none" stroke="#8de0aa" stroke-width="3.2" stroke-dasharray="14 8" opacity="0.82"/>
    <g filter="url(#sumi-edge)">
      <!-- Gnarled Blossoming Sakura Branch Arching Across Top -->
      <path d="M -12 118 C 56 88, 128 112, 198 78 C 248 54, 298 68, 352 44"
            fill="none" stroke="#2c1814" stroke-width="8.5" stroke-linecap="round"/>
      <path d="M 116 98 C 148 128, 186 140, 224 128" fill="none" stroke="#2c1814" stroke-width="4.5" stroke-linecap="round"/>
      <!-- Radiant Violet Byakugo (Hundred Healings) Diamond Seal Crest -->
      <g transform="translate(180,226)">
        <polygon points="0,-78 52,0 0,78 -52,0" fill="#6b3b82" stroke="#1e0e26" stroke-width="3.2"/>
        <polygon points="0,-54 34,0 0,54 -34,0" fill="#9a64b4" stroke="#f0d8f8" stroke-width="2.0"/>
        <polygon points="0,-24 15,0 0,24 -15,0" fill="#f7e8fc"/>
        <!-- Expanding Byakugo Ink Seal Markings -->
        <path d="M -66 0 L -116 -24 M -66 0 L -116 24 M 66 0 L 116 -24 M 66 0 L 116 24"
              stroke="#241428" stroke-width="3.4" stroke-linecap="round"/>
      </g>
      <!-- Fractured Stone Shockwave Below -->
      <path d="M -8 424 C 84 364, 276 364, 368 424 L 368 478 L -8 478 Z" fill="#4f3d2e" stroke="#1e150e" stroke-width="2.6"/>
      <polygon points="44,394 78,342 108,382" fill="#6b5642" stroke="#1e150e" stroke-width="2.2"/>
      <polygon points="256,382 292,334 322,390" fill="#6b5642" stroke="#1e150e" stroke-width="2.2"/>
    </g>
    <g>{''.join(petals)}</g>
    """
    return wrap_svg(bg, layers, "#2e5c3e")


def art_zabuza_haku() -> str:
    """Zabuza & Haku: Monumental notched Executioner's Blade planted diagonally through rolling fog, flanked by crystalline Ice Mirrors, flying senbon & porcelain Hunter-nin mask."""
    bg = build_gouache_backdrop("hero-kiri.jpg", (0.04, 0.04, 0.96, 0.94), (62, 88, 102), 0.28, 1.4, halo_center=(0.5, 0.36), halo_rgb=(222, 240, 246), halo_alpha=0.52, seed=227)
    mirrors = [
        (26, 68, 54, 114, -10),
        (280, 64, 54, 114, 10),
        (18, 216, 48, 102, -6),
        (294, 220, 48, 102, 6),
    ]
    mirror_svg = []
    for mx, my, mw, mh, rot in mirrors:
        mirror_svg.append(f"""
        <g transform="rotate({rot} {fmt(mx+mw/2)} {fmt(my+mh/2)})" opacity="0.82">
          <rect x="{fmt(mx)}" y="{fmt(my)}" width="{fmt(mw)}" height="{fmt(mh)}" rx="4"
                fill="#d8f0f6" fill-opacity="0.48" stroke="#eff9fc" stroke-width="2.4"/>
          <line x1="{fmt(mx+8)}" y1="{fmt(my+16)}" x2="{fmt(mx+mw-10)}" y2="{fmt(my+mh-22)}" stroke="#ffffff" stroke-width="1.8" opacity="0.72"/>
        </g>""")
    senbon = [f'<line x1="{x1}" y1="{y1}" x2="{x2}" y2="{y2}" stroke="#eff8fb" stroke-width="2.4" stroke-linecap="round"/>'
              for x1, y1, x2, y2 in [(76, 122, 144, 168), (284, 114, 218, 164), (58, 262, 128, 238), (302, 266, 232, 240)]]
    layers = f"""
    <g>{''.join(mirror_svg)}</g>
    <g filter="url(#sumi-edge)">
      <!-- Monumental Notched Executioner's Blade (Kubikiribocho) Slashing Across Mist -->
      <path d="M 52 396 L 266 72 L 316 108 L 116 420 Z" fill="url(#steel-grad)" stroke="#141e24" stroke-width="3.2" stroke-linejoin="round"/>
      <circle cx="256" cy="128" r="16" fill="#426476" stroke="#141e24" stroke-width="2.8"/>
      <polygon points="232,172 252,154 246,186" fill="#426476" stroke="#141e24" stroke-width="2.2"/>
      <!-- Sleek Porcelain Kiri Hunter-Nin Mask Resting Against Blade -->
      <g transform="translate(154,242) rotate(-10)">
        <path d="M -38 -18 C -40 -54, 40 -54, 38 -18 C 38 22, 22 48, 0 56 C -22 48, -38 22, -38 -18 Z"
              fill="#f5efe2" stroke="#182226" stroke-width="2.8"/>
        <path d="M -26 -8 Q -14 -16 -5 -6 M 26 -8 Q 14 -16 5 -6" fill="none" stroke="#182024" stroke-width="3.0" stroke-linecap="round"/>
        <path d="M -24 -24 Q 0 -34 24 -24" fill="none" stroke="#2c5874" stroke-width="3.0" stroke-linecap="round"/>
        <path d="M -24 14 Q 0 24 24 14 M -18 28 Q 0 36 18 28" fill="none" stroke="#a82824" stroke-width="2.4" stroke-linecap="round"/>
      </g>
    </g>
    <g>{''.join(senbon)}</g>
    {svg_ukiyoe_cloud(96, 404, 0.98, fill="#dce6e8", stroke="#243a44", opacity=0.76)}
    {svg_ukiyoe_cloud(274, 412, 0.94, fill="#dce6e8", stroke="#243a44", opacity=0.76)}
    """
    return wrap_svg(bg, layers, "#274e63")


def art_spell_konoha() -> str:
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.06, 0.06, 0.94, 0.92), (56, 98, 66), 0.26, 1.5, halo_center=(0.5, 0.44), halo_rgb=(248, 224, 162), halo_alpha=0.52, seed=228)
    layers = f"""
    <circle cx="180" cy="218" r="122" fill="none" stroke="#d49b36" stroke-width="2.8" stroke-dasharray="10 6" opacity="0.80"/>
    <g filter="url(#sumi-edge)">
      <path d="M 48 278 C 34 164, 118 82, 224 102 C 292 116, 324 186, 294 252
               C 268 308, 198 326, 152 292 C 216 292, 266 254, 258 198 C 250 144, 176 118, 118 158 C 74 188, 64 236, 48 278 Z"
            fill="url(#flame-grad)" stroke="#5c1810" stroke-width="2.6"/>
      <path d="M 312 162 C 326 276, 242 358, 136 338 C 68 324, 36 254, 66 188
               C 92 132, 162 114, 208 148 C 144 148, 94 186, 102 242 C 110 296, 184 322, 242 282 C 286 252, 296 204, 312 162 Z"
            fill="#326e4c" stroke="#142e1e" stroke-width="2.6" opacity="0.88"/>
    </g>
    {svg_rasengan(180, 218, 48)}
    {svg_petal(78, 118, 1.45, -25, "#c94624")}
    {svg_petal(286, 112, 1.35, 35, "#d88a28")}
    {svg_petal(84, 326, 1.40, 115, "#3b7d4f")}
    {svg_petal(278, 332, 1.45, -65, "#c94624")}
    {svg_ink_splatter(228, 180, 218, 155, 165, 28, color="#1f3826", accent="#e3922c")}
    """
    return wrap_svg(bg, layers, "#2e5c3e")


def art_spell_suna() -> str:
    bg = build_gouache_backdrop("hero-suna.jpg", (0.04, 0.04, 0.96, 0.94), (192, 134, 56), 0.26, 1.5, halo_center=(0.5, 0.42), halo_rgb=(252, 224, 156), halo_alpha=0.52, seed=229)
    layers = f"""
    {svg_moon(180, 124, 74, fill="#f7e6bf", stroke="#b57a2e", glow="#e8b85c")}
    <g filter="url(#sumi-edge)">
      <path d="M 16 420 C 12 292, 34 176, 112 118 C 142 96, 168 112, 154 148
               C 116 178, 104 246, 128 318 L 16 420 Z"
            fill="url(#sand-grad)" stroke="#4a2e12" stroke-width="2.8"/>
      <path d="M 344 420 C 348 292, 326 176, 248 118 C 218 96, 192 112, 206 148
               C 244 178, 256 246, 232 318 L 344 420 Z"
            fill="url(#sand-grad)" stroke="#4a2e12" stroke-width="2.8"/>
      <path d="M 180 398 C 128 352, 112 292, 136 246 C 154 212, 218 212, 232 252 C 244 288, 216 334, 180 398 Z"
            fill="#b57a2e" opacity="0.72" stroke="#42280e" stroke-width="2.4"/>
      <ellipse cx="180" cy="244" rx="74" ry="24" fill="none" stroke="#f2dca8" stroke-width="3.2" opacity="0.82"/>
      <ellipse cx="180" cy="284" rx="54" ry="18" fill="none" stroke="#f2dca8" stroke-width="2.6" opacity="0.75"/>
      <ellipse cx="180" cy="322" rx="34" ry="12" fill="none" stroke="#f2dca8" stroke-width="2.2" opacity="0.70"/>
      <path d="M -8 432 Q 92 384 186 416 Q 278 446 368 394 L 368 480 L -8 480 Z"
            fill="#8c5a22" stroke="#361e0a" stroke-width="2.4"/>
    </g>
    {svg_ink_splatter(229, 180, 236, 160, 165, 34, color="#6b4418", accent="#f2cf84")}
    """
    return wrap_svg(bg, layers, "#b57a2e")


def art_spell_kiri() -> str:
    bg = build_gouache_backdrop("hero-kiri.jpg", (0.04, 0.04, 0.96, 0.94), (36, 78, 98), 0.28, 1.5, halo_center=(0.5, 0.36), halo_rgb=(218, 238, 244), halo_alpha=0.48, seed=230)
    layers = f"""
    {svg_moon(248, 112, 58, fill="#eef4f0", stroke="#4d7888", glow="#a6ced9")}
    <g filter="url(#sumi-edge)">
      <path d="M 48 378 C 24 276, 54 152, 146 106 C 218 70, 294 114, 286 184
               C 280 236, 224 252, 188 228 C 218 206, 232 168, 202 146 C 166 122, 108 164, 104 236 C 100 296, 134 342, 166 378 Z"
            fill="#24536e" stroke="#0f2330" stroke-width="3.0"/>
      <path d="M 206 196 L 266 168 L 284 198 L 248 224 L 210 218 Z" fill="#1d445c" stroke="#0e202c" stroke-width="2.4"/>
      <path d="M 218 182 L 194 142 M 234 176 L 222 134" stroke="#efe6d2" stroke-width="3.2" stroke-linecap="round"/>
      <circle cx="248" cy="186" r="4" fill="#f5e2a8"/>
      <polygon points="56,118 104,138 66,144" fill="#e6f5fa" stroke="#244a5e" stroke-width="1.6"/>
      <polygon points="274,264 326,244 294,284" fill="#e6f5fa" stroke="#244a5e" stroke-width="1.6"/>
    </g>
    {svg_hokusai_wave(366, 56, "#142c3c", "#2c5f7c", "#f0e7d4")}
    {svg_ink_splatter(230, 180, 220, 160, 165, 30, color="#142b38", accent="#e6f2f6")}
    """
    return wrap_svg(bg, layers, "#274e63")


def art_spell_kumo() -> str:
    bg = build_gouache_backdrop("hero-kumo.jpg", (0.04, 0.04, 0.96, 0.94), (112, 92, 42), 0.28, 1.5, halo_center=(0.5, 0.38), halo_rgb=(252, 232, 152), halo_alpha=0.54, seed=231)
    layers = f"""
    {svg_ukiyoe_cloud(94, 88, 1.05, fill="#38322e", stroke="#161210", opacity=0.86)}
    {svg_ukiyoe_cloud(266, 94, 1.05, fill="#38322e", stroke="#161210", opacity=0.86)}
    {svg_lightning_bolt([(184, 58), (132, 146), (192, 164), (126, 266), (198, 286), (154, 412)], color="#fffbe0", glow="#e8b238", width=6.5)}
    {svg_lightning_bolt([(94, 96), (156, 178), (112, 212), (176, 304)], color="#f7e8a8", glow="#72b2dc", width=3.4)}
    {svg_lightning_bolt([(274, 102), (212, 182), (254, 218), (194, 316)], color="#f7e8a8", glow="#72b2dc", width=3.4)}
    <g filter="url(#sumi-edge)">
      <path d="M 118 192 L 180 128 L 242 192 L 180 254 Z" fill="none" stroke="#f5d472" stroke-width="3.2" opacity="0.82"/>
      <circle cx="180" cy="192" r="24" fill="#fff6d0" stroke="#c88e24" stroke-width="3"/>
      <path d="M -8 480 L 66 352 L 132 426 L 184 364 L 242 424 L 304 344 L 368 480 Z"
            fill="#241e18" stroke="#0f0c0a" stroke-width="2.6"/>
    </g>
    {svg_ink_splatter(231, 180, 210, 155, 165, 28, color="#261c0e", accent="#f7d868")}
    """
    return wrap_svg(bg, layers, "#8c6d23")


def art_spell_iwa() -> str:
    bg = build_gouache_backdrop("hero-iwa.jpg", (0.04, 0.04, 0.96, 0.94), (164, 84, 48), 0.26, 1.5, halo_center=(0.5, 0.42), halo_rgb=(246, 198, 128), halo_alpha=0.48, seed=232)
    layers = f"""
    <circle cx="180" cy="306" r="108" fill="#e67e28" opacity="0.34" filter="url(#wash-blur)"/>
    <g filter="url(#sumi-edge)">
      <polygon points="34,478 46,216 98,186 122,226 118,478" fill="#6b3e28" stroke="#1e0e08" stroke-width="2.8"/>
      <polygon points="98,186 122,226 118,478 96,478" fill="#4a2818"/>
      <polygon points="242,478 238,224 268,180 318,212 328,478" fill="#6b3e28" stroke="#1e0e08" stroke-width="2.8"/>
      <polygon points="238,224 268,180 264,478 242,478" fill="#8c5436"/>
      <polygon points="116,478 128,158 180,116 232,158 244,478" fill="#7d462c" stroke="#1c0d08" stroke-width="3.2"/>
      <polygon points="180,116 232,158 244,478 180,478" fill="#522c1a"/>
      <path d="M 180 148 L 166 218 L 194 256 L 172 328 L 186 392" fill="none" stroke="#f4b64c" stroke-width="4.2" stroke-linecap="round"/>
      <polygon points="180,214 212,248 180,282 148,248" fill="#e68a2e" stroke="#241008" stroke-width="2.6"/>
      <polygon points="68,128 96,112 104,142 74,148" fill="#7d482e" stroke="#1e0e08" stroke-width="2.2"/>
      <polygon points="262,118 294,104 302,134 272,140" fill="#7d482e" stroke="#1e0e08" stroke-width="2.2"/>
    </g>
    {svg_ink_splatter(232, 180, 230, 155, 165, 30, color="#2e160c", accent="#e69a38")}
    """
    return wrap_svg(bg, layers, "#8f3e29")


def art_spell_tactics() -> str:
    bg = build_gouache_backdrop("table-bg.jpg", (0.14, 0.0, 0.72, 1.0), (196, 168, 126), 0.24, 1.2, halo_center=(0.5, 0.44), halo_rgb=(250, 238, 206), halo_alpha=0.45, seed=233)
    layers = f"""
    <g filter="url(#sumi-edge)">
      <g transform="translate(180,226) rotate(-22)">
        <rect x="-126" y="-58" width="252" height="116" rx="4" fill="#efe2c4" stroke="#362414" stroke-width="3"/>
        <rect x="-112" y="-44" width="224" height="88" fill="none" stroke="#9e7a44" stroke-width="1.6"/>
        <rect x="-140" y="-68" width="18" height="136" rx="5" fill="#4e3420" stroke="#1e120a" stroke-width="2.4"/>
        <rect x="122" y="-68" width="18" height="136" rx="5" fill="#4e3420" stroke="#1e120a" stroke-width="2.4"/>
        <rect x="-140" y="-68" width="18" height="14" rx="3" fill="#c89a48" stroke="#1e120a" stroke-width="1.8"/>
        <rect x="-140" y="54" width="18" height="14" rx="3" fill="#c89a48" stroke="#1e120a" stroke-width="1.8"/>
        <rect x="122" y="-68" width="18" height="14" rx="3" fill="#c89a48" stroke="#1e120a" stroke-width="1.8"/>
        <rect x="122" y="54" width="18" height="14" rx="3" fill="#c89a48" stroke="#1e120a" stroke-width="1.8"/>
        <circle cx="0" cy="0" r="32" fill="none" stroke="#a62c22" stroke-width="2.6"/>
        <polygon points="0,-24 22,14 -22,14" fill="none" stroke="#2c1d12" stroke-width="2.2"/>
        <circle cx="0" cy="0" r="10" fill="#a62c22" opacity="0.88"/>
      </g>
      <path d="M 48 148 C 122 112, 236 116, 314 156 M 44 334 C 128 362, 242 354, 318 312"
            fill="none" stroke="#2a221c" stroke-width="1.8" stroke-dasharray="6 4" opacity="0.72"/>
      {svg_kunai(118, 212, scale=1.22, rot=-38)}
      {svg_kunai(242, 212, scale=1.22, rot=38)}
      {svg_shuriken(180, 114, scale=1.18, rot=18)}
      {svg_shuriken(180, 344, scale=1.02, rot=34)}
    </g>
    {svg_ink_splatter(233, 180, 226, 150, 160, 24, color="#362414", accent="#a62c22")}
    """
    return wrap_svg(bg, layers, "#b8924a")


def art_unit_shinobi_guard() -> str:
    """Unit Shinobi Guard: Misty Konoha pines, strapped wooden palisade shield, crossed forged steel kunai, shuriken & fluttering emerald shinobi scarf."""
    bg = build_gouache_backdrop("hero-konoha.jpg", (0.12, 0.14, 0.96, 0.98), (70, 96, 70), 0.28, 1.4, halo_center=(0.5, 0.36), halo_rgb=(238, 232, 204), halo_alpha=0.45, seed=234)
    layers = f"""
    {svg_enso(180, 198, 116, color="#223b28", width=9, opacity=0.48)}
    {svg_pine_bough(-14, 52, flip=False, scale=0.90)}
    {svg_pine_bough(374, 72, flip=True, scale=0.84)}
    <g filter="url(#sumi-edge)">
      <!-- Lash-Bound Cedar Palisade Defense Stakes Behind -->
      <path d="M 38 408 L 78 164 L 106 172 L 72 414 Z M 322 408 L 282 164 L 254 172 L 288 414 Z"
            fill="#5e4028" stroke="#22140c" stroke-width="2.8"/>
      <rect x="34" y="274" width="292" height="24" rx="3" fill="#4e3420" stroke="#1e120a" stroke-width="2.6"/>
      <!-- Fluttering Emerald-Olive Konoha Shinobi Scarf Ribbon -->
      <path d="M 18 228 C 98 168, 242 204, 344 154 C 318 222, 224 268, 116 254 C 66 248, 36 242, 18 228 Z"
            fill="#2e5c3e" stroke="#122418" stroke-width="2.8"/>
      <!-- Forged Konoha Forehead Protector Metal Plate Tied Across Scarf -->
      <rect x="132" y="186" width="96" height="44" rx="6" fill="url(#steel-grad)" stroke="#181c1a" stroke-width="2.8"/>
      <circle cx="144" cy="208" r="3" fill="#2c322e"/>
      <circle cx="216" cy="208" r="3" fill="#2c322e"/>
      <!-- Stylized Leaf-Spiral Engraved Crest on Plate -->
      <path d="M 180 222 C 162 222, 158 202, 174 196 C 188 190, 200 202, 192 214 C 186 220, 174 218, 174 208 C 174 202, 182 200, 184 206"
            fill="none" stroke="#1e2a22" stroke-width="2.6" stroke-linecap="round"/>
      <!-- Crossed Forged Steel Kunai & Shuriken -->
      {svg_kunai(122, 244, scale=1.32, rot=-38)}
      {svg_kunai(238, 244, scale=1.32, rot=38)}
      {svg_shuriken(180, 120, scale=1.08, rot=22)}
    </g>
    {svg_ukiyoe_cloud(86, 404, 0.90, fill="#dfd6c0", stroke="#2b3a2e", opacity=0.72)}
    {svg_ukiyoe_cloud(276, 412, 0.88, fill="#dfd6c0", stroke="#2b3a2e", opacity=0.72)}
    """
    return wrap_svg(bg, layers, "#2e5c3e")


def art_unit_puppet_golem() -> str:
    """Unit Puppet / Golem: Haunting carved wooden Noh-Oni battle puppet mask & twin iron-bound puppet blades suspended on pale-teal chakra silk threads."""
    bg = build_gouache_backdrop("hero-iwa.jpg", (0.08, 0.08, 0.94, 0.96), (176, 128, 72), 0.26, 1.4, halo_center=(0.5, 0.36), halo_rgb=(246, 224, 176), halo_alpha=0.45, seed=235)
    layers = f"""
    <!-- Glowing Pale-Teal Chakra Threads Descending From Above -->
    <g opacity="0.86">
      <line x1="92" y1="14" x2="72" y2="256" stroke="#85dce0" stroke-width="2.2"/>
      <line x1="148" y1="14" x2="146" y2="162" stroke="#85dce0" stroke-width="2.2"/>
      <line x1="212" y1="14" x2="214" y2="162" stroke="#85dce0" stroke-width="2.2"/>
      <line x1="268" y1="14" x2="288" y2="256" stroke="#85dce0" stroke-width="2.2"/>
    </g>
    <g filter="url(#sumi-edge)">
      <!-- Twin Sweeping Forged Iron Puppet Blades & Articulated Timber Arms -->
      <path d="M 104 224 L 28 358 L 72 344 L 136 246 Z" fill="url(#steel-grad)" stroke="#1e120a" stroke-width="2.8"/>
      <path d="M 256 224 L 332 358 L 288 344 L 224 246 Z" fill="url(#steel-grad)" stroke="#1e120a" stroke-width="2.8"/>
      <!-- Carved Sandstone & Timber Armored Pauldrons -->
      <path d="M 78 256 C 98 202, 262 202, 282 256 L 246 346 L 114 346 Z" fill="#7d5432" stroke="#22140a" stroke-width="3.0"/>
      <circle cx="180" cy="288" r="24" fill="#d49b36" stroke="#22140a" stroke-width="2.6"/>
      <polygon points="180,270 196,298 164,298" fill="#2c1a0c"/>
      <!-- Haunting Carved Wooden Noh-Oni Battle Puppet Head -->
      {svg_hannya_mask(180, 178, scale=1.42, rot=0, pigment="#8f3e29", accent="#d8a246")}
    </g>
    {svg_ink_splatter(235, 180, 232, 158, 165, 26, color="#3a2210", accent="#85dce0")}
    """
    return wrap_svg(bg, layers, "#b57a2e")


def art_unit_kumo_kiri() -> str:
    """Unit Kumo-Kiri: Twin lightning-charged curved coastal shinobi blades slashing diagonally through crashing Hokusai foam & billowing storm cloak."""
    bg = build_gouache_backdrop("hero-kumo.jpg", (0.08, 0.08, 0.94, 0.96), (48, 82, 98), 0.30, 1.4, halo_center=(0.5, 0.36), halo_rgb=(232, 238, 222), halo_alpha=0.46, seed=236)
    layers = f"""
    {svg_enso(180, 206, 118, color="#162c3a", width=9.5, opacity=0.52)}
    {svg_lightning_bolt([(302, 28), (242, 122), (272, 138), (192, 224)], color="#fff7cc", glow="#e0a432", width=4.4)}
    {svg_lightning_bolt([(58, 36), (118, 126), (92, 144), (168, 224)], color="#fff7cc", glow="#6cb0dc", width=3.6)}
    <g filter="url(#sumi-edge)">
      <!-- Billowing Dark Indigo Coastal Storm Cloak Ribbon -->
      <path d="M 16 276 C 98 206, 256 242, 346 184 C 318 264, 222 316, 114 304 C 62 298, 34 290, 16 276 Z"
            fill="#1b3142" stroke="#0d1822" stroke-width="3.0"/>
      <!-- Twin Gleaming Curved Coastal Shinobi Swords Crossing in Center -->
      <path d="M 54 328 C 118 242, 198 164, 304 98 L 318 110 C 218 182, 144 260, 82 348 Z"
            fill="url(#steel-grad)" stroke="#121c24" stroke-width="2.8"/>
      <path d="M 306 328 C 242 242, 162 164, 56 98 L 42 110 C 142 182, 216 260, 278 348 Z"
            fill="url(#steel-grad)" stroke="#121c24" stroke-width="2.8"/>
      <!-- Wrapped Brass-Hilt Handles -->
      <rect x="42" y="328" width="42" height="10" rx="2" transform="rotate(-48 63 333)" fill="#241c18" stroke="#d49b36" stroke-width="1.8"/>
      <rect x="276" y="328" width="42" height="10" rx="2" transform="rotate(48 297 333)" fill="#241c18" stroke="#d49b36" stroke-width="1.8"/>
    </g>
    {svg_hokusai_wave(378, 52, "#163042", "#2e627e", "#efe6d2")}
    {svg_ink_splatter(236, 180, 220, 158, 165, 28, color="#142836", accent="#f5d05e")}
    """
    return wrap_svg(bg, layers, "#274e63")


# ============================================================================
# 4. MASTER REGISTRY & BUILDER
# ============================================================================

ART_BUILDERS: Dict[str, Callable[[], str]] = {
    "naruto-hokage.svg": art_naruto_hokage,
    "sasuke-hokage.svg": art_sasuke_hokage,
    "itachi-anbu.svg": art_itachi_anbu,
    "itachi-akatsuki.svg": art_itachi_akatsuki,
    "sasori-suna.svg": art_sasori_suna,
    "sasori-akatsuki.svg": art_sasori_akatsuki,
    "kisame-kiri.svg": art_kisame_kiri,
    "kisame-akatsuki.svg": art_kisame_akatsuki,
    "deidara-iwa.svg": art_deidara_iwa,
    "deidara-akatsuki.svg": art_deidara_akatsuki,
    "obito-genin.svg": art_obito_genin,
    "tobi-akatsuki.svg": art_tobi_akatsuki,
    "orochimaru-sannin.svg": art_orochimaru_sannin,
    "orochimaru-akatsuki.svg": art_orochimaru_akatsuki,
    "pain-akatsuki.svg": art_pain_akatsuki,
    "konan-akatsuki.svg": art_konan_akatsuki,
    "kakuzu-akatsuki.svg": art_kakuzu_akatsuki,
    "hidan-akatsuki.svg": art_hidan_akatsuki,
    "gaara-genin.svg": art_gaara_genin,
    "gaara-kazekage.svg": art_gaara_kazekage,
    "minato.svg": art_minato,
    "raikage-a.svg": art_raikage_a,
    "killer-bee.svg": art_killer_bee,
    "mei-terumi.svg": art_mei_terumi,
    "onoki.svg": art_onoki,
    "sakura-kunoichi.svg": art_sakura_kunoichi,
    "zabuza-haku.svg": art_zabuza_haku,
    "spell-konoha.svg": art_spell_konoha,
    "spell-suna.svg": art_spell_suna,
    "spell-kiri.svg": art_spell_kiri,
    "spell-kumo.svg": art_spell_kumo,
    "spell-iwa.svg": art_spell_iwa,
    "spell-tactics.svg": art_spell_tactics,
    "unit-shinobi-guard.svg": art_unit_shinobi_guard,
    "unit-puppet-golem.svg": art_unit_puppet_golem,
    "unit-kumo-kiri.svg": art_unit_kumo_kiri,
}


def main() -> None:
    ART_DIR.mkdir(parents=True, exist_ok=True)
    sizes: List[Tuple[str, int]] = []
    for filename, builder in ART_BUILDERS.items():
        svg_text = builder()
        ET.fromstring(svg_text)
        out_path = ART_DIR / filename
        out_path.write_text(svg_text, encoding="utf-8")
        sz = out_path.stat().st_size
        sizes.append((filename, sz))

    print(f"Generated {len(sizes)} museum-grade Ukiyo-e / Sumi-e SVG artworks in {ART_DIR}")
    max_name, max_sz = max(sizes, key=lambda x: x[1])
    min_name, min_sz = min(sizes, key=lambda x: x[1])
    avg_sz = sum(s for _, s in sizes) / len(sizes)
    print(f"Size range: min {min_name} ({min_sz/1024:.1f} KB), max {max_name} ({max_sz/1024:.1f} KB), avg {avg_sz/1024:.1f} KB")
    over = [f"{n} ({s/1024:.1f} KB)" for n, s in sizes if s > 120 * 1024]
    if over:
        raise RuntimeError(f"SVGs exceeding 120 KB budget: {over}")


if __name__ == "__main__":
    main()
