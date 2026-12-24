// 下のページ（商品・催事・リンク集・特定商取引法・404・お支払いの確認）の見た目をトップ（A案・夜の店先）にそろえた件の見張り。
// 2026-12-12 社長承認「進めて」。見た目は sub.css、上の帯と下の看板は scripts/sub_parts.py の1か所から出す。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const exists = (p) => fs.existsSync(path.join(root, p));

function listPages() {
  const out = ['404.html', 'tokushoho.html', 'privacy.html', 'order-complete/index.html', 'links/index.html'];
  for (const dir of ['products', 'events']) {
    out.push(dir + '/index.html');
    for (const d of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
      if (d.isDirectory() && exists(`${dir}/${d.name}/index.html`)) out.push(`${dir}/${d.name}/index.html`);
    }
  }
  return out;
}
const pages = listPages();
const css = read('sub.css');
const version = /SUB_CSS_VERSION = "([^"]+)"/.exec(read('scripts/sub_parts.py'))[1];
const between = (s, a, b) => { const i = s.indexOf(a); const j = s.indexOf(b, i); return i < 0 || j < 0 ? null : s.slice(i, j + b.length); };

test('下のページは全部 sub.css を同じ目印で読み、前の styles.css・app.js は読まない', () => {
  assert.ok(pages.length >= 15, 'ページが少なすぎる: ' + pages.length);
  for (const p of pages) {
    const html = read(p);
    assert.ok(html.includes(`<link rel="stylesheet" href="/sub.css?v=${version}">`), p + ' が sub.css（目印 ' + version + '）を読んでいない');
    assert.ok(!/styles\.css|app\.js/.test(html), p + ' が前の部品を読んでいる');
    assert.ok(!/<style[\s>]/.test(html), p + ' にページごとの見た目（<style>）が残っている');
  }
});

test('上の帯と下の看板は、どの下のページでも一字一句同じ', () => {
  const first = read(pages[0]);
  const hd = between(first, '<header class="hd">', '</header>');
  const ft = between(first, '<footer class="ft">', '</footer>');
  assert.ok(hd && ft);
  for (const p of pages) {
    const html = read(p);
    assert.equal(between(html, '<header class="hd">', '</header>'), hd, p + ' の上の帯が違う');
    assert.equal(between(html, '<footer class="ft">', '</footer>'), ft, p + ' の下の看板が違う');
    assert.ok(html.includes('<main id="main"'), p + ' に本文の入口（#main）が無い');
  }
});

test('上の帯の行き先は、トップページに有る章・トップと同じ文言', () => {
  const top = read('index.html');
  const hd = between(read(pages[0]), '<ul class="nav-pc">', '</ul>');
  const links = [...hd.matchAll(/<a href="\/#([a-z]+)">([^<]+)<\/a>/g)];
  assert.equal(links.length, 7);
  for (const [, id, label] of links) {
    assert.ok(top.includes(`id="${id}"`), 'トップに #' + id + ' が無い');
    assert.ok(top.includes(`<li><a href="#${id}" data-i18n>${label}</a></li>`), 'トップの上の帯と文言が違う: ' + label);
  }
});

test('色・書体の決まり（:root）は top.css と同じ値', () => {
  const rootOf = (s) => /:root\{([^}]+)\}/.exec(s)[1].replace(/\s+/g, ' ').trim();
  assert.equal(rootOf(css), rootOf(read('top.css')));
});

test('字の大きさは16px以上（sub.css に16px未満の指定が無い）', () => {
  for (const m of css.matchAll(/font-size:([^;}]+)/g)) {
    const px = [...m[1].matchAll(/(\d+(?:\.\d+)?)px/g)].map((x) => +x[1]);
    assert.ok(px.length > 0, '単位が px でない字の大きさ: ' + m[0]);
    assert.ok(Math.min(...px) >= 16, '16px未満: ' + m[0]);
  }
});

test('部品の名前に広告ブロックに消される言葉（ad・ads・banner・sponsor・promo）を使わない', () => {
  const bad = /(^|[-_])(ad|ads|advert\w*|banner|sponsor\w*|promo\w*)([-_]|$)/i;
  const names = new Set([...css.matchAll(/\.([a-zA-Z][\w-]*)/g)].map((m) => m[1]));
  for (const p of pages) for (const m of read(p).matchAll(/class="([^"]+)"/g)) m[1].split(/\s+/).forEach((n) => names.add(n));
  for (const n of names) assert.ok(!bad.test(n), '使えない名前: ' + n);
});

test('下のページの中のリンクは、行き先のファイルが有る', () => {
  for (const p of pages) {
    for (const m of read(p).matchAll(/(?:href|src)="(\/[^"#?]*)/g)) {
      const t = m[1].endsWith('/') ? m[1] + 'index.html' : m[1];
      assert.ok(exists(t.slice(1)), p + ' のリンク切れ: ' + m[1]);
    }
  }
});

test('新しく書かない言葉（手作り・手包み・無添加・不使用）を、今回足した部品に書いていない', () => {
  // 商品の説明文（台帳 scripts/generate_product_lps.py の中身）はこの見張りの外。今回は見た目だけで、文言は変えていない。
  const words = ['手作り', '手包み', '無添加', '不使用'];
  for (const p of ['sub.css', 'scripts/sub_parts.py', '404.html', 'tokushoho.html', 'order-complete/index.html', 'links/index.html', 'events/index.html', 'products/index.html']) {
    const s = read(p);
    for (const w of words) assert.ok(!s.includes(w), p + ' に「' + w + '」');
  }
});

test('お支払いの確認ページ：動きの部品（id）と「この画面では注文を確定させない」作りは元のまま', () => {
  const html = read('order-complete/index.html');
  for (const id of ['ocIcon', 'ocTitle', 'ocText', 'ocSub']) assert.ok(html.includes(`id="${id}"`), id);
  assert.ok(html.includes("params.get('redirect_status')"));
  assert.ok(!/fetch\(|XMLHttpRequest|<form/.test(html), 'このページから送信はしない');
  assert.ok(html.includes('<meta name="robots" content="noindex, nofollow">'));
});
