// プライバシーポリシー（privacy.html）と、そこへのリンク・お支払いの番号を「来た元」として渡さない1行の見張り。
// 2026-12-24 社長承認（AIの一文は入れない）。文章は社長承認の文のまま。直す時は社長に確かめる。
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const LINKS = '<p class="ft-links"><a href="/tokushoho.html">特定商取引法に基づく表記</a><a href="/privacy.html">プライバシーポリシー</a></p>';

const pages = ['index.html', '404.html', 'tokushoho.html', 'privacy.html', 'links/index.html',
  'order-complete/index.html', 'kaijo-shiharai/index.html', 'ryoshusho/index.html'];
for (const dir of ['products', 'events']) {
  pages.push(dir + '/index.html');
  for (const d of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
    if (d.isDirectory()) pages.push(`${dir}/${d.name}/index.html`);
  }
}

test('どのページの下にも、特定商取引法のすぐ隣にプライバシーポリシーへのリンクが1つある', () => {
  for (const p of pages) assert.equal(read(p).split(LINKS).length - 1, 1, p);
  // 自動で作り直すページの元（共通の部品）にも入っている
  assert.ok(read('scripts/sub_parts.py').includes(LINKS));
});

test('プライバシーポリシー：7つの項目と制定日があり、AIの一文と社内向けの書き込みは無い', () => {
  const html = read('privacy.html');
  const main = html.slice(html.indexOf('<main'), html.indexOf('</main>'));
  assert.deepEqual([...main.matchAll(/<h2>(\d)\. /g)].map((m) => m[1]), ['1', '2', '3', '4', '5', '6', '7']);
  assert.match(main, /<p>制定日：20\d\d年\d{1,2}月\d{1,2}日<\/p>/);
  assert.doesNotMatch(main, /AI|人工知能|社内|要確認|案）|TODO|\*\*|\]\(/);
});

test('住所にお支払いの番号や合言葉が付くページは、次のページへ「来た元」を渡さない', () => {
  for (const p of ['order-complete/index.html', 'kaijo-shiharai/index.html', 'ryoshusho/index.html']) {
    const head = read(p).split('</head>')[0];
    assert.equal(head.split('<meta name="referrer" content="no-referrer">').length - 1, 1, p);
    // ページの部品を読み込む前に効くよう、見た目の読み込みより前に置く
    assert.ok(head.indexOf('name="referrer"') < head.indexOf('rel="stylesheet"'), p);
  }
});
