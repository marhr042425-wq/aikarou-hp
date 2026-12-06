"""焼き小籠包は HP で 4個入・6個入・10個入（2026-12-05 社長決定・12/06 商品ページにも）。

6個・10個は4個の倍数ではないので、トップの注文フォームは「行ごとの実額」
（has-unit-size・data-unit・data-price）で持っている。

見張ること:
  1. 商品ページの台帳の入数・値段が、トップページの注文フォームの行とサイズボタン
     （値段の正）と同じであること。
  2. 置いてある商品ページ・商品一覧が、台帳から作り直した中身と同じであること。
  3. 古い入数（8個・12個）が商品ページ・一覧に残っていないこと。
"""

import importlib.util
import re
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    'product_pages_xlb', ROOT / 'scripts' / 'generate_product_lps.py',
)
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)

SLUG = 'yakishoronpo'
NAME = '焼き小籠包'
ROW_RE = re.compile(r'<div class="order-product-row[^"]*\bhas-unit-size\b[^"]*"([^>]*)>')
ATTR_RE = re.compile(r'data-([a-z-]+)="([^"]*)"')
SIZES_RE = re.compile(r'<div class="sizes"[^>]*aria-label="焼き小籠包のサイズ">(.*?)</div>')
BUTTON_T_RE = re.compile(r'data-t="([^"]*)"')


def top_html():
    return (ROOT / 'index.html').read_text(encoding='utf-8')


def top_rows():
    """トップの注文フォームで、焼き小籠包の入数ごとの（入数, 定価, HP価格）。"""
    rows = []
    for match in ROW_RE.finditer(top_html()):
        attrs = dict(ATTR_RE.findall(match.group(1)))
        if attrs.get('product-name') != NAME:
            continue
        rows.append((attrs['unit'], int(attrs['orig-price']), int(attrs['price'])))
    return rows


def top_size_buttons():
    """トップの商品カードのサイズボタンの表記（例: '4個 ¥855'）。"""
    match = SIZES_RE.search(top_html())
    return BUTTON_T_RE.findall(match.group(1)) if match else []


class XlbProductPageTest(unittest.TestCase):
    def product(self):
        return next(p for p in pages.PRODUCTS if p['slug'] == SLUG)

    def test_ledger_matches_top_order_rows(self):
        rows = top_rows()
        self.assertEqual([r[0] for r in rows], ['4個入', '6個入', '10個入'])
        variants = [
            (v['label'], v['price_original'], v['price_hp'])
            for v in self.product()['size_variants']
        ]
        self.assertEqual(variants, rows)
        # いちばん上の値段（一覧・リンク集・ページ上部）は4個入
        self.assertEqual(self.product()['price_hp'], rows[0][2])
        self.assertEqual(self.product()['price_original'], rows[0][1])
        self.assertEqual(self.product()['unit_text'], '4個（税込）')

    def test_ledger_matches_top_size_buttons(self):
        buttons = [
            f"{v['label'].removesuffix('入')} ¥{v['price_hp']:,}"
            for v in self.product()['size_variants']
        ]
        self.assertEqual(top_size_buttons(), buttons)

    def test_published_pages_match_ledger(self):
        built = pages.render_product_lp(self.product())
        on_disk = (ROOT / 'products' / SLUG / 'index.html').read_text(encoding='utf-8')
        self.assertEqual(on_disk, built)
        self.assertEqual(
            (ROOT / 'products' / 'index.html').read_text(encoding='utf-8'),
            pages.render_products_index(),
        )

    def test_page_shows_all_three_sizes(self):
        html = (ROOT / 'products' / SLUG / 'index.html').read_text(encoding='utf-8')
        for label, price in (('4個入', '¥855'), ('6個入', '¥1,282'), ('10個入', '¥2,137')):
            with self.subTest(label=label):
                self.assertIn(f'<tr><th>{label}</th>', html)
                self.assertIn(f'<span class="pp-variant-hp">{price}</span>', html)
        for price in (855, 1282, 2137):
            self.assertIn(f'"price": {price},', html)

    def test_no_old_pack_sizes_left(self):
        html = (ROOT / 'products' / SLUG / 'index.html').read_text(encoding='utf-8')
        listing = (ROOT / 'products' / 'index.html').read_text(encoding='utf-8')
        for text in (html, listing):
            self.assertNotIn('8個入', text)
            self.assertNotIn('12個入', text)


if __name__ == '__main__':
    unittest.main()
