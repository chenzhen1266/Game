#!/usr/bin/env python
# -*- coding: utf-8 -*-
"""生成分享二维码（纯二维码 + 可打印卡片）。

用法:
    python scripts/make-qr.py https://example.com/ [输出目录]
依赖:
    pip install segno pillow
"""
import os
import sys

import segno
from PIL import Image, ImageDraw, ImageFont

FONT = r"C:\Windows\Fonts\msyh.ttc"
FONT_BOLD = r"C:\Windows\Fonts\msyhbd.ttc"


def make_qr(url, out_dir):
    os.makedirs(out_dir, exist_ok=True)
    qr = segno.make(url, error="h")
    plain = os.path.join(out_dir, "qr.png")
    qr.save(plain, scale=12, border=4, dark="#0f172a", light="#ffffff")

    card = os.path.join(out_dir, "qr-card.png")
    W, H = 1080, 1500
    img = Image.new("RGB", (W, H), "#ffffff")
    d = ImageDraw.Draw(img)
    title = ImageFont.truetype(FONT_BOLD, 62)
    sub = ImageFont.truetype(FONT, 34)
    small = ImageFont.truetype(FONT, 26)
    tiny = ImageFont.truetype(FONT, 22)

    d.text((W // 2, 96), "平行人生 · 你的恋爱剧本", font=title, fill="#18181b", anchor="mm")
    d.text((W // 2, 168), "微信扫一扫，直接在手机上玩", font=sub, fill="#15803d", anchor="mm")

    qr_img = Image.open(plain).convert("RGB")
    target = 720
    qr_img = qr_img.resize((target, target), Image.NEAREST)
    img.paste(qr_img, ((W - target) // 2, 232))

    d.text((W // 2, 1000), "六段人生，六段关系", font=small, fill="#52525b", anchor="mm")
    d.text((W // 2, 1042), "在每一次心动与犹豫里，读懂自己的选择。", font=small, fill="#52525b", anchor="mm")
    d.line([(120, 1112), (W - 120, 1112)], fill="#e4e4e7", width=2)

    # 地址较长时自动缩小字号，避免超出卡片宽度
    size = 22
    while size > 12:
        font = ImageFont.truetype(FONT, size)
        if d.textlength(url, font=font) <= W - 160:
            break
        size -= 1
    d.text((W // 2, 1162), url, font=font, fill="#71717a", anchor="mm")
    d.text((W // 2, 1236), "打开可能需要几秒加载 · 无需下载 · 手机流量或 Wi-Fi 均可", font=tiny, fill="#a1a1aa", anchor="mm")
    img.save(card)
    return plain, card


if __name__ == "__main__":
    if len(sys.argv) < 2:
        print("用法: python scripts/make-qr.py https://example.com/ [输出目录]")
        raise SystemExit(2)
    url = sys.argv[1]
    out = sys.argv[2] if len(sys.argv) > 2 else "artifacts"
    plain, card = make_qr(url, out)
    print(os.path.abspath(plain))
    print(os.path.abspath(card))
