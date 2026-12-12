"""HPの表示を1回でそろえる（保健所に「速やかにそろえる」と約束した件・2026-12-12 社長決定）の見張り。

見張ること:
  1. 全商品の商品ページに「保存方法」がある（冷凍品＝冷凍（−18℃以下）で保存／ザーサイ＝要冷蔵／モンゴル茶＝常温）。
     トップの各カードにも 冷凍／要冷蔵／常温 の札がある。
  2. 製造者：自社3品＝株式会社今津屋（福津市花見が丘）・焼き小籠包＝王府井・ザーサイ＝マニハ食品・モンゴル茶＝芳子のお茶本舗。
     仕入れ4品（ちまき・肉まん・角煮バーガー・チャーシューまん）は「販売者: 株式会社今津屋」だけ。仕入れ先の名前は
     HPに一切載せない（社長決定 2026-12-12）＝公開物全体に仕入れ先の名前が無いことも見張る。
  3. 焼売の蒸し時間はトップも商品ページも 10〜15分。焼き小籠包は電子レンジとフライパンの両方。
     肉まん・ちまき・チャーシューまんは、トップにも商品ページにも 電子レンジと蒸し器の両方。
  4. モンゴル茶の商品ページがあり、商品一覧・リンク集にも載っている。
  5. 裏付けの無い言葉（「横浜中華街で培われた伝統の技」「人気No.1」「冷凍注文可」）が無い。
     角煮バーガーの「じっくりコトコト」は社長判断で残す（消していない）。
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

FROZEN = '冷凍（−18℃以下）で保存'
STORAGE = {
    'yakishoronpo': FROZEN, 'nikushumai': FROZEN, 'ebi-shumai': FROZEN, 'niraniku': FROZEN,
    'chimaki': FROZEN, 'nikuman': FROZEN, 'kakuni-burger': FROZEN, 'charshuman': FROZEN,
    'zasai': '要冷蔵（10℃以下で保存）',
    'mongol-tea': '常温（直射日光・高温多湿を避けて）で保存',
}
IMAZUYA = '製造者: 株式会社今津屋（福岡県福津市花見が丘3-22-20）'
HANBAI = '販売者: 株式会社今津屋'
SHIIRE = ('chimaki', 'nikuman', 'kakuni-burger', 'charshuman')
# 載せない仕入れ先の名前（「飲茶」だけだと料理名の「飲茶」も拾うので、会社名の形で見る）
HIDDEN_NAMES = ('飲茶フーズ', 'ヤムチャフーズ', 'ヤムチャ')
SUPPLIER = {
    'nikushumai': IMAZUYA, 'ebi-shumai': IMAZUYA, 'niraniku': IMAZUYA,
    'chimaki': HANBAI, 'nikuman': HANBAI,
    'kakuni-burger': HANBAI, 'charshuman': HANBAI,
    'mongol-tea': '製造者: 芳子のお茶本舗',
    'yakishoronpo': '製造者: 株式会社 王府井（神奈川県横浜市）',
    'zasai': '製造者: マニハ食品株式会社（群馬県）',
}
TOP_TAG = {'p01': '冷凍', 'p02': '冷凍', 'p03': '冷凍', 'p04': '冷凍', 'p05': '冷凍', 'p06': '冷凍',
           'p07': '冷凍', 'p08': '冷凍', 'p09': '要冷蔵', 'p10': '常温'}


def page(slug):
    return (ROOT / 'products' / slug / 'index.html').read_text(encoding='utf-8')


def top():
    return (ROOT / 'index.html').read_text(encoding='utf-8')


def top_card(card_id):
    html = top()
    i = html.index(f'id="{card_id}"')
    return html[i:html.index('</article>', i)]


def top_cook(ck):
    html = top()
    i = html.index(f'id="{ck}"')
    return re.sub(r'<[^>]+>', '', html[i:html.index('</details>', i)])


class StorageTest(unittest.TestCase):
    def test_every_product_page_has_storage(self):
        self.assertEqual({p['slug'] for p in pages.PRODUCTS}, set(STORAGE))
        for p in pages.PRODUCTS:
            self.assertEqual(p.get('storage'), STORAGE[p['slug']], p['slug'])
            html = page(p['slug'])
            self.assertIn('<h2>保存方法</h2>', html, p['slug'])
            self.assertIn(STORAGE[p['slug']], html, p['slug'])

    def test_generated_pages_match_ledger(self):
        # 台帳から作り直しても、公開しているページと同じ（作り直すと古い表示に戻る事故を防ぐ）
        for p in pages.PRODUCTS:
            self.assertEqual(pages.render_product_lp(p), page(p['slug']), p['slug'])
        self.assertEqual(pages.render_products_index(),
                         (ROOT / 'products' / 'index.html').read_text(encoding='utf-8'))

    def test_top_cards_show_storage(self):
        for card_id, word in TOP_TAG.items():
            self.assertIn(f'<span class="tag tag-cold">{word}</span>', top_card(card_id), card_id)


class SupplierTest(unittest.TestCase):
    def test_supplier_lines(self):
        for slug, line in SUPPLIER.items():
            self.assertIn(f'<p class="pp-supplier-note">{line}</p>', page(slug), slug)
        self.assertIn('花見が丘', IMAZUYA)

    def test_shiire_shows_seller_only(self):
        for slug in SHIIRE:
            html = page(slug)
            self.assertNotIn('製造者', html, slug)
            self.assertNotIn('福津市', html.split('pp-supplier-note', 1)[1].split('</p>', 1)[0], slug)

    def test_mongol_tea_maker_name_only(self):
        html = page('mongol-tea')
        self.assertIn('<h2>製造者</h2>', html)
        self.assertNotIn('横浜', html)
        self.assertNotIn('確認中', html)
        self.assertNotIn('原材料', html)
        self.assertNotIn('アレルゲン', html)

    def test_no_hidden_supplier_name_anywhere(self):
        # 公開物全体（HTML・JS・CSS・元帳）に、載せない仕入れ先の名前が無い
        files = [f for ext in ('*.html', '*.js', '*.css', '*.xml', '*.txt') for f in ROOT.rglob(ext)]
        files.append(ROOT / 'scripts' / 'generate_product_lps.py')
        for f in files:
            if any(part in ('.git', 'node_modules', 'tests') for part in f.relative_to(ROOT).parts):
                continue
            text = f.read_text(encoding='utf-8', errors='ignore')
            for name in HIDDEN_NAMES:
                self.assertNotIn(name, text, f'{f.relative_to(ROOT)}: {name}')


class CookingTest(unittest.TestCase):
    def test_shumai_steam_time(self):
        for slug in ('nikushumai', 'ebi-shumai'):
            self.assertIn('10〜15分蒸す', page(slug))
            self.assertNotIn('10〜12分', page(slug))
        self.assertIn('10〜15分', top_cook('ck3'))
        for card_id in ('p02', 'p03'):
            self.assertIn('凍ったまま10〜15分蒸して', top_card(card_id))

    def test_cooked_shumai_microwave_matches_top(self):
        # 調理済み焼売のレンジ時間はトップの「500Wで1分」が正（社長決定 2026-12-12）
        self.assertIn('500Wで1分', top_cook('ck1'))
        for card_id in ('p02', 'p03'):
            self.assertIn('電子レンジ500Wで1分', top_card(card_id))
        for p in pages.PRODUCTS:
            if p['slug'] not in ('nikushumai', 'ebi-shumai'):
                continue
            self.assertIn('電子レンジ500Wで1分', str(p), p['slug'])
            html = page(p['slug'])
            self.assertIn('電子レンジ500Wで1分', html, p['slug'])
            for old in ('600W', '1分20秒'):
                self.assertNotIn(old, html, p['slug'])
                self.assertNotIn(old, str(p), p['slug'])

    def test_xlb_both_ways(self):
        html = page('yakishoronpo')
        for w in ('電子レンジ', '1分10秒', '2分', 'フライパン', '3〜5分'):
            self.assertIn(w, html, w)
        self.assertIn('1分10秒', top_cook('ck4'))
        self.assertIn('3〜5分', top_cook('ck7'))
        self.assertIn('href="#ck7"', top_card('p01'))

    def test_buns_and_chimaki_both_ways(self):
        both = {'nikuman': ('1分', '10〜15分'), 'charshuman': ('1分', '8〜10分'), 'chimaki': ('1分30秒', '約10分')}
        for slug, (rei, mushi) in both.items():
            html = page(slug)
            self.assertIn('電子レンジの場合', html, slug)
            self.assertIn('蒸し器の場合', html, slug)
            self.assertIn(rei, html, slug)
            self.assertIn(mushi, html, slug)
        ck5, ck6 = top_cook('ck5'), top_cook('ck6')
        for w in ('電子レンジの場合', '1分', '蒸し器の場合', '10〜15分', '8〜10分'):
            self.assertIn(w, ck5, w)
        for w in ('電子レンジの場合', '1分30秒', '蒸し器の場合', '10分'):
            self.assertIn(w, ck6, w)


class MongolTeaTest(unittest.TestCase):
    def test_page_and_lists(self):
        html = page('mongol-tea')
        self.assertIn('<h1>モンゴル茶</h1>', html)
        self.assertIn('1袋30個入', html)
        self.assertNotIn('5%OFF', html)  # 点心ではないので割引の注記は出さない
        self.assertIn('/products/mongol-tea/', (ROOT / 'products' / 'index.html').read_text(encoding='utf-8'))
        self.assertIn('/products/mongol-tea/', (ROOT / 'links' / 'index.html').read_text(encoding='utf-8'))

    def test_prices_match_top_order_rows(self):
        html = top()
        top_prices = [int(m) for m in re.findall(r'data-product-name="モンゴル茶" data-price="(\d+)"', html)]
        mine = [v['price_hp'] for v in next(p for p in pages.PRODUCTS if p['slug'] == 'mongol-tea')['size_variants']]
        self.assertEqual(mine, top_prices)


class WordsTest(unittest.TestCase):
    def test_unsupported_words_are_gone(self):
        files = [ROOT / 'index.html', ROOT / 'i18n.js', ROOT / 'products' / 'index.html', ROOT / 'links' / 'index.html',
                 ROOT / 'scripts' / 'generate_product_lps.py']
        files += [ROOT / 'products' / p['slug'] / 'index.html' for p in pages.PRODUCTS]
        for f in files:
            text = f.read_text(encoding='utf-8')
            for w in ('横浜中華街', '伝統の技', 'No.1', '冷凍注文可'):
                body = text if f.suffix != '.py' else '\n'.join(l for l in text.splitlines() if not l.strip().startswith('#'))
                self.assertNotIn(w, body, f'{f.relative_to(ROOT)}: {w}')

    def test_kakuni_simmer_wording_kept(self):
        # 仕入れ先が実際に煮込んでいる＝そのまま残す（2026-12-12 社長）
        self.assertIn('じっくりコトコト', page('kakuni-burger'))
        self.assertIn('じっくりコトコト', top_card('p07'))


if __name__ == '__main__':
    unittest.main()
