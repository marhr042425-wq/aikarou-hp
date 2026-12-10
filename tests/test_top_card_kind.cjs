// メニューのカードの「生冷凍｜調理済み」の切り替え（2026-12-04 社長承認 案2）の見張り。
//
// 前は、生冷凍と調理済みがある品（肉焼売・海老焼売・肉にら饅頭）のカードに、赤いボタンが2つ（「＋ 生冷凍」「＋ 調理済み」）並び、
// それがカートに入れるボタンだと分かりにくかった。今は：
//   ・「生冷凍｜調理済み」は、サイズと同じ見た目・同じ動きの切り替えボタン（最初は生冷凍）
//   ・赤いボタンは、ほかの品と同じ「＋ カートに追加」の1つだけ。押すと「選んでいる種類×選んでいるサイズ」の行が1つ増える
//   ・切り替えの下に、選んでいる方の違いを1行（温め方の章の言い回しから）
//   ・サイズの下の目安の一文はそのまま
// 本物の index.html のカードと注文フォームの行を、小さな読み取り器で組み立てて、本物の top.js の関数で動かす。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const PAGE = fs.existsSync(path.join(root, 'index-a.html')) ? 'index-a.html' : 'index.html';
const html = fs.readFileSync(path.join(root, PAGE), 'utf8');
const js = fs.readFileSync(path.join(root, 'top.js'), 'utf8');

const KIND_CARDS = { p02: '肉焼売', p03: '海老焼売', p04: '肉にら饅頭' };

// ── 小さな読み取り器（このテストで使う分だけの DOM）──────────────
const VOID = new Set(['img', 'source', 'br', 'wbr', 'input', 'meta', 'link', 'hr']);
const camel = s => s.replace(/-([a-z])/g, (_, c) => c.toUpperCase());
class Text { constructor(t) { this.nodeType = 3; this.nodeValue = t; this.parentNode = null; } get textContent() { return this.nodeValue; } }
class El {
  constructor(tag, attrs) {
    this.nodeType = 1; this.tagName = tag.toUpperCase(); this.attrs = attrs || {}; this.childNodes = []; this.parentNode = null;
    const self = this;
    this.classList = {
      add: c => { const s = self._cls(); s.add(c); self._setCls(s); },
      remove: c => { const s = self._cls(); s.delete(c); self._setCls(s); },
      toggle: (c, on) => { const s = self._cls(); if (on === undefined ? !s.has(c) : on) s.add(c); else s.delete(c); self._setCls(s); },
      contains: c => self._cls().has(c),
    };
    this.dataset = new Proxy({}, {
      get: (_, k) => { for (const [a, v] of Object.entries(self.attrs)) if (a.startsWith('data-') && camel(a.slice(5)) === k) return v; return undefined; },
      set: (_, k, v) => { self.attrs['data-' + k.replace(/[A-Z]/g, c => '-' + c.toLowerCase())] = String(v); return true; },
    });
  }
  _cls() { return new Set((this.attrs.class || '').split(/\s+/).filter(Boolean)); }
  _setCls(s) { this.attrs.class = [...s].join(' '); }
  get className() { return this.attrs.class || ''; }
  set className(v) { this.attrs.class = v; }
  get hidden() { return 'hidden' in this.attrs; }
  set hidden(v) { if (v) this.attrs.hidden = ''; else delete this.attrs.hidden; }
  get id() { return this.attrs.id || ''; }
  getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; }
  setAttribute(k, v) { this.attrs[k] = String(v); }
  hasAttribute(k) { return k in this.attrs; }
  get firstChild() { return this.childNodes[0] || null; }
  get textContent() { return this.childNodes.map(n => n.textContent).join(''); }
  set textContent(v) { this.childNodes = []; if (String(v) !== '') this.appendChild(new Text(String(v))); }
  set innerHTML(v) { this.childNodes = []; for (const n of parse(v)) this.appendChild(n); }
  appendChild(n) { n.parentNode = this; this.childNodes.push(n); return n; }
  insertBefore(n, ref) { n.parentNode = this; const i = this.childNodes.indexOf(ref); this.childNodes.splice(i < 0 ? this.childNodes.length : i, 0, n); return n; }
  focus() { doc.activeElement = this; }
  contains(n) { for (; n; n = n.parentNode) if (n === this) return true; return false; }
  *walk() { for (const c of this.childNodes) if (c.nodeType === 1) { yield c; yield* c.walk(); } }
  matches(sel) { return matchSel(this, sel); }
  querySelectorAll(sel) { return [...this.walk()].filter(e => sel.split(',').some(s => matchSel(e, s.trim()))); }
  querySelector(sel) { return this.querySelectorAll(sel)[0] || null; }
  closest(sel) { for (let e = this; e && e.nodeType === 1; e = e.parentNode) if (matchSel(e, sel)) return e; return null; }
}
// 「.a.b」「tag.a」「.a[data-x="v"]」と、空白でつないだ子孫だけ
function matchOne(e, part) {
  const m = part.match(/^([a-z0-9]*)((?:\.[\w-]+)*)((?:\[[^\]]+\])*)$/i);
  if (!m) throw new Error('読めない選び方: ' + part);
  if (m[1] && e.tagName !== m[1].toUpperCase()) return false;
  for (const c of m[2].split('.').filter(Boolean)) if (!e.classList.contains(c)) return false;
  for (const a of m[3].match(/\[[^\]]+\]/g) || []) {
    const [, k, v] = a.match(/^\[([\w-]+)(?:="([^"]*)")?\]$/);
    if (v === undefined ? !e.hasAttribute(k) : e.getAttribute(k) !== v) return false;
  }
  return true;
}
function matchSel(e, sel) {
  const parts = sel.trim().split(/\s+/);
  if (!matchOne(e, parts.pop())) return false;
  let cur = e.parentNode;
  while (parts.length) {
    while (cur && cur.nodeType === 1 && !matchOne(cur, parts[parts.length - 1])) cur = cur.parentNode;
    if (!cur || cur.nodeType !== 1) return false;
    parts.pop(); cur = cur.parentNode;
  }
  return true;
}
function parse(src) {
  const top = new El('root'); const stack = [top];
  const re = /<!--[\s\S]*?-->|<\/([a-zA-Z0-9]+)\s*>|<([a-zA-Z0-9]+)((?:\s+[^\s=>\/]+(?:="[^"]*")?)*)\s*(\/?)>|([^<]+)/g;
  let m;
  while ((m = re.exec(src))) {
    const cur = stack[stack.length - 1];
    if (m[1]) { while (stack.length > 1 && stack.pop().tagName !== m[1].toUpperCase()); }
    else if (m[2]) {
      const attrs = {};
      for (const a of m[3].matchAll(/([^\s=>\/]+)(?:="([^"]*)")?/g)) attrs[a[1]] = a[2] === undefined ? '' : a[2].replace(/&amp;/g, '&');
      const el = cur.appendChild(new El(m[2].toLowerCase(), attrs));
      if (!m[4] && !VOID.has(m[2].toLowerCase())) stack.push(el);
    } else if (m[5] !== undefined && !m[0].startsWith('<!--')) cur.appendChild(new Text(m[5]));
  }
  return top.childNodes;
}

// ── 本物の top.js から、カードとカートの関数だけを取り出す ──────────────
function fnSrc(name) {
  const m = js.match(new RegExp('\\n  function ' + name + '\\('));
  assert(m, name + ' が top.js に無い');
  return js.slice(m.index + 1, js.indexOf('\n  }\n', m.index + 1) + 5);
}
const constLine = name => { const m = js.match(new RegExp('\\n  (?:const|let) ' + name + ' = [^;]+;')); assert(m, name); return m[0]; };
const FNS = ['getRowMultiplier', 'getRowPrice', 'getRowProductName', 'getRowPieces', 'selectSize', 'selectKind',
  'getRowQty', 'findOrderRow', 'addToOrder', 'findCardAdd', 'getCardSizeIndex', 'getRowLabel', 'renderCard', 'setRowQty',
  'changeCardQty', 'resetOrderForm', 'isRowOyasumi'];

let doc;
function page() {
  const body = new El('body');
  const cardsStart = html.indexOf('<article ');
  const cardsEnd = html.lastIndexOf('</article>') + '</article>'.length;
  const rowsStart = html.indexOf('<div class="pks order-product-list" id="orderRows">');
  const rowsEnd = html.indexOf('<div class="pk-empty" id="orderEmpty">', rowsStart);
  for (const n of parse(html.slice(cardsStart, cardsEnd) + html.slice(rowsStart, rowsEnd) + '</div>')) body.appendChild(n);
  doc = {
    activeElement: null, body,
    querySelectorAll: s => body.querySelectorAll(s), querySelector: s => body.querySelector(s),
    getElementById: id => body.querySelector('[id="' + id + '"]') || { reset() {}, textContent: '' },
    createElement: tag => new El(tag),
  };
  const context = { document: doc, Date, Math, Array, String, parseInt,
    updateTotal() {}, announceCartChange() {}, stopShippingConfetti() {}, hidePointUseBox() {}, updatePaymentOptions() {} };
  vm.createContext(context);
  vm.runInContext([constLine('MAX_ROW_QTY'), constLine('ROW_MISTAP_HOLD_MS'), constLine('lastInputByKeyboard'),
    'let freeShippingCelebrated = false, shippingAddressPending = false;',
    'function updateFloatingCart() { document.querySelectorAll(".card").forEach(renderCard); }',
    ...FNS.map(fnSrc)].join('\n'), context);
  context.updateFloatingCart();
  const card = id => body.querySelector('[id="' + id + '"]');
  const visibleAdd = c => c.querySelectorAll('.kago-row').filter(r => !r.hidden);
  const qtyOf = (name, i) => Number(context.findOrderRow(name, i).querySelector('.order-qty-num').textContent);
  const allQty = () => body.querySelectorAll('.order-product-row').map(r => r.dataset.productName + '#' + r.dataset.sizeIndex + '=' + r.querySelector('.order-qty-num').textContent).filter(s => !s.endsWith('=0'));
  // 押す：onclick に書いてある本物の呼び方で
  const press = btn => vm.runInContext(btn.getAttribute('onclick').replace(/\bthis\b/g, '__btn'), Object.assign(context, { __btn: btn }));
  return { context, body, card, visibleAdd, qtyOf, allQty, press };
}

// ── 部品の形（HTML）──────────────
test('種類がある3品：「生冷凍｜調理済み」はサイズと同じ形の切り替え（role=group・aria-label・aria-pressed、最初は生冷凍）', () => {
  const { card } = page();
  for (const [id, name] of Object.entries(KIND_CARDS)) {
    const c = card(id);
    const group = c.querySelector('.kinds');
    assert(group, id);
    assert.equal(group.getAttribute('role'), 'group');
    assert.equal(group.getAttribute('aria-label'), name + 'の種類');
    const kd = group.querySelectorAll('.kd');
    assert.deepEqual(kd.map(b => b.textContent), ['生冷凍', '調理済み']);
    assert.deepEqual(kd.map(b => b.getAttribute('aria-pressed')), ['true', 'false']);
    assert.deepEqual(kd.map(b => b.classList.contains('on')), [true, false]);
    for (const b of kd) { assert.equal(b.getAttribute('type'), 'button'); assert.equal(b.getAttribute('onclick'), 'selectKind(this)'); }
    // 種類のボタンの順番＝カートに追加の置き場の順番
    assert.deepEqual(c.querySelectorAll('.kago-row').map(r => r.dataset.kago), [name + '【生冷凍】', name + '【調理済み冷凍】']);
    // 赤いボタンは、どれも「＋ カートに追加」。最初に見えているのは生冷凍の1つだけ
    assert.deepEqual(c.querySelectorAll('.kago-btn').map(b => b.textContent), ['＋ カートに追加', '＋ カートに追加']);
    // サイズの目安の一文は残っている
    assert.match(c.querySelector('.sz-hint').textContent, /^4個入：/);
  }
  // HTMLのままでも（動きの前から）、調理済みの置き場は隠してある
  for (const id of Object.keys(KIND_CARDS)) {
    const block = html.slice(html.indexOf('id="' + id + '"'), html.indexOf('</article>', html.indexOf('id="' + id + '"')));
    assert.match(block, /<div class="kago-row" data-kago="[^"]+【調理済み冷凍】" hidden>/);
    assert.doesNotMatch(block, /<div class="kago-row" data-kago="[^"]+【生冷凍】" hidden>/);
    assert.match(block, /<p class="kd-hint">生冷凍：[^<]+<\/p>/);
  }
});

test('種類が1つの品は今までどおり（切り替えなし・赤いボタン1つ）', () => {
  const { body } = page();
  const cards = body.querySelectorAll('.card');
  assert.equal(cards.length, 10);
  for (const c of cards) {
    if (KIND_CARDS[c.id]) continue;
    assert.equal(c.querySelector('.kinds'), null, c.id);
    assert.equal(c.querySelector('.kd-hint'), null, c.id);
    assert.equal(c.querySelectorAll('.kago-row').length, 1, c.id);
    assert.equal(c.querySelector('.kago-row').hidden, false, c.id);
  }
});

test('違いの一文：温め方の章の言い回しから。書かない言葉（手作り・手包み・不使用）は無い', () => {
  const { card } = page();
  const cook = html.slice(html.indexOf('<section class="cook" id="cooking"'), html.indexOf('</section>', html.indexOf('id="cooking"')));
  const cookText = cook.replace(/<[^>]+>/g, '');
  for (const id of Object.keys(KIND_CARDS)) {
    const [nama, rei] = card(id).querySelectorAll('.kd').map(b => b.getAttribute('data-h'));
    assert.match(nama, /^生冷凍：/); assert.match(rei, /^調理済み：/);
    for (const h of [nama, rei]) for (const w of ['手作り', '手包み', '不使用', '無添加']) assert(!h.includes(w), id + ' ' + h);
    assert.equal(card(id).querySelector('.kd-hint').textContent, nama, '最初は生冷凍の一文');
  }
  // 言い回しの出どころ（温め方の章）にある言葉
  for (const w of ['凍ったまま', '15分', '蒸して出来上がり', '蒸し焼き', 'フライパン', '電子レンジ', '500Wで', '1分', '温める']) assert(cookText.includes(w), w);
});

// 肉にら饅頭の調理済みは「油も水も使わず、凍ったまま焼くだけ」（2026-12-04 社長の指示）。
// 火加減・時間は「中火で5〜6分」（2026-12-04 社長の指示で追加。ほかの数字は足さない）。
test('肉にら饅頭の調理済み：焼くだけ（中火5〜6分）の案内がカードと温め方の章にある', () => {
  const { card } = page();
  const rei = card('p04').querySelectorAll('.kd')[1].getAttribute('data-h');
  for (const w of ['調理済み：', '凍ったまま', '油も水も使わず', 'フライパン', '焼くだけ', '電子レンジ500Wで1分']) assert(rei.includes(w), w);
  assert.deepEqual(rei.match(/\d+/g), ['5', '6', '500', '1'], '数字は 中火5〜6分 と レンジ500W・1分 だけ');
  assert(rei.includes('中火5〜6分'), '中火5〜6分');
  // 焼売の調理済みは今までどおり（焼く案内は肉にら饅頭だけ）
  for (const id of ['p02', 'p03']) assert.equal(card(id).querySelectorAll('.kd')[1].getAttribute('data-h'), '調理済み：電子レンジ500Wで1分温める');
  // 温め方の章：「調理済商品の温め方」の中に、調理済みのものだと分かる形で
  const ck1 = html.slice(html.indexOf('id="ck1"'), html.indexOf('</details>', html.indexOf('id="ck1"')));
  const note = (ck1.match(/<p class="ck-note" data-i18n>(※ 肉にら饅頭[^<]*)<\/p>/) || [])[1];
  assert(note, '調理済商品の温め方に、肉にら饅頭の焼き方の一文が無い');
  for (const w of ['（調理済み）', '凍ったまま', '解凍なし', '油も水も使わず', 'フライパン', '両面を焼く']) assert(note.includes(w), w);
  assert.deepEqual(note.match(/\d+/g), ['5', '6'], '数字は 中火5〜6分 だけ');
  assert(note.includes('中火5〜6分'), '中火5〜6分');
  for (const w of ['手作り', '手包み', '不使用', '無添加']) assert(!note.includes(w), w);
  // 生冷凍の焼き方（蒸し焼き）の手順は変えていない
  const ck2 = html.slice(html.indexOf('id="ck2"'), html.indexOf('</details>', html.indexOf('id="ck2"')));
  assert.match(ck2, /フライパンに油を引き/); assert.match(ck2, /フタをして蒸し焼き/);
  assert.doesNotMatch(ck2, /調理済み/);
});

// ── 動き ──────────────
test('種類×サイズの全組み合わせ：押すと注文フォームの正しい行が1つ増える', () => {
  for (const [id, name] of Object.entries(KIND_CARDS)) {
    for (let k = 0; k < 2; k++) {
      for (let s = 0; s < 3; s++) {
        const h = page();
        const c = h.card(id);
        h.press(c.querySelectorAll('.kd')[k]);
        h.press(c.querySelectorAll('.sz')[s]);
        const shown = h.visibleAdd(c);
        assert.equal(shown.length, 1);
        h.press(shown[0].querySelector('.kago-btn'));
        const kindName = name + (k ? '【調理済み冷凍】' : '【生冷凍】');
        assert.deepEqual(h.allQty(), [kindName + '#' + s + '=1'], id + ' 種類' + k + ' サイズ' + s);
        const row = h.context.findOrderRow(kindName, s);
        assert.equal(row.dataset.card, id);
      }
    }
  }
});

test('切り替えると、選んだ組み合わせに合わせて「カートに追加」と「− 数 ＋」を出し分ける', () => {
  const h = page();
  const c = h.card('p02');
  const [nama, rei] = c.querySelectorAll('.kd');
  const sz = c.querySelectorAll('.sz');
  const state = () => {
    const shown = h.visibleAdd(c);
    assert.equal(shown.length, 1, '見えている置き場は1つだけ');
    const btn = shown[0].querySelector('.kago-btn'), stp = shown[0].querySelector('.stp');
    return { kago: shown[0].dataset.kago, add: !btn.hidden, stp: stp && !stp.hidden ? stp.querySelector('.sn b').textContent : null };
  };
  // 生冷凍 8個 を1つ入れる
  h.press(sz[1]); h.press(h.visibleAdd(c)[0].querySelector('.kago-btn'));
  assert.deepEqual(state(), { kago: '肉焼売【生冷凍】', add: false, stp: '1' });
  // 調理済みへ：調理済み 8個 はまだ無い →「カートに追加」
  h.press(rei);
  assert.equal(rei.getAttribute('aria-pressed'), 'true'); assert.equal(nama.getAttribute('aria-pressed'), 'false');
  assert.equal(c.querySelector('.kd-hint').textContent, rei.getAttribute('data-h'));
  assert.deepEqual(state(), { kago: '肉焼売【調理済み冷凍】', add: true, stp: null });
  // 調理済み 8個 を入れて「＋」でもう1つ
  h.press(h.visibleAdd(c)[0].querySelector('.kago-btn'));
  h.press(h.visibleAdd(c)[0].querySelector('.stp .sb[data-d="1"]'));
  assert.deepEqual(state(), { kago: '肉焼売【調理済み冷凍】', add: false, stp: '2' });
  // サイズを4個へ：調理済み 4個 は無い
  h.press(sz[0]);
  assert.deepEqual(state(), { kago: '肉焼売【調理済み冷凍】', add: true, stp: null });
  // 生冷凍へ戻して8個：入っている1つが見える
  h.press(nama); h.press(sz[1]);
  assert.equal(c.querySelector('.kd-hint').textContent, nama.getAttribute('data-h'));
  assert.deepEqual(state(), { kago: '肉焼売【生冷凍】', add: false, stp: '1' });
  // 「−」で0に →「カートに追加」へ戻る
  h.press(h.visibleAdd(c)[0].querySelector('.stp .sb[data-d="-1"]'));
  assert.deepEqual(state(), { kago: '肉焼売【生冷凍】', add: true, stp: null });
  assert.deepEqual(h.allQty(), ['肉焼売【調理済み冷凍】#1=2']);
  // カードの下の「カートに …」には種類の名前が付く
  assert.equal(c.querySelector('.incart').textContent, 'カートに 調理済み 8個入×2');
  // 「− 数 ＋」の小さな札も種類の名前（「カートに追加」ではない）
  assert.deepEqual(c.querySelectorAll('.stp .sn small').map(s => s.textContent).sort(), ['生冷凍', '調理済み'].sort());
});

test('サイズの目安の一文は、種類を切り替えても変わらない', () => {
  const h = page();
  const c = h.card('p04');
  h.press(c.querySelectorAll('.sz')[2]);
  assert.equal(c.querySelector('.sz-hint').textContent, '12個入：家族で・3人前の目安');
  h.press(c.querySelectorAll('.kd')[1]);
  assert.equal(c.querySelector('.sz-hint').textContent, '12個入：家族で・3人前の目安');
});

test('注文のあと（resetOrderForm）は、種類も生冷凍に戻る', () => {
  const h = page();
  const c = h.card('p03');
  h.press(c.querySelectorAll('.kd')[1]);
  h.context.resetOrderForm();
  assert.deepEqual(c.querySelectorAll('.kd').map(b => b.getAttribute('aria-pressed')), ['true', 'false']);
  assert.equal(h.visibleAdd(c)[0].dataset.kago, '海老焼売【生冷凍】');
});

test('新しい部品の名前は、広告よけに隠される名前ではない', () => {
  for (const name of ['kinds', 'kd', 'kd-hint']) assert.doesNotMatch(name, /^(ad|ads|adds|add|advert\w*|banner\w*|sponsor\w*|promo\w*)$|^(ad|ads)[-_]/i);
});
