"""ちまき・チャーシューまんは HP では2個入から売る（2026-12-06 社長決定）。

見張ること:
  1. 商品ページ（products/ の中）の台帳の入数・値段が、トップページの注文フォームの行
     （値段の正）と同じであること。
  2. 公開している商品ページ・商品一覧・リンク集に「1個」の値段が残っていないこと。
"""

import importlib.util
import re
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location(
    'product_pages', ROOT / 'scripts' / 'generate_product_lps.py',
)
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)

TWO_PIECE_ITEMS = {'chimaki': 'ちまき', 'charshuman': 'チャーシューまん'}
ROW_RE = re.compile(r'<div class="order-product-row[^"]*\bhas-size\b[^"]*"([^>]*)>')
ATTR_RE = re.compile(r'data-([a-z-]+)="([^"]*)"')


def top_rows(name):
    """トップの注文フォームで、その商品の入数ごとの（入数, 定価, HP価格）。"""
    html = (ROOT / 'index.html').read_text(encoding='utf-8')
    rows = []
    for match in ROW_RE.finditer(html):
        attrs = dict(ATTR_RE.findall(match.group(1)))
        if attrs.get('product-name') != name:
            continue
        multiplier = int(attrs['multiplier'])
        rows.append((
            f"{int(attrs['base-pieces']) * multiplier}個入",
            int(attrs['orig-price']) * multiplier,
            int(attrs['price']) * multiplier,
        ))
    return rows


class TwoPieceProductPagesTest(unittest.TestCase):
    def product(self, slug):
        return next(p for p in pages.PRODUCTS if p['slug'] == slug)

    def test_ledger_matches_top_order_rows(self):
        for slug, name in TWO_PIECE_ITEMS.items():
            with self.subTest(slug=slug):
                rows = top_rows(name)
                self.assertEqual([r[0] for r in rows], ['2個入', '4個入', '6個入'])
                variants = [
                    (v['label'], v['price_original'], v['price_hp'])
                    for v in self.product(slug)['size_variants']
                ]
                self.assertEqual(variants, rows)
                # いちばん上の値段（一覧・リンク集・ページ上部）は2個入
                self.assertEqual(self.product(slug)['price_hp'], rows[0][2])
                self.assertEqual(self.product(slug)['price_original'], rows[0][1])
                self.assertEqual(self.product(slug)['unit_text'], '2個（税込）')

    def test_published_pages_match_ledger(self):
        # 台帳から作り直した中身と、置いてあるページが同じ（直し忘れ・手直しの見張り）
        for slug in TWO_PIECE_ITEMS:
            with self.subTest(slug=slug):
                built = pages.render_product_lp(self.product(slug))
                on_disk = (ROOT / 'products' / slug / 'index.html').read_text(encoding='utf-8')
                self.assertEqual(on_disk, built)
        self.assertEqual(
            (ROOT / 'products' / 'index.html').read_text(encoding='utf-8'),
            pages.render_products_index(),
        )

    def test_no_single_piece_price_left(self):
        for slug in TWO_PIECE_ITEMS:
            with self.subTest(slug=slug):
                html = (ROOT / 'products' / slug / 'index.html').read_text(encoding='utf-8')
                self.assertNotIn('/ 1個（税込）', html)
                self.assertNotIn('¥372', html)
                self.assertNotIn('"price": 372', html)
        listing = (ROOT / 'products' / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('¥372', listing)
        links = (ROOT / 'links' / 'index.html').read_text(encoding='utf-8')
        self.assertNotIn('¥372', links)


if __name__ == '__main__':
    unittest.main()
