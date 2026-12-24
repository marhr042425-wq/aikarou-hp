#!/usr/bin/env python3
"""下のページ（商品・催事・リンク集）で共通に使う部品。

トップページ（A案・夜の店先）と同じ上の帯・下の看板を、どの下のページにも同じ形で出す。
見た目は /sub.css（色・書体・間隔はトップの top.css に合わせてある）。

sub.css を直したら、下の SUB_CSS_VERSION の目印を上げて、3つの道具で作り直す:
  python3 scripts/generate_product_lps.py
  python3 scripts/generate_event_lps.py
  python3 scripts/generate_links_page.py
手で書いている 404.html・tokushoho.html・privacy.html・order-complete/・kaijo-shiharai/・ryoshusho/ の
目印と下の看板（特定商取引法・プライバシーポリシーへのリンク）も同じにそろえる
（tests/test_subpages.cjs が見張っている）。
"""

import re
from pathlib import Path

SUB_CSS_VERSION = "20261224a"
_IMAGES = Path(__file__).resolve().parent.parent / "images"


def small_image(image):
    """小さく出す写真（リンク集の64px角など）用に、同じ写真のいちばん軽い版（images/名前-幅.webp）の場所を返す。
    軽い版が無い写真は、元の写真の場所をそのまま返す。"""
    stem = Path(image).stem
    found = []
    for f in _IMAGES.glob(f"{stem}-*.webp"):
        m = re.fullmatch(re.escape(stem) + r"-(\d+)\.webp", f.name)
        if m:
            found.append((int(m.group(1)), f.name))
    return f"/images/{min(found)[1]}" if found else image

# <head> の中に入れる行（見た目の読み込み）
HEAD_LINKS = f"""<meta name="theme-color" content="#0D0D0F">
<link rel="preload" href="/fonts/smb1-800.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/sub.css?v={SUB_CSS_VERSION}">"""

# 上の帯の行き先（トップページの章。文言はトップの上の帯と同じ）
NAV = [
    ("/#about", "壱", "愛華楼について"),
    ("/#menu", "参", "メニュー"),
    ("/#orderform", "肆", "注文する"),
    ("/#cooking", "伍", "温め方"),
    ("/#schedule", "陸", "催事スケジュール"),
    ("/#order", "漆", "ご注文方法"),
    ("/#contact", "捌", "お問い合わせ"),
]

ARROW = '<svg class="ar" viewBox="0 0 22 10" aria-hidden="true"><path d="M0 8h20l-7-7"/></svg>'


def header_html():
    """上の帯（屋号＋トップの各章へのリンク）。スマホ・タブレットは「メニュー」を押して開く。"""
    pc = "\n".join(f'        <li><a href="{href}">{label}</a></li>' for href, _k, label in NAV)
    sp = "\n".join(
        f'        <li><a href="{href}"><span class="mn-k" aria-hidden="true">{k}</span>{label}</a></li>'
        for href, k, label in NAV
    )
    return f"""<a class="skip" href="#main">本文へ</a>
<header class="hd">
  <div class="hd-in">
    <a href="/" class="brand">愛華楼</a>
    <nav class="hd-nav" aria-label="メインメニュー">
      <ul class="nav-pc">
{pc}
      </ul>
      <details class="mnav">
        <summary><span class="mn-ch" aria-hidden="true">華</span>メニュー</summary>
        <ul>
{sp}
        </ul>
      </details>
    </nav>
  </div>
</header>"""


def footer_html():
    """下の看板（トップのフッターと対になる小さい版）。"""
    return """<footer class="ft">
  <a class="ft-brand" href="/"><span class="pre">本格中華</span><span class="name">愛華楼</span></a>
  <p class="ft-links"><a href="/tokushoho.html">特定商取引法に基づく表記</a><a href="/privacy.html">プライバシーポリシー</a></p>
  <p class="ft-copy">© 本格中華 愛華楼 ｜ <a href="/">aikaro.jp</a></p>
</footer>"""


# 訪問者の集計（Google Analytics 4）。</body> の直前に入れる。中身はトップ（index.html）の末尾と一字一句同じ。
# 手元で開いた時（aikaro.jp 以外）と「見るだけ」の印（aikaro-preview）付きのページでは読み込まない＝数えない。
# 【入れないページ】order-complete・kaijo-shiharai・ryoshusho は、住所（URL）に決済の番号や合言葉が付き、
# 読み込むと Google に渡ってしまうので、絶対に入れない（tests/test_ga4_pages.cjs が見張っている）。
GA_TAG = """<!-- Google Analytics (GA4)。手元・確認用ページでは数えない。出どころは scripts/sub_parts.py の GA_TAG -->
<script>
  window.dataLayer = window.dataLayer || [];
  function gtag(){dataLayer.push(arguments);}
  if (['aikaro.jp', 'www.aikaro.jp'].indexOf(location.hostname) !== -1 && !document.querySelector('meta[name="aikaro-preview"]')) {
    var gaScript = document.createElement('script');
    gaScript.async = true;
    gaScript.src = 'https://www.googletagmanager.com/gtag/js?id=G-H5MT5P6XZH';
    document.head.appendChild(gaScript);
    gtag('js', new Date());
    gtag('config', 'G-H5MT5P6XZH');
  }
</script>"""
