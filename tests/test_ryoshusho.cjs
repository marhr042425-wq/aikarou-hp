// 電子領収書（2026-12-18 下書き）の見張り。
//   ・領収書の紙の部分は、紙の型（~/Documents/業務/チラシ・販促物/愛華楼_領収書/receipt.html）と同じ中身・同じ形
//     （写し＝tests/fixtures/receipt_paper_body.html・receipt_paper_style.css。型を直したら写しも直す）
//   ・合図は # の後ろからだけ読む／本番の催事アプリへ行くのは aikaro.jp で開いた時だけ／字は textContent で入れる
//   ・検索に出さない・よそへ合図を渡さない（noindex・no-referrer）
//   ・トップの完了画面の入口：合図がある時だけ出る。形の違う合図では出ない
//   ・PayPay の戻り先（/order-complete/）：覚えた合図がある時だけ出る
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const page = read('ryoshusho/index.html');
const js = read('ryoshusho/ryoshusho.js');
const css = read('ryoshusho/ryoshusho.css');
const paperBody = read('tests/fixtures/receipt_paper_body.html');
const paperStyle = read('tests/fixtures/receipt_paper_style.css');
const norm = s => s.replace(/<!--[\s\S]*?-->/g, '').replace(/\s+/g, ' ').trim();

test('紙の部分は紙の型の <body> と同じ（足したのは「再発行」の空の箱だけ）', () => {
  const a = page.indexOf('<div class="rc-sheet" id="rcSheet">');
  const b = page.indexOf('<!-- ↑ ここまで紙の型と同じ -->');
  assert.ok(a > 0 && b > a);
  const sheet = page.slice(a + '<div class="rc-sheet" id="rcSheet">'.length, b)
    .replace('<span id="reissue"></span>', '');
  assert.equal(norm(sheet), norm(paperBody));
});

test('紙の部分の見た目は紙の型の <style> と同じ（.rc-sheet の中に頭を付けただけ）', () => {
  const flat = s => s.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
  const cssFlat = flat(css);
  const decl = body => body.split(';').map(x => x.trim()).filter(Boolean).join(';');
  const rules = [...flat(paperStyle).matchAll(/([^{}]+)\{([^{}]*)\}/g)];
  assert.ok(rules.length >= 25, '型の決まりが読めていない');
  for (const [, selRaw, body] of rules) {
    const sel = selRaw.trim();
    let want;
    if (sel === '@page') want = '@page';
    else if (sel === 'body') want = '.rc-sheet';
    else if (sel === '*') want = '.rc-sheet,.rc-sheet *';
    else want = sel.split(',').map(x => '.rc-sheet ' + x.trim()).join(',');
    const found = [...cssFlat.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
      .some(([, s, b]) => s.replace(/\s/g, '') === want.replace(/\s/g, '')
        && decl(b).replace(/\s/g, '') === decl(body).replace(/\s/g, ''));
    assert.ok(found, `型の「${sel}」の決まりが同じ形で無い`);
  }
});

test('検索に出さない・よそへ合図を渡さない', () => {
  assert.match(page, /<meta name="robots" content="noindex, nofollow">/);
  assert.match(page, /<meta name="referrer" content="no-referrer">/);
  const sitemap = read('sitemap.xml');
  assert.ok(!sitemap.includes('ryoshusho'));
});

test('合図は # の後ろからだけ・本番の催事アプリは aikaro.jp の時だけ・字は textContent', () => {
  assert.match(js, /window\.location\.hash/);
  assert.ok(!/location\.search/.test(js), '合図を ? の後ろから読まない');
  assert.match(js, /var PROD_HOSTS = \['aikaro\.jp', 'www\.aikaro\.jp'\];/);
  assert.match(js, /isProd \? 'https:\/\/akira042425-1\.onrender\.com' : window\.location\.origin/);
  assert.ok(!/innerHTML|insertAdjacentHTML|document\.write|outerHTML/.test(js), 'HTML として字を入れない');
  assert.ok(!/localStorage|sessionStorage/.test(js), 'このページは合図を端末に残さない');
});

test('印刷は領収書だけ（入力の画面・上下の帯は出さない）', () => {
  assert.match(css, /@page \{ size: A4; margin: 14mm 15mm; \}/);
  assert.match(css, /@media print\{[\s\S]*\.hd,\.ft,\.skip,\.rs-card\{display:none !important\}/);
});

test('印刷しても紙の型の色のまま（sub.css の「印刷は黒字・地の色なし」を紙の部分だけ戻す）・表の見出しは紙と同じ真ん中', () => {
  const flat = css.replace(/\/\*[\s\S]*?\*\//g, '').replace(/\s+/g, ' ');
  const print = flat.slice(flat.indexOf('@media print{'));
  assert.match(print, /\.rc-sheet\{color:#2c3542 !important\}/);
  assert.match(print, /\.rc-sheet \*\{color:inherit !important\}/);
  assert.match(print, /\.rc-sheet \.amount-label,\.rc-sheet \.tax-note\{color:#5a6675 !important\}/);
  assert.match(print, /\.rc-sheet \.amount-box\{background:#f4f7fa !important\}/);
  assert.match(print, /\.rc-sheet th\{background:#eef2f6 !important\}/);
  assert.match(print, /\.rc-sheet \.sums tr:last-child td\{background:#eef2f6 !important\}/);
  // 紙の型に無い色を足していない（印刷の決まりに出てくる色は、型の <style> にある色だけ）
  const paperColors = new Set(paperStyle.match(/#[0-9a-f]{3,6}\b/gi).map(c => c.toLowerCase()));
  for (const c of print.match(/#[0-9a-f]{3,6}\b/gi)) assert.ok(paperColors.has(c.toLowerCase()) || c.toLowerCase() === '#fff', c);
  // text-align:left だと th の「品名」が左に寄る（紙は真ん中）
  assert.match(flat, /\.rc-sheet\{width:210mm;[^}]*text-align:start\}/);
  assert.ok(!/\.rc-sheet\{[^}]*text-align:left/.test(flat));
});

// トップの完了画面の入口（top.js の該当部分だけを取り出して動かす）
function topHarness() {
  const source = read('top.js');
  const a = source.indexOf('  // ── 電子領収書の入口（2026-12-18 下書き）');
  const b = source.indexOf('  function showOrderCompletePending(');
  assert.ok(a > 0 && b > a);
  const els = {};
  const el = id => (els[id] = els[id] || { id, style: { display: 'none' }, href: '', textContent: '' });
  const store = {};
  const ctx = {
    document: { getElementById: el },
    sessionStorage: { setItem: (k, v) => { store[k] = v; }, removeItem: k => { delete store[k]; } },
    Date,
    JSON,
  };
  vm.createContext(ctx);
  vm.runInContext(source.slice(a, b) + '\nthis.api = { showReceiptEntry, rememberReceiptToken, get t() { return pendingReceiptToken; } };', ctx);
  return { api: ctx.api, els, store };
}

test('トップの完了画面：合図がある時だけ入口が出て、行き先は /ryoshusho/#t=…', () => {
  const h = topHarness();
  const t = 'A'.repeat(43);
  h.api.showReceiptEntry(t, '宛名を入れて、その場で発行・保存できます。');
  assert.equal(h.els.orderCompleteReceipt.style.display, '');
  assert.equal(h.els.orderCompleteReceiptLink.href, '/ryoshusho/#t=' + t);
  assert.equal(h.els.orderCompleteReceiptNote.textContent, '宛名を入れて、その場で発行・保存できます。');
  for (const bad of [undefined, '', 'short', 'x'.repeat(43) + '"><script>', 'a b'.repeat(20)]) {
    h.api.showReceiptEntry(bad, 'x');
    assert.equal(h.els.orderCompleteReceipt.style.display, 'none', String(bad));
  }
});

test('カード：決済の準備で届いた合図をこのタブに覚える／届かなければ消す', () => {
  const h = topHarness();
  const t = 'b'.repeat(43);
  h.api.rememberReceiptToken(t);
  assert.equal(h.api.t, t);
  assert.equal(JSON.parse(h.store.aikaroReceipt).t, t);
  h.api.rememberReceiptToken(undefined);
  assert.equal(h.api.t, '');
  assert.ok(!('aikaroReceipt' in h.store));
});

test('トップ：入口の箱ははじめ隠れている・閉じると隠す・振込は入金後の一文', () => {
  const html = read('index.html');
  assert.match(html, /<div class="done-line done-rcpt" id="orderCompleteReceipt" style="display:none">/);
  const source = read('top.js');
  assert.match(source, /const receiptBox = document\.getElementById\('orderCompleteReceipt'\);\n    if \(receiptBox\) receiptBox\.style\.display = 'none';/);
  assert.match(source, /銀行振込のご注文は、ご入金の確認後に発行できます。/);
  assert.match(source, /rememberReceiptToken\(data\.receipt_token\);/);
});

function ocHarness(status, saved) {
  const html = read('order-complete/index.html');
  const script = html.slice(html.lastIndexOf('<script>') + 8, html.lastIndexOf('</script>'));
  const els = {};
  const el = id => (els[id] = els[id] || { id, hidden: id === 'ocReceipt', href: '', className: '', textContent: '', innerHTML: '' });
  const ctx = {
    window: { location: { search: status ? '?redirect_status=' + status : '' } },
    URLSearchParams,
    document: { getElementById: el },
    sessionStorage: { getItem: k => (k === 'aikaroReceipt' && saved ? JSON.stringify(saved) : null) },
    Date, JSON,
  };
  vm.createContext(ctx);
  vm.runInContext(script, ctx);
  return els;
}

test('PayPay の戻り先：覚えた合図がある時だけ入口が出る（古い物・形の違う物・失敗のときは出ない）', () => {
  const t = 'C'.repeat(43);
  let els = ocHarness('succeeded', { t, at: Date.now() });
  assert.equal(els.ocReceipt.hidden, false);
  assert.equal(els.ocReceiptLink.href, '/ryoshusho/#t=' + t);
  els = ocHarness('succeeded', { t, at: Date.now() - 2 * 24 * 3600 * 1000 });
  assert.equal(els.ocReceipt ? els.ocReceipt.hidden : true, true);
  els = ocHarness('succeeded', { t: 'bad', at: Date.now() });
  assert.equal(els.ocReceipt ? els.ocReceipt.hidden : true, true);
  els = ocHarness('failed', { t, at: Date.now() });
  assert.equal(els.ocReceipt ? els.ocReceipt.hidden : true, true);
  els = ocHarness('succeeded', null);
  assert.equal(els.ocReceipt ? els.ocReceipt.hidden : true, true);
});
