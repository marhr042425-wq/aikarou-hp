// 冷凍の品がカートに1つでもある間は、常温便を選べない（2026-12-07 龍星さん指摘：生冷凍の焼売で常温便のまま確認画面へ進めた）。
//  ・冷凍の品が入ったら：常温便2つは一覧から外れる／常温便を選んでいたら同じ運送会社の冷凍便に替わる
//  ・冷凍しない品（モンゴル茶＝常温・ザーサイ＝冷蔵）だけなら：今までどおり4つとも選べる
//  ・カートが変わるたびに判定し直す（冷凍の品を消したら常温便が戻る）
// 本物の top.js の関数と、本物の index.html の商品名・配送の選択肢で確かめる。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const js = fs.readFileSync(path.join(root, 'top.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');

function segment(start, end) {
  const a = js.indexOf(start), b = js.indexOf(end, a);
  assert(a >= 0 && b > a, start);
  return js.slice(a, b);
}
const code = segment('  const NON_FROZEN_PRODUCTS', '  function updateFloatingCart()');

const productNames = [...new Set([...html.matchAll(/data-product-name="([^"]+)"/g)].map(m => m[1]))];
const selectHtml = html.match(/<select class="in" id="orderDelivery"[^>]*>([\s\S]*?)<\/select>/)[1];
const deliveryOptions = [...selectHtml.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)].map(m => ({ value: m[1], label: m[2] }));

// 最小の作り物の画面（option の出し入れ・select の value だけ本物らしく動く）
class El {
  constructor(tag) { this.tagName = tag; this.children = []; this.parentNode = null; this.attrs = {}; this.disabled = false; this.hidden = false; }
  appendChild(child) {
    const old = child.parentNode;
    if (old) {
      old.children.splice(old.children.indexOf(child), 1);
      // 選ばれていた option を外すと、ブラウザは先頭の option を選び直す
      if (old._value === child.value) old._value = old.children[0] && old.children[0].value;
    }
    child.parentNode = this; this.children.push(child);
    return child;
  }
  setAttribute(k, v) { this.attrs[k] = v; }
  get options() { return this.children.slice(); }
  get value() { return this._value; }
  set value(v) { if (this.tagName !== 'select' || this.children.some(o => o.value === v && !o.disabled)) this._value = v; }
}

function harness() {
  const body = new El('body');
  const select = new El('select');
  for (const o of deliveryOptions) { const opt = new El('option'); opt.value = o.value; opt.label = o.label; select.appendChild(opt); }
  select._value = deliveryOptions[0].value;
  const qty = new Map(productNames.map(n => [n, 0]));
  const rows = productNames.map(name => ({
    dataset: { productName: name },
    querySelector: sel => { assert.equal(sel, '.order-qty-num'); return { textContent: String(qty.get(name)) }; },
  }));
  const log = { payment: 0 };
  const context = {
    document: {
      getElementById: id => (id === 'orderDelivery' ? select : null),
      querySelectorAll: sel => { assert.equal(sel, '.order-product-row'); return rows; },
      createElement: tag => new El(tag),
      body,
    },
    updatePaymentOptions() { log.payment++; },
  };
  vm.createContext(context);
  vm.runInContext(code + '\nthis.updateDeliveryOptions = updateDeliveryOptions; this.NON_FROZEN_PRODUCTS = NON_FROZEN_PRODUCTS;', context);
  return {
    context, select, log,
    set(name, n) { assert(qty.has(name), name); qty.set(name, n); context.updateDeliveryOptions(); },
    choose(value) { select.value = value; context.updateDeliveryOptions(); },
    shown() { return select.children.map(o => o.value); },
  };
}

test('前提：配送の選択肢は冷凍便2つ・常温便2つ（index.html のまま）', () => {
  assert.deepEqual(deliveryOptions.map(o => o.value), ['sagawa', 'yamato', 'sagawa_ambient', 'yamato_ambient']);
  assert.match(html, /<select class="in" id="orderDelivery"[^>]*onchange="updatePaymentOptions\(\)">/);
});

test('冷凍しない品の名前は、本当に HP にある品の名前（名前が変わったら冷凍扱いになって常温便が消える＝ここで気付く）', () => {
  const h = harness();
  for (const n of h.context.NON_FROZEN_PRODUCTS) assert(productNames.includes(n), n);
  assert.deepEqual([...h.context.NON_FROZEN_PRODUCTS], ['モンゴル茶', 'ザーサイ']);
});

test('カートが空の間は4つとも選べる', () => {
  const h = harness();
  h.context.updateDeliveryOptions();
  assert.deepEqual(h.shown(), ['sagawa', 'yamato', 'sagawa_ambient', 'yamato_ambient']);
});

test('冷凍の品（モンゴル茶・ザーサイ以外の全部）を1つでも入れると、常温便は一覧から外れる', () => {
  const frozen = productNames.filter(n => !['モンゴル茶', 'ザーサイ'].includes(n));
  assert(frozen.length >= 10, frozen.join(','));
  for (const name of frozen) {
    const h = harness();
    h.set(name, 1);
    assert.deepEqual(h.shown(), ['sagawa', 'yamato'], name);
  }
});

test('常温便を選んでいた所に冷凍の品が入ると、同じ運送会社の冷凍便に替わる（代金引換の出し分けは変わらない）', () => {
  for (const [from, to] of [['sagawa_ambient', 'sagawa'], ['yamato_ambient', 'yamato']]) {
    const h = harness();
    h.set('モンゴル茶', 1);
    h.choose(from);
    assert.equal(h.select.value, from);
    assert.equal(h.log.payment, 0);
    h.set('肉焼売【生冷凍】', 1);
    assert.equal(h.select.value, to);
    assert.equal(h.log.payment, 1, '切り替えたら合計・お支払い欄を作り直す');
    assert.deepEqual(h.shown(), ['sagawa', 'yamato']);
  }
});

test('冷凍便を選んでいる時は、そのまま（作り直しも呼ばない）', () => {
  const h = harness();
  h.choose('yamato');
  h.set('焼き小籠包', 2);
  assert.equal(h.select.value, 'yamato');
  assert.equal(h.log.payment, 0);
});

test('モンゴル茶だけ・ザーサイだけ・その2つだけなら、今までどおり常温便も選べる', () => {
  for (const names of [['モンゴル茶'], ['ザーサイ'], ['モンゴル茶', 'ザーサイ']]) {
    const h = harness();
    for (const n of names) h.set(n, 1);
    assert.deepEqual(h.shown(), ['sagawa', 'yamato', 'sagawa_ambient', 'yamato_ambient'], names.join('+'));
    h.choose('yamato_ambient');
    assert.equal(h.select.value, 'yamato_ambient');
  }
});

test('冷凍の品を取り消すと、常温便が元の並びで戻る（冷凍便のまま・勝手に常温便には戻さない）', () => {
  const h = harness();
  h.set('モンゴル茶', 1);
  h.choose('sagawa_ambient');
  h.set('チャーシューまん', 1);
  assert.equal(h.select.value, 'sagawa');
  h.set('チャーシューまん', 0);
  assert.deepEqual(h.shown(), ['sagawa', 'yamato', 'sagawa_ambient', 'yamato_ambient']);
  assert.equal(h.select.value, 'sagawa');
  h.choose('yamato_ambient');
  assert.equal(h.select.value, 'yamato_ambient');
});

test('外した常温便は、見えない置き場に入れて選べない印も付ける（iPhone の Safari 対策）', () => {
  const h = harness();
  h.set('肉まん', 1);
  const parked = h.context.document.body.children[0];
  assert.equal(parked.tagName, 'select');
  assert.equal(parked.hidden, true);
  assert.deepEqual(parked.children.map(o => [o.value, o.disabled]), [['sagawa_ambient', true], ['yamato_ambient', true]]);
});

test('つなぎ方：カートが変わるたびに通る updateFloatingCart の最初で判定する。お金の関数は触らない', () => {
  assert.match(js, /\n  function updateFloatingCart\(\) \{\n    updateDeliveryOptions\(\);\n/);
  const fn = name => { const m = js.match(new RegExp('\\n  function ' + name + '\\(')); return js.slice(m.index, js.indexOf('\n  }\n', m.index)); };
  assert.doesNotMatch(fn('updateTotal'), /updateDeliveryOptions/);
  assert.doesNotMatch(fn('updatePaymentOptions'), /updateDeliveryOptions/);
});

// 2026-12-15：冷凍の品を外して常温便を一覧へ戻した時も、同じ原因で配送方法が常温便へ勝手に変わっていた（Chrome で再現）。
test('常温便を一覧へ戻しても、お客様が選んだ配送方法は変えない', () => {
  const src = require('node:fs').readFileSync(require('node:path').join(__dirname, '..', 'top.js'), 'utf8');
  assert.match(src, /const keepDelivery = select\.value;[\s\S]*?home\.appendChild\(opt\);[\s\S]*?if \(select\.value !== keepDelivery\) select\.value = keepDelivery;/);
});
