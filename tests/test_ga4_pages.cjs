// 訪問者の集計（GA4）を、商品・催事・リンク集のページにも入れた件の見張り（2026-12-24 社長承認「はい、進めて」）。
// 入れるページには全部同じ形で1回だけ入っていること、住所（URL）に決済の番号や合言葉が付くページには入っていないことを確かめる。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');

const counted = ['links/index.html', 'privacy.html'];
for (const dir of ['products', 'events']) {
  counted.push(dir + '/index.html');
  for (const d of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (d.isDirectory()) counted.push(`${dir}/${d.name}/index.html`);
  }
}

// 集計のかたまり（<script>…</script>）を全部取り出す
const gaBlocks = (html) => [...html.matchAll(/<script>((?:(?!<\/script>)[\s\S])*googletagmanager(?:(?!<\/script>)[\s\S])*)<\/script>/g)].map((m) => m[1]);

test('商品・催事・リンク集の全ページに、トップと一字一句同じ集計が1回だけ入っている', () => {
  const top = gaBlocks(read('index.html'));
  assert.equal(top.length, 1);
  assert.ok(counted.length >= 13, 'ページが少なすぎる: ' + counted.length);
  for (const p of counted) assert.deepEqual(gaBlocks(read(p)), top, p + ' の集計がトップと違う');
});

test('作り直しても消えない：3つの道具が、ページの形の数だけ集計を入れている', () => {
  for (const [f, n] of [['generate_product_lps.py', 2], ['generate_event_lps.py', 2], ['generate_links_page.py', 1]]) {
    const src = read('scripts/' + f);
    assert.equal(src.split('</body>').length - 1, n, f + ' のページの形の数が変わった');
    assert.equal(src.split('{GA_TAG}\n</body>').length - 1, n, f + ' に集計の無いページの形がある');
  }
});

test('お支払いの確認・会場払い・領収書には入れない（住所の決済番号や合言葉が Google に渡るため）', () => {
  for (const dir of ['order-complete', 'kaijo-shiharai', 'ryoshusho']) {
    for (const f of fs.readdirSync(path.join(root, dir))) {
      assert.doesNotMatch(read(`${dir}/${f}`), /googletagmanager|google-analytics|gtag\(|G-H5MT5P6XZH/, `${dir}/${f} に集計が入っている`);
    }
  }
});

test('公開中の住所でだけ数える。手元・配信元の別の住所・「見るだけ」の印付きでは、読みにも行かず記録もしない', () => {
  const run = (src, hostname, preview) => {
    const added = [];
    const context = { location: { hostname }, Date,
      document: { querySelector: (sel) => (sel === 'meta[name="aikaro-preview"]' && preview ? {} : null),
        createElement: () => ({}), head: { appendChild: (el) => added.push(el.src) } } };
    context.window = context;
    vm.createContext(context); vm.runInContext(src, context);
    return { added, pushed: context.dataLayer.length };
  };
  for (const p of counted) {
    const [src] = gaBlocks(read(p));
    for (const host of ['localhost', '127.0.0.1', '', 'marhr042425-wq.github.io']) {
      assert.deepEqual(run(src, host, false), { added: [], pushed: 0 }, p + ' が ' + host + ' で数えている');
    }
    assert.deepEqual(run(src, 'aikaro.jp', true), { added: [], pushed: 0 }, p + ' が確認用の印で数えている');
    for (const host of ['aikaro.jp', 'www.aikaro.jp']) {
      const live = run(src, host, false);
      assert.deepEqual(live.added, ['https://www.googletagmanager.com/gtag/js?id=G-H5MT5P6XZH'], p);
      assert.equal(live.pushed, 2, p);
    }
  }
});
