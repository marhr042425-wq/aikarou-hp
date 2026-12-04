// カード欄の準備（催事アプリの /payment/create-intent）は、お客様情報を打ち終わってから（2026-11-20 社長承認）。
// 準備のたびに催事アプリの注文番号が1つ進むので、住所を打っている途中で何度も走らせない
// （直す前は、銀行振込1件で準備が3回走り、注文番号が4つ進んでいた）。
// 見張ること：
//   ・待つ間（必須が欠けている・注文フォームの記入欄にいる）は、待つ理由を返す
//   ・欄から離れた・「注文内容を確認する」を押した時は、待たない
//   ・待つ守りは mountCardPaymentElement の中で、催事アプリに尋ねる（fetch）より前にある
//   ・app.js と同じお金の関数（updateCardPaymentUI・scheduleCardRemount）には手を入れずに直した（test_top_page の見張りが別に守る）
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const js = fs.readFileSync(path.join(__dirname, '..', 'top.js'), 'utf8');

function gateHarness() {
  const a = js.indexOf('  const CARD_PREP_REQUIRED_IDS');
  const b = js.indexOf('  let cardPrepInFlightJson', a);
  assert(a >= 0 && b > a, '待つ守りの区間が見つからない');
  // 注文フォームの記入欄（index.html と同じ並び・同じ種類）
  const kinds = { orderName: ['INPUT', 'text'], orderPhone: ['INPUT', 'tel'], orderEmail: ['INPUT', 'email'],
    orderZip: ['INPUT', 'text'], orderAddress: ['INPUT', 'text'], orderBanchi: ['INPUT', 'text'], orderBuilding: ['INPUT', 'text'],
    orderDelivery: ['SELECT', ''], orderPayment: ['SELECT', ''], orderDate: ['INPUT', 'date'], orderMemberId: ['INPUT', 'text'],
    pointUseAmount: ['INPUT', 'number'], orderNote: ['TEXTAREA', ''], orderSubmitBtn: ['BUTTON', 'submit'],
    useAllPointsBtn: ['BUTTON', 'button'] };
  const els = {};
  for (const [id, [tagName, type]] of Object.entries(kinds)) els[id] = { id, tagName, type, value: '' };
  const inForm = new Set(Object.values(els));
  const orderFormEl = { contains: el => inForm.has(el) };
  const outside = { id: 'cardFrame', tagName: 'IFRAME' };   // Stripe のカード欄の枠（フォームの外の扱い）
  const document = { activeElement: null, getElementById: id => els[id] || null };
  const ctx = { document, orderFormEl };
  vm.createContext(ctx);
  vm.runInContext(js.slice(a, b) + '\nthis.reason = cardPrepWaitReason; this.ask = v => { cardPrepAsked = v; };', ctx);
  const fill = () => {
    els.orderName.value = '確認 太郎'; els.orderPhone.value = '090-1111-2222'; els.orderZip.value = '8100001';
    els.orderAddress.value = '福岡県福岡市中央区天神'; els.orderBanchi.value = '1-2-3';
  };
  return { ctx, els, document, fill, outside };
}

test('番地まで揃っていない間は、カード欄の準備を待つ', () => {
  const { ctx, els, document, fill } = gateHarness();
  assert.match(ctx.reason(), /番地まで/);
  fill();
  els.orderBanchi.value = '  ';
  document.activeElement = els.orderSubmitBtn;   // 欄から離れていても、番地が無ければ待つ
  assert.notEqual(ctx.reason(), '');
});

test('注文フォームの記入欄にいる間は待ち、離れたら（ボタン・カード欄・どこでもない）準備してよい', () => {
  const { ctx, els, document, fill, outside } = gateHarness();
  fill();
  for (const id of ['orderName', 'orderPhone', 'orderEmail', 'orderZip', 'orderAddress', 'orderBanchi', 'orderBuilding',
    'orderDelivery', 'orderPayment', 'orderDate', 'orderMemberId', 'pointUseAmount', 'orderNote']) {
    document.activeElement = els[id];
    assert.notEqual(ctx.reason(), '', id + ' にいる間は待つ');
  }
  for (const el of [null, { id: '', tagName: 'BODY' }, els.orderSubmitBtn, els.useAllPointsBtn, outside]) {
    document.activeElement = el;
    assert.equal(ctx.reason(), '', (el && (el.id || el.tagName) || 'どこでもない') + ' に移ったら待たない');
  }
});

test('「注文内容を確認する」を押した時は、欄の中にいても待たない（Enter で送った時）', () => {
  const { ctx, els, document, fill } = gateHarness();
  fill();
  document.activeElement = els.orderBanchi;
  assert.notEqual(ctx.reason(), '');
  ctx.ask(true);
  assert.equal(ctx.reason(), '');
  ctx.ask(false);
  assert.notEqual(ctx.reason(), '');
});

test('待つ守りは mountCardPaymentElement の中で、催事アプリに尋ねるより前にある', () => {
  const a = js.indexOf('  async function createCardPaymentElement(orderData) {');
  const body = js.slice(a, js.indexOf('\n  }\n', a));
  const keyGuard = body.indexOf('if (!HP_CONFIG.stripeKey) throw new Error(HP_CONFIG.blockedMessage);');
  const wait = body.indexOf('const waitReason = cardPrepWaitReason();');
  assert(keyGuard > 0 && wait > keyGuard && wait < body.indexOf('fetch('), '待つ守りの位置');
  assert.match(body, /if \(waitReason\) \{\n\s+unmountCardPaymentElement\(\);\n\s+throw new Error\(waitReason\);\n\s+\}/);
});

test('欄から離れた時・送信を押した時に見直す仕掛けがある', () => {
  assert.match(js, /orderFormEl\.addEventListener\('focusout', \(\) => setTimeout\(scheduleCardRemount, 0\)\);/);
  assert.match(js, /orderFormEl\.addEventListener\('input', \(\) => \{ cardPrepAsked = false; \}\);/);
  assert.match(js, /document\.addEventListener\('submit', event => \{\n\s+if \(event\.target === orderFormEl\) cardPrepAsked = true;\n\s+if \(event\.target === orderFormEl\) waitCardPrepOnSubmit\(event\);\n\s+\}, true\);/);
  // 待つ守りが見る必須の欄は、どれも新しいページに有る。カード欄は備考の下（一番下）にある
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const ids = js.match(/const CARD_PREP_REQUIRED_IDS = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
  for (const id of ids) assert.match(html, new RegExp('id="' + id + '"'), id);
  assert(html.indexOf('id="orderNote"') < html.indexOf('id="cardPaymentBox"'), 'カード欄は記入欄の後');
});

test('同じ中身の準備が走っている間は、もう1回は尋ねない／途中で中身が変わったら古い答えは使わない', () => {
  const a = js.indexOf('  async function createCardPaymentElement(orderData) {');
  const body = js.slice(a, js.indexOf('\n  }\n', a));
  const dedup = body.indexOf('if (cardPrepInFlightJson === orderJson) return;');
  assert(dedup > 0 && dedup < body.indexOf('fetch('), '走っている最中の守りは、尋ねる前');
  assert.match(body, /body: orderJson,/);
  const stale = [...body.matchAll(/if \(seq !== cardPrepSeq\) return;/g)].map(m => m.index);
  assert.equal(stale.length, 2);
  assert(stale[1] < body.indexOf('unmountCardPaymentElement();\n    currentClientSecret'), '古い答えは入力欄を作り直す前に捨てる');
  assert.match(body, /finally \{\n\s+if \(cardPrepInFlightJson === orderJson\) cardPrepInFlightJson = '';\n\s+\}/);
  assert.match(body, /mountedPayloadJson = orderJson;/);
});

// ── 「注文内容を確認する」は1回押せば進む（2026-11-20 社長承認）──
// カード払いでお支払い欄の準備がまだの時（備考から離れずに押した時）は、準備を待ってから確認画面へ。
function submitHarness({ payment = 'credit', valid = true, ready = false, fail = false, complete = false, reduce = false } = {}) {
  const seg = (start, end) => {
    const a = js.indexOf(start), b = js.indexOf(end, a);
    assert(a >= 0 && b > a, start);
    return js.slice(a, b);
  };
  const code = [
    seg('  let cardPrepActive = 0;', '\n\n'),
    seg('  const CARD_PREP_BUSY_MSG', '  function buildOrderPayload()'),
    seg('  async function mountCardPaymentElement(orderData) {', '  async function createCardPaymentElement('),
  ].join('\n');
  const el = id => ({ id, textContent: '', style: { display: 'none' }, attrs: {},
    setAttribute(k, v) { this.attrs[k] = v; }, removeAttribute(k) { delete this.attrs[k]; },
    scrollIntoView() { this.scrolled = true; } });
  const els = { orderPayment: el('orderPayment'), orderSubmitBtn: el('orderSubmitBtn'),
    cardPaymentError: el('cardPaymentError'), cardPaymentBox: el('cardPaymentBox'), cardNumberHint: el('cardNumberHint') };
  els.orderPayment.value = payment;
  els.orderSubmitBtn.textContent = '注文内容を確認する';
  const barLabel = el('cb-t');
  barLabel.textContent = '注文内容を確認する';
  const log = { mounts: 0, reviews: 0, focus: 0 };
  let finish;
  // Stripe のお支払い欄の代役：on で受けた知らせ（ready・change）を、試験から起こせる
  const fakeElement = () => {
    const on = {};
    return { on(name, fn) { (on[name] = on[name] || []).push(fn); return this; },
      emit(name, ev) { (on[name] || []).forEach(fn => fn(ev)); }, focus() { log.focus++; } };
  };
  const timers = [];
  const winEvents = [];
  const ctx = {
    document: { activeElement: null, getElementById: id => els[id] || null, querySelector: () => barLabel },
    orderFormEl: { checkValidity: () => valid },
    orderSubmissionInProgress: false, shippingAddressPending: false, cartBarConfirm: true,
    MIN_ORDER_SUBTOTAL: 2000, stripePaymentElement: null, cardChargeQuote: ready ? { amount: 5760 } : null,
    prefersReducedMotion: () => reduce,
    setTimeout: (fn, ms) => { timers.push({ fn, ms }); return timers.length; },
    window: { addEventListener(name, fn) { winEvents.push({ name, fn }); } },
    mountedPayloadJson: '', updateTotal() {}, getOrderSubtotal: () => 4560,
    calcShipping: () => ({ pref: '福岡県', separate: false, fee: 1200 }),
    buildOrderPayload: () => ({ items: ['肉焼売'], name: '確認 太郎', phone: '090-1111-2222' }),
    isOrderReviewOpen: () => false, isTypingInOrderForm: () => false,
    showCardError(m) { els.cardPaymentError.textContent = m; els.cardPaymentError.style.display = ''; },
    clearCardError() { els.cardPaymentError.textContent = ''; els.cardPaymentError.style.display = 'none'; },
    handleOrderSubmit() { log.reviews++; },
  };
  if (ready) ctx.mountedPayloadJson = JSON.stringify(ctx.buildOrderPayload());
  ctx.createCardPaymentElement = () => { log.mounts++; return new Promise((res, rej) => { finish = () => (fail ? rej(new Error('決済の準備に失敗しました')) : res()); }); };
  ctx.updateCardPaymentUI = () => {
    ctx.clearCardError();
    ctx.mountCardPaymentElement(ctx.buildOrderPayload()).catch(e => ctx.showCardError(e.message));
  };
  vm.createContext(ctx);
  vm.runInContext(code.replace(/\n  let /g, '\n  var ').replace(/\n  const /g, '\n  var ')
    + '\nthis.submit = waitCardPrepOnSubmit; this.mountCardPaymentElement = mountCardPaymentElement;'
    + '\nthis.setReady = el => { stripePaymentElement = el; watchCardInput(el);'
    + ' mountedPayloadJson = JSON.stringify(buildOrderPayload()); cardChargeQuote = { amount: 5760 }; };'
    + '\nthis.state = () => cardInputState; this.current = () => stripePaymentElement;', ctx);
  if (ready) {
    const el0 = fakeElement();
    ctx.setReady(el0);
    el0.emit('ready');
    if (complete) el0.emit('change', { complete: true, empty: false, value: { type: 'card' } });
  }
  const press = () => {
    const ev = { prevented: false, stopped: false, preventDefault() { this.prevented = true; }, stopImmediatePropagation() { this.stopped = true; } };
    ctx.submit(ev);
    return ev;
  };
  // ok＝準備ができて新しい欄が出る。filled＝その欄に番号が打ち終わっている体（PayPay を選んだ時も complete）
  const settle = async (ok, filled = false) => {
    if (ok) { const el1 = fakeElement(); ctx.setReady(el1); el1.emit('ready'); if (filled) el1.emit('change', { complete: true, empty: false, value: { type: 'card' } }); }
    finish(); for (let i = 0; i < 5; i++) await Promise.resolve();
  };
  const runTimers = () => { while (timers.length) timers.shift().fn(); };
  return { ctx, els, barLabel, log, press, settle, timers, runTimers, winEvents, fakeElement };
}

test('カード払いで準備がまだの時は、1回押せば準備を待って確認画面へ進む（2回押さなくてよい）', async () => {
  const h = submitHarness();
  const ev = h.press();
  assert(ev.prevented && ev.stopped, '準備が済むまで確認画面へは進まない（いつもの「もう一度押して」に流さない）');
  assert.equal(h.log.mounts, 1);
  assert.equal(h.els.orderSubmitBtn.textContent, 'お支払い欄を準備中…');
  assert.equal(h.els.orderSubmitBtn.attrs['aria-busy'], 'true');
  assert.equal(h.barLabel.textContent, 'お支払い欄を準備中…');
  assert.match(h.els.cardPaymentError.textContent, /準備しています/);
  const again = h.press();   // 待っている間にもう一度押しても、準備は増えない
  assert(again.prevented);
  assert.equal(h.log.mounts, 1);
  assert.equal(h.log.reviews, 0);
  await h.settle(true, true);
  assert.equal(h.log.reviews, 1, '準備が済み、欄が打ち終わりの知らせ（complete）なら、そのまま確認画面へ');
  assert.equal(h.log.mounts, 1);
  assert.equal(h.els.orderSubmitBtn.textContent, '注文内容を確認する');
  assert.equal(h.els.orderSubmitBtn.attrs['aria-busy'], undefined);
  assert.equal(h.els.cardPaymentError.style.display, 'none');
});

test('準備に失敗した時は、確認画面へ進まず失敗の案内を出す', async () => {
  const h = submitHarness({ fail: true });
  h.press();
  await h.settle(false);
  assert.equal(h.log.reviews, 0);
  assert.equal(h.els.cardPaymentError.textContent, '決済の準備に失敗しました');
  assert(h.els.cardPaymentBox.scrolled);
  assert.equal(h.els.orderSubmitBtn.textContent, '注文内容を確認する');
});

test('銀行振込・準備済みのカード・空き欄のある時は、これまで通りの道（準備しない・止めない）', () => {
  for (const opts of [{ payment: 'bank' }, { payment: 'cod' }, { ready: true, complete: true }, { valid: false }]) {
    const h = submitHarness(opts);
    const ev = h.press();
    assert(!ev.prevented && !ev.stopped, JSON.stringify(opts));
    assert.equal(h.log.mounts, 0, JSON.stringify(opts));
  }
});

// ── カード番号が空・途中なら、確認画面へは進まずカード欄へ（2026-11-20 社長承認）──
// 番号が打ち終わったかは Stripe の欄の change の complete で知る。PayPay を選んだ時も complete（番号が無い）。
test('準備済みでカード番号が空なら、確認画面は開かず、カード欄へ動いて注目を移す（準備は増えない）', () => {
  const h = submitHarness({ ready: true });
  const ev = h.press();
  assert(ev.prevented && ev.stopped, '確認画面へは進まない');
  assert.equal(h.log.mounts, 0, '準備し直さない');
  assert.equal(h.log.reviews, 0);
  assert.equal(h.els.cardNumberHint.textContent, 'カード番号をご入力ください');
  assert.equal(h.els.cardNumberHint.style.display, '', '案内はカード欄のすぐ上に出る');
  assert(h.els.cardPaymentBox.scrolled, 'カード欄まで動く');
  assert.equal(h.timers.length, 1);
  assert.equal(h.timers[0].ms, 650, 'なめらかに動き終わってから注目を移す');
  h.runTimers();
  assert.equal(h.log.focus, 1, 'カード欄に注目が移る');
});

test('番号が途中（complete でない）でも同じ。打ち終わったら案内は消え、1回で確認画面へ', () => {
  const h = submitHarness({ ready: true });
  const el = h.ctx.current();
  el.emit('change', { complete: false, empty: false, value: { type: 'card' } });
  assert(h.press().prevented);
  assert.equal(h.log.reviews, 0);
  el.emit('change', { complete: true, empty: false, value: { type: 'card' } });
  assert.equal(h.els.cardNumberHint.style.display, 'none', '打ち終わったら「カード番号をご入力ください」は消える');
  const ev = h.press();
  assert(!ev.prevented && !ev.stopped, '番号まで済んだら、いつもの道（handleOrderSubmit）で確認画面へ');
  assert.equal(h.log.mounts, 0);
});

test('PayPay を選んだ時は番号が無いので、そのまま確認画面へ進める', () => {
  const h = submitHarness({ ready: true });
  h.ctx.current().emit('change', { complete: true, empty: false, value: { type: 'paypay' } });
  const ev = h.press();
  assert(!ev.prevented && !ev.stopped);
  assert.equal(h.ctx.state().type, 'paypay');
});

test('作り直した欄は、前の欄の「打ち終わり」を引き継がない（古い欄の知らせも使わない）', () => {
  const h = submitHarness({ ready: true, complete: true });
  const old = h.ctx.current();
  const fresh = h.fakeElement();
  h.ctx.setReady(fresh);
  old.emit('change', { complete: true, empty: false, value: { type: 'card' } });
  assert(h.press().prevented, '新しい欄はまだ空');
  assert.equal(h.log.reviews, 0);
});

test('準備を待って欄が出た時も、番号が空なら確認画面ではなくカード欄へ', async () => {
  const h = submitHarness();
  h.press();
  await h.settle(true);
  assert.equal(h.log.reviews, 0);
  assert.equal(h.log.mounts, 1);
  assert.equal(h.els.cardNumberHint.textContent, 'カード番号をご入力ください');
  assert(h.els.cardPaymentBox.scrolled);
  assert.equal(h.els.orderSubmitBtn.textContent, '注文内容を確認する');
  h.runTimers();
  assert.equal(h.log.focus, 1);
  // 番号を打ってから押せば、準備は増えずに1回で確認画面へ
  h.ctx.current().emit('change', { complete: true, empty: false, value: { type: 'card' } });
  assert(!h.press().prevented);
  assert.equal(h.log.mounts, 1);
});

test('動きを減らす設定の人には、アニメなしで飛び、すぐ注目を移す', () => {
  const h = submitHarness({ ready: true, reduce: true });
  let how = null;
  h.els.cardPaymentBox.scrollIntoView = opt => { how = opt; };
  h.press();
  assert.equal(JSON.stringify(how), JSON.stringify({ behavior: 'auto', block: 'start' }));
  assert.equal(h.timers[0].ms, 0);
  h.runTimers();
  assert.equal(h.log.focus, 1);
});

test('動いている途中にお客様が自分で画面を動かしたら、注目は移さない', () => {
  const h = submitHarness({ ready: true });
  h.press();
  h.winEvents.filter(e => e.name === 'touchstart').forEach(e => e.fn());
  h.runTimers();
  assert.equal(h.log.focus, 0);
});

test('打ち終わりの見張りは、お支払い欄を作った所（mount の前）で付けている', () => {
  const a = js.indexOf('  async function createCardPaymentElement(orderData) {');
  const body = js.slice(a, js.indexOf('\n  }\n', a));
  assert.match(body, /stripePaymentElement = stripeElements\.create\('payment'\);\n\s+watchCardInput\(stripePaymentElement\);\n\s+stripePaymentElement\.mount\('#payment-element'\);/);
});

test('案内の置き場（cardNumberHint）は、カード欄のすぐ上にある', () => {
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const hint = html.indexOf('id="cardNumberHint"');
  assert(hint > html.indexOf('id="cardChargeAmount"') && hint < html.indexOf('id="payment-element"'));
  assert.match(html, /<p class="pay-msg" id="cardNumberHint" role="status" style="display:none"><\/p>/);
});
