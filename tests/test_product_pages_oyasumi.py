"""角煮バーガーの一時お休み（2026-12-10 社長承認）。

見張ること:
  1. 台帳（scripts/generate_product_lps.py）に "oyasumi" がある品は、商品ページ・商品一覧・リンク集に
     「ただいまお休み中」の札とお知らせの文が出て、商品ページから注文への案内（通販・LINE）が外れる。
  2. 公開しているファイル（products/・links/）が、台帳から作り直した物と同じ（作り直しても札が消えない）。
  3. お休みでない品のページは、札も文も出ず、これまでどおり。
  4. お知らせの文に「機械」「故障」「仕入」を書かない。

再開する時は、台帳の "oyasumi" の1行を消して作り直し、このテストの OYASUMI を空にする。
"""

import importlib.util
import sys
import tempfile
from pathlib import Path
import unittest


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / 'scripts'))
spec = importlib.util.spec_from_file_location(
    'product_pages_oyasumi', ROOT / 'scripts' / 'generate_product_lps.py',
)
pages = importlib.util.module_from_spec(spec)
spec.loader.exec_module(pages)

FUDA = 'ただいまお休み中'
OYASUMI = {
    'kakuni-burger': '角煮バーガーは、ただいま製造の都合によりお休みしております。再開の際はこちらでお知らせいたします。',
}


def product(slug):
    return next(p for p in pages.PRODUCTS if p['slug'] == slug)


class OyasumiProductPagesTest(unittest.TestCase):
    def test_ledger_has_exact_notice(self):
        paused = {p['slug']: p['oyasumi'] for p in pages.PRODUCTS if p.get('oyasumi')}
        self.assertEqual(paused, OYASUMI)
        for text in paused.values():
            for word in ('機械', '故障', '仕入'):
                self.assertNotIn(word, text)

    def test_paused_product_page(self):
        for slug, text in OYASUMI.items():
            with self.subTest(slug=slug):
                html = pages.render_product_lp(product(slug))
                self.assertIn(f'<p class="pp-oyasumi-fuda">{FUDA}</p>', html)
                self.assertIn(f'<p class="pp-oyasumi-tx">{text}</p>', html)
                # 写真・説明・アレルゲンは残す
                self.assertIn(product(slug)['image'], html)
                self.assertIn(product(slug)['description'], html)
                self.assertIn(product(slug)['allergens_full'], html)
                # 注文への案内は外す（ほかの商品への案内は残す）
                self.assertNotIn('通販で注文', html)
                self.assertNotIn('LINEで注文', html)
                # 2026-12-12 下のページの上の帯をトップと同じにした（どのページにも「注文する」の行き先がある）。
                # 見張るのは、この品の本文（<main>）の中に注文への案内が無いこと
                body = html[html.index('<main'):html.index('</main>')]
                self.assertNotIn('/#orderform', body)
                self.assertIn('href="/products/">他の商品</a>', html)
                self.assertIn('"availability": "https://schema.org/OutOfStock"', html)
                self.assertNotIn('InStock', html)

    def test_other_products_unchanged(self):
        for p in pages.PRODUCTS:
            if p['slug'] in OYASUMI:
                continue
            with self.subTest(slug=p['slug']):
                html = pages.render_product_lp(p)
                self.assertNotIn(FUDA, html)
                self.assertNotIn('oyasumi', html)
                self.assertIn('通販で注文', html)
                self.assertIn('LINEで注文', html)
                self.assertNotIn('OutOfStock', html)

    def test_products_index_shows_badge_only_for_paused(self):
        html = pages.render_products_index()
        self.assertEqual(html.count(f'<span class="pi-card-oyasumi">{FUDA}</span>'), len(OYASUMI))
        for slug in OYASUMI:
            name = product(slug)['name']
            self.assertIn(f'<div class="pi-card-name">{name} <span class="pi-card-oyasumi">{FUDA}</span></div>', html)

    def test_published_files_match_generator(self):
        # 公開しているファイルを手で直して台帳を直し忘れると、次に作り直した時に札が消える。その見張り
        with tempfile.TemporaryDirectory() as tmp:
            saved = pages.PRODUCTS_DIR
            pages.PRODUCTS_DIR = Path(tmp)
            try:
                for p in pages.PRODUCTS:
                    out = Path(tmp) / p['slug']
                    out.mkdir()
                    (out / 'index.html').write_text(pages.render_product_lp(p), encoding='utf-8')
                (Path(tmp) / 'index.html').write_text(pages.render_products_index(), encoding='utf-8')
            finally:
                pages.PRODUCTS_DIR = saved
            for slug in OYASUMI:
                self.assertEqual(
                    (ROOT / 'products' / slug / 'index.html').read_text(encoding='utf-8'),
                    (Path(tmp) / slug / 'index.html').read_text(encoding='utf-8'),
                )
            self.assertEqual(
                (ROOT / 'products' / 'index.html').read_text(encoding='utf-8'),
                (Path(tmp) / 'index.html').read_text(encoding='utf-8'),
            )

    def test_links_page_button(self):
        links_spec = importlib.util.spec_from_file_location(
            'links_page_oyasumi', ROOT / 'scripts' / 'generate_links_page.py',
        )
        links = importlib.util.module_from_spec(links_spec)
        links_spec.loader.exec_module(links)
        published = (ROOT / 'links' / 'index.html').read_text(encoding='utf-8')
        for p in pages.PRODUCTS:
            with self.subTest(slug=p['slug']):
                button = links.render_product_button(p)
                self.assertIn(button, published)
                self.assertEqual(FUDA in button, p['slug'] in OYASUMI)


if __name__ == '__main__':
    unittest.main()
