#!/usr/bin/env python3
"""リンク集ページ自動生成スクリプト

aikaro.jp/links/ を商品マスタ (generate_product_lps.PRODUCTS) と
催事API (Render) の最新情報から再生成する。SNSプロフィールリンクに使う。

実行: python3 scripts/generate_links_page.py
"""

import sys
import json
import urllib.request
from datetime import date
from html import escape
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
LINKS_DIR = ROOT / "links"
LINKS_DIR.mkdir(exist_ok=True)

sys.path.insert(0, str(ROOT / "scripts"))
from generate_product_lps import PRODUCTS  # noqa: E402
from generate_event_lps import clean_display_name, is_venue_decided  # noqa: E402
from sub_parts import GA_TAG, HEAD_LINKS, header_html, footer_html, small_image  # noqa: E402

API_URL = "https://akira042425-1.onrender.com/events/api/public/schedule"

def fetch_next_event():
    try:
        req = urllib.request.Request(API_URL, headers={"User-Agent": "aikaro-links-gen"})
        with urllib.request.urlopen(req, timeout=10) as resp:
            data = json.loads(resp.read().decode("utf-8"))
        today = date.today().isoformat()
        upcoming = [e for e in data if e.get("end", "") >= today and is_venue_decided(e)]
        upcoming.sort(key=lambda e: e.get("start", ""))
        return upcoming[0] if upcoming else None
    except Exception as exc:
        print(f"[warn] 催事API取得失敗: {exc}", file=sys.stderr)
        return None


def render_product_button(p):
    price = p.get("price_hp", "")
    unit = p.get("unit_text", "")
    sub_parts = []
    # 一時お休みの品（generate_product_lps.PRODUCTS の "oyasumi"）は、一言目に札を出す
    if p.get("oyasumi"):
        sub_parts.append("ただいまお休み中")
    if p.get("tagline"):
        tag = p["tagline"]
        if len(tag) > 24:
            tag = tag[:24] + "…"
        sub_parts.append(tag)
    if price:
        sub_parts.append(f"¥{price:,}")
    sub = " / ".join(sub_parts) if sub_parts else escape(unit)
    return f"""  <a class="lk-btn" href="/products/{escape(p['slug'])}/">
    <img class="lk-btn-ph" src="{escape(small_image(p['image']))}" alt="" width="64" height="64">
    <div class="lk-btn-text">
      {escape(p['name'])}
      <div class="lk-btn-sub">{escape(sub)}</div>
    </div>
    <div class="lk-btn-arrow">›</div>
  </a>"""


def render_event_button(next_ev):
    if next_ev:
        today = date.today().isoformat()
        is_active = next_ev.get("start", "") <= today <= next_ev.get("end", "")
        prefix = "出店中" if is_active else "次回催事"
        name = clean_display_name(next_ev.get("venue") or next_ev.get("name") or "")
        period = f"{next_ev.get('start','')} 〜 {next_ev.get('end','')}"
        href = f"/events/{next_ev['id']}/" if next_ev.get("id") else "/events/"
        sub = f"{prefix} ・ {period}"
        return f"""  <a class="lk-btn lk-btn-primary" href="{escape(href)}">
    <div class="lk-btn-text">
      {escape(name)}
      <div class="lk-btn-sub">{escape(sub)}</div>
    </div>
    <div class="lk-btn-arrow">›</div>
  </a>
  <a class="lk-btn" href="/events/">
    <div class="lk-btn-text">
      全催事スケジュール
      <div class="lk-btn-sub">今後の出店一覧を見る</div>
    </div>
    <div class="lk-btn-arrow">›</div>
  </a>"""
    return """  <a class="lk-btn lk-btn-primary" href="/events/">
    <div class="lk-btn-text">
      出店スケジュール
      <div class="lk-btn-sub">今後の催事一覧・会場情報</div>
    </div>
    <div class="lk-btn-arrow">›</div>
  </a>"""


def render_page():
    next_ev = fetch_next_event()
    event_btn = render_event_button(next_ev)
    product_btns = "\n".join(render_product_button(p) for p in PRODUCTS)

    all_products_btn = f"""  <a class="lk-btn" href="/products/">
    <div class="lk-btn-text">
      全商品を見る
      <div class="lk-btn-sub">{len(PRODUCTS)}商品の詳細・原材料・アレルゲン</div>
    </div>
    <div class="lk-btn-arrow">›</div>
  </a>"""

    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>リンク集｜本格中華 愛華楼</title>
<meta name="description" content="本格中華 愛華楼の公式リンク集。商品ページ・催事スケジュール・SNSへのリンクをまとめています。">
<link rel="canonical" href="https://aikaro.jp/links/">
<meta property="og:title" content="本格中華 愛華楼 公式リンク集">
<meta property="og:description" content="商品ページ・催事スケジュール・SNSへのリンクをまとめています。">
<meta property="og:url" content="https://aikaro.jp/links/">
<meta property="og:type" content="website">
<meta property="og:image" content="https://aikaro.jp/images/yakishoronpo.jpg">
<meta property="og:locale" content="ja_JP">
<meta name="twitter:card" content="summary_large_image">
{HEAD_LINKS}
</head>
<body>
{header_html()}

<main id="main" class="lk-page">

  <div class="lk-hero">
    <img class="lk-logo" src="/images/yakishoronpo.jpg" alt="本格中華 愛華楼">
    <h1>本格中華 愛華楼</h1>
    <p>全国の催事で本格点心をお届け</p>
  </div>

  <h2 class="lk-section-label">催事スケジュール</h2>

{event_btn}

  <h2 class="lk-section-label">商品ラインナップ</h2>

{all_products_btn}

{product_btns}

  <h2 class="lk-section-label">公式サイト</h2>

  <a class="lk-btn" href="/">
    <div class="lk-btn-text">
      愛華楼 公式ホームページ
      <div class="lk-btn-sub">aikaro.jp</div>
    </div>
    <div class="lk-btn-arrow">›</div>
  </a>

</main>

{footer_html()}
{GA_TAG}
</body>
</html>
"""


def main():
    html = render_page()
    out = LINKS_DIR / "index.html"
    out.write_text(html, encoding="utf-8")
    print(f"[ok] {out.relative_to(ROOT)} ({len(PRODUCTS)} products)")


if __name__ == "__main__":
    main()
