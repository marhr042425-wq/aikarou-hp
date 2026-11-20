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
  const a = js.indexOf('  async function mountCardPaymentElement(orderData) {');
  const body = js.slice(a, js.indexOf('\n  }\n', a));
  const keyGuard = body.indexOf('if (!HP_CONFIG.stripeKey) throw new Error(HP_CONFIG.blockedMessage);');
  const wait = body.indexOf('const waitReason = cardPrepWaitReason();');
  assert(keyGuard > 0 && wait > keyGuard && wait < body.indexOf('fetch('), '待つ守りの位置');
  assert.match(body, /if \(waitReason\) \{\n\s+unmountCardPaymentElement\(\);\n\s+throw new Error\(waitReason\);\n\s+\}/);
});

test('欄から離れた時・送信を押した時に見直す仕掛けがある', () => {
  assert.match(js, /orderFormEl\.addEventListener\('focusout', \(\) => setTimeout\(scheduleCardRemount, 0\)\);/);
  assert.match(js, /orderFormEl\.addEventListener\('input', \(\) => \{ cardPrepAsked = false; \}\);/);
  assert.match(js, /document\.addEventListener\('submit', event => \{\n\s+if \(event\.target === orderFormEl\) cardPrepAsked = true;\n\s+\}, true\);/);
  // 待つ守りが見る必須の欄は、どれも新しいページに有る。カード欄は備考の下（一番下）にある
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  const ids = js.match(/const CARD_PREP_REQUIRED_IDS = \[([\s\S]*?)\];/)[1].match(/'([^']+)'/g).map(s => s.slice(1, -1));
  for (const id of ids) assert.match(html, new RegExp('id="' + id + '"'), id);
  assert(html.indexOf('id="orderNote"') < html.indexOf('id="cardPaymentBox"'), 'カード欄は記入欄の後');
});

test('同じ中身の準備が走っている間は、もう1回は尋ねない／途中で中身が変わったら古い答えは使わない', () => {
  const a = js.indexOf('  async function mountCardPaymentElement(orderData) {');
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
