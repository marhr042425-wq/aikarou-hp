#!/usr/bin/env python3
"""催事LP自動生成スクリプト

催事システム（Render）の公開APIから催事一覧を取得し、
催事ごとの個別LP（aikaro.jp/events/{id}/index.html）と
催事一覧ページ（aikaro.jp/events/index.html）を生成する。

毎日ローカルルーチンから実行され、git commit & push で GitHub Pages に反映される。

実行: python3 scripts/generate_event_lps.py
"""

import json
import os
import re
import shutil
import sys
import urllib.request
from datetime import date, datetime
from html import escape
from pathlib import Path

API_URL = "https://akira042425-1.onrender.com/events/api/public/schedule"
ROOT = Path(__file__).resolve().parent.parent
EVENTS_DIR = ROOT / "events"

# 上の帯・下の看板・見た目の読み込みは、下のページ共通の部品（scripts/sub_parts.py）から
sys.path.insert(0, str(Path(__file__).resolve().parent))
from sub_parts import ARROW, GA_TAG, HEAD_LINKS, header_html, footer_html  # noqa: E402

WEEKDAY_JA = ["月", "火", "水", "木", "金", "土", "日"]


def clean_display_name(s):
    """顧客向け表示用に店舗名をクレンジング。
    社内運用上の担当者プレフィックスや付帯情報を除去する。
    例:
      '(高)イオン東浦'        → 'イオン東浦'
      '(浦)イオン徳島(楽市)'  → 'イオン徳島'
      '(高)MEGAドン・キホーテ浜松可美' → 'MEGAドン・キホーテ浜松可美'
    全角カッコ（）にも対応。
    """
    if not s:
        return s
    prev = None
    while prev != s:
        prev = s
        s = re.sub(r'^\s*[\(（][^)）]*[\)）]\s*', '', s)
        s = re.sub(r'\s*[\(（][^)）]*[\)）]\s*$', '', s)
    return s.strip()


TBD_MARKERS = ("調整中", "未定", "TBD", "tbd", "未確定")


def is_venue_decided(event):
    """店舗が確定済みかどうか。venueやnameに「調整中/未定」等が含まれていれば未確定扱い。
    確定したら次回ルーチンで自動的に掲載される（手動更新不要）。
    """
    raw = (event.get("venue") or "") + " " + (event.get("name") or "")
    return not any(m in raw for m in TBD_MARKERS)


def fetch_events():
    """公開APIから催事一覧を取得"""
    with urllib.request.urlopen(API_URL, timeout=30) as r:
        return json.loads(r.read().decode("utf-8"))


def fmt_date_range(start_str, end_str):
    """日付を「5月8日(金)〜5月12日(火)」形式に整形"""
    try:
        s = datetime.strptime(start_str, "%Y-%m-%d").date()
        e = datetime.strptime(end_str, "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return f"{start_str} 〜 {end_str}"
    s_str = f"{s.month}月{s.day}日({WEEKDAY_JA[s.weekday()]})"
    if s == e:
        return s_str
    if s.month == e.month:
        e_str = f"{e.day}日({WEEKDAY_JA[e.weekday()]})"
    else:
        e_str = f"{e.month}月{e.day}日({WEEKDAY_JA[e.weekday()]})"
    return f"{s_str} 〜 {e_str}"


def is_active(event):
    """催事が現在も予定/開催中か判定（end_date >= today）"""
    try:
        end = datetime.strptime(event.get("end", ""), "%Y-%m-%d").date()
    except ValueError:
        return False
    return end >= date.today()


EVENT_IMAGES = [
    "https://aikaro.jp/images/event-booth.jpg",
    "https://aikaro.jp/images/nikushyumai.jpg",
    "https://aikaro.jp/images/ebi-shumai.jpg",
    "https://aikaro.jp/images/yakishoronpo2.jpg",
]

PREFECTURE_RE = re.compile(r'^(東京都|北海道|(?:京都|大阪)府|.{2,3}?県)')


def build_postal_address(address):
    """住所文字列を schema.org PostalAddress に変換。
    例: '福岡県福岡市中央区天神2丁目11番3号'
      → addressRegion='福岡県', streetAddress='福岡市中央区天神2丁目11番3号'
    APIに住所が無い催事は国のみ（住所を推測で埋めない）。
    """
    postal = {"@type": "PostalAddress"}
    address = (address or "").strip()
    if address:
        m = PREFECTURE_RE.match(address)
        if m:
            postal["addressRegion"] = m.group(1)
            postal["streetAddress"] = address[m.end():].strip()
        else:
            postal["streetAddress"] = address
    postal["addressCountry"] = "JP"
    return postal


def render_event_lp(event):
    """1催事のLP HTML を生成"""
    eid = event.get("id", "")
    raw_name = event.get("name", "")
    raw_venue = event.get("venue", "") or raw_name
    name = clean_display_name(raw_name)
    venue = clean_display_name(raw_venue)
    address = event.get("address", "")
    area = event.get("area", "")
    start = event.get("start", "")
    end = event.get("end", "")

    title = f"{venue}｜愛華楼 催事出店"
    description = f"{fmt_date_range(start, end)} に {venue} で愛華楼が出店します。本格点心（肉焼売・海老焼売・ニラまんじゅう）の販売・実演をお楽しみください。"
    canonical = f"https://aikaro.jp/events/{eid}/"
    map_query = address or venue
    map_url = f"https://www.google.com/maps/search/?api=1&query={escape(map_query)}"

    # JSON-LD Event schema
    aikaro_org = {
        "@type": "Organization",
        "name": "本格中華 愛華楼",
        "url": "https://aikaro.jp/",
    }
    schema = {
        "@context": "https://schema.org",
        "@type": "Event",
        "name": f"愛華楼 出店：{venue}",
        "description": description,
        "startDate": start,
        "endDate": end,
        "eventStatus": "https://schema.org/EventScheduled",
        "eventAttendanceMode": "https://schema.org/OfflineEventAttendanceMode",
        "image": EVENT_IMAGES,
        "location": {
            "@type": "Place",
            "name": venue,
            "address": build_postal_address(address),
        },
        "performer": aikaro_org,
        "organizer": aikaro_org,
        # 会場での実演販売は入場無料（商品代金は別）
        "offers": {
            "@type": "Offer",
            "url": canonical,
            "price": "0",
            "priceCurrency": "JPY",
            "availability": "https://schema.org/InStock",
        },
        "url": canonical,
    }

    # HTML内でもJSONの文字列値がそのまま保たれるよう、区切り記号を表記する。
    schema_json = (json.dumps(schema, ensure_ascii=False, indent=2)
                   .replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026'))

    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>{escape(title)}</title>
<meta name="description" content="{escape(description)}">
<link rel="canonical" href="{canonical}">
<meta property="og:title" content="{escape(title)}">
<meta property="og:description" content="{escape(description)}">
<meta property="og:url" content="{canonical}">
<meta property="og:type" content="website">
<meta property="og:locale" content="ja_JP">
<meta property="og:image" content="https://aikaro.jp/images/event-booth.jpg">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="{escape(title)}">
<meta name="twitter:description" content="{escape(description)}">
<script type="application/ld+json">
{schema_json}
</script>
{HEAD_LINKS}
</head>
<body>
{header_html()}

<main id="main" class="event-lp">
<div class="event-hero">
  <p class="breadcrumb"><a href="/">愛華楼トップ</a> ＞ <a href="/events/">催事一覧</a> ＞ 出店情報</p>
  <h1>{escape(venue)}</h1>
  <p class="event-period">{escape(fmt_date_range(start, end))}</p>
  {f'<span class="event-area">{escape(area)}エリア</span>' if area else ''}
</div>

<div class="event-body">
  <section class="event-section">
    <h2>出店情報</h2>
    <table class="event-info-table">
      <tr><th>催事名</th><td>{escape(name)}</td></tr>
      <tr><th>会場</th><td>{escape(venue)}</td></tr>
      {f'<tr><th>住所</th><td>{escape(address)}</td></tr>' if address else ''}
      <tr><th>期間</th><td>{escape(fmt_date_range(start, end))}</td></tr>
      {f'<tr><th>エリア</th><td>{escape(area)}</td></tr>' if area else ''}
    </table>
    <a class="event-map-btn" href="{map_url}" target="_blank" rel="noopener">地図で見る{ARROW}</a>
  </section>

  <section class="event-section">
    <h2>当日の販売商品</h2>
    <p class="event-note">本格点心を実演販売いたします。商品ラインナップは催事により異なる場合があります。</p>
    <div class="event-products">
      <div class="event-product">
        <img src="/images/nikushyumai.jpg" alt="肉焼売" loading="lazy">
        <div class="name">肉焼売</div>
      </div>
      <div class="event-product">
        <img src="/images/ebi-shumai.jpg" alt="海老焼売" loading="lazy">
        <div class="name">海老焼売</div>
      </div>
      <div class="event-product">
        <img src="/images/niraniku.jpg" alt="肉にら饅頭" loading="lazy">
        <div class="name">肉にら饅頭</div>
      </div>
      <div class="event-product">
        <img src="/images/yakishoronpo2.jpg" alt="焼き小籠包" loading="lazy">
        <div class="name">焼き小籠包</div>
      </div>
    </div>
  </section>

  <section class="event-cta">
    <h3>会場に行けない方も</h3>
    <p>通販・LINE注文で全国お届けいたします<br>（催事リピーターはHP注文で5%OFF）</p>
    <div class="event-cta-btns">
      <a class="event-cta-btn shop" href="/#orderform">通販で注文</a>
      <a class="event-cta-btn line" href="https://lin.ee/wbAZif6" target="_blank" rel="noopener">LINEで注文</a>
      <a class="event-cta-btn hp" href="/">愛華楼トップへ</a>
    </div>
  </section>
</div>
</main>

{footer_html()}
{GA_TAG}
</body>
</html>
"""


def render_events_index(events):
    """催事一覧ページのHTML"""
    cards_html = []
    for ev in events:
        eid = ev.get("id", "")
        venue = clean_display_name(ev.get("venue", "") or ev.get("name", ""))
        area = ev.get("area", "")
        period = fmt_date_range(ev.get("start", ""), ev.get("end", ""))
        cards_html.append(f"""
      <a class="ev-card" href="/events/{eid}/">
        <div class="ev-card-period">{escape(period)}</div>
        <div class="ev-card-venue">{escape(venue)}</div>
        {f'<div class="ev-card-area">{escape(area)}エリア</div>' if area else ''}
        {ARROW}
      </a>""")

    if not cards_html:
        cards_html.append('<p class="events-none">現在予定されている催事はありません。最新情報は <a href="/">トップページ</a> または LINE でお知らせいたします。</p>')

    cards_block = "\n".join(cards_html)
    return f"""<!DOCTYPE html>
<html lang="ja">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>催事スケジュール｜本格中華 愛華楼</title>
<meta name="description" content="本格中華 愛華楼の催事出店スケジュール。各百貨店・スーパー・イオンモール等での実演販売情報をお知らせします。">
<link rel="canonical" href="https://aikaro.jp/events/">
<meta property="og:title" content="催事スケジュール｜本格中華 愛華楼">
<meta property="og:description" content="愛華楼の催事出店スケジュール一覧。お近くの会場で実演販売中の本格点心をお楽しみください。">
<meta property="og:url" content="https://aikaro.jp/events/">
<meta property="og:type" content="website">
<meta property="og:image" content="https://aikaro.jp/images/event-booth.jpg">
{HEAD_LINKS}
</head>
<body>
{header_html()}

<main id="main" class="events-index">
<div class="events-hero">
  <p class="breadcrumb"><a href="/">愛華楼トップ</a> ＞ 催事一覧</p>
  <h1>催事スケジュール</h1>
  <p>各会場での実演販売情報</p>
</div>
<div class="events-list">
{cards_block}
</div>
</main>

{footer_html()}
{GA_TAG}
</body>
</html>
"""


def generate(events):
    """催事LPと一覧ページを生成。古いディレクトリは削除。
    「店舗調整中」等の未確定催事は除外し、店舗が確定した次回実行で自動公開される。
    """
    EVENTS_DIR.mkdir(exist_ok=True)
    skipped_tbd = [e for e in events if is_active(e) and not is_venue_decided(e)]
    active_events = [e for e in events if is_active(e) and is_venue_decided(e)]
    active_ids = {str(e.get("id")) for e in active_events if e.get("id")}
    if skipped_tbd:
        print(f"  - 店舗未確定のためスキップ: {len(skipped_tbd)}件 "
              f"({', '.join(e.get('name', '?') for e in skipped_tbd)})")

    # 既存ディレクトリのうち、APIに無いものは削除（過去催事の片付け）
    if EVENTS_DIR.exists():
        for d in EVENTS_DIR.iterdir():
            if d.is_dir() and d.name not in active_ids:
                shutil.rmtree(d)
                print(f"  - removed: events/{d.name}/")

    # 各催事のLPを生成
    for ev in active_events:
        eid = str(ev.get("id"))
        if not eid:
            continue
        ev_dir = EVENTS_DIR / eid
        ev_dir.mkdir(exist_ok=True)
        html = render_event_lp(ev)
        (ev_dir / "index.html").write_text(html, encoding="utf-8")
        print(f"  + generated: events/{eid}/ ({ev.get('venue', '')})")

    # 催事一覧ページ
    index_html = render_events_index(active_events)
    (EVENTS_DIR / "index.html").write_text(index_html, encoding="utf-8")
    print(f"  + generated: events/index.html ({len(active_events)} events)")

    return len(active_events)


def main():
    try:
        events = fetch_events()
    except Exception as e:
        print(f"ERROR: API取得失敗: {e}", file=sys.stderr)
        return 1
    print(f"取得した催事: {len(events)}件")
    count = generate(events)
    print(f"✓ 完了: 公開催事 {count}件")
    return 0


if __name__ == "__main__":
    sys.exit(main())
