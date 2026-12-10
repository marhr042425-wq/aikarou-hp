// 角煮バーガーの一時お休み（2026-12-10 社長承認）の見張り。トップ（index.html・top.js）の分。
//   ・カードは写真・説明をそのまま残し、「ただいまお休み中」の札とお知らせの文（決めた文のまま）を出す
//   ・カードの入数ボタン・「カートに追加」・注文フォームの「＋」は押せない（disabled）
//   ・top.js：お休み中の行（data-oyasumi）は数が入らない。カードの「カートに追加」を呼ばれても増えない
//   ・送る前の守り：もし数が残っていたら「注文内容を確認する」「この内容で注文を確定する」の手前で外して止める
//   ・ほかの品には印が付いていない。「機械」「故障」「仕入」は書かない
// 再開する時は、index.html の data-oyasumi・disabled・お知らせの箱を外し、このテストの PAUSED を空にする。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const PAGE = fs.existsSync(path.join(root, 'index-a.html')) ? 'index-a.html' : 'index.html';
const html = fs.readFileSync(path.join(root, PAGE), 'utf8');
const js = fs.readFileSync(path.join(root, 'top.js'), 'utf8');

const PAUSED = {
  '角煮バーガー': { card: 'p07', note: '角煮バーガーは、ただいま製造の都合によりお休みしております。再開の際はこちらでお知らせいたします。' },
};

const cards = html.split('<article ').slice(1).map(b => '<article ' + b.slice(0, b.indexOf('</article>')));
const rowBlocks = html.split('<div class="order-product-row ').slice(1).map(b => b.slice(0, b.indexOf('取り消す</button>')));
const rowName = block => (block.match(/data-product-name="([^"]*)"/) || [])[1];

test('お休み中のカード：札と決めた文が出て、写真・説明は残り、入数と「カートに追加」は押せない', () => {
  for (const [name, { card, note }] of Object.entries(PAUSED)) {
    const block = cards.find(b => b.includes(' id="' + card + '"'));
    assert(block, card);
    assert.match(block, /^<article [^>]*\sdata-oyasumi[\s>]/, card + ' に data-oyasumi');
    assert(block.includes('<p class="yasumi-fuda" data-i18n>ただいまお休み中</p>'), '札');
    assert(block.includes('<p class="yasumi-tx" data-i18n>' + note + '</p>'), 'お知らせの文');
    assert(block.includes('<h3 class="card-name">' + name + '</h3>'));
    assert.match(block, /<p class="card-desc">[^<]+<\/p>/, '説明は残す');
    assert.match(block, /<img [^>]*alt="角煮バーガー"/, '写真は残す');
    const sizes = [...block.matchAll(/<button type="button" class="sz[^>]*>/g)].map(m => m[0]);
    assert(sizes.length > 0);
    for (const b of sizes) assert.match(b, /\sdisabled[\s>]/, b);
    const adds = [...block.matchAll(/<button type="button" class="kago-btn"[^>]*>/g)].map(m => m[0]);
    assert(adds.length > 0);
    for (const b of adds) assert.match(b, /\sdisabled[\s>]/, b);
  }
});

test('お休み中の注文フォームの行：どの入数にも data-oyasumi、「＋」は押せない', () => {
  for (const name of Object.keys(PAUSED)) {
    const mine = rowBlocks.filter(b => rowName(b) === name);
    assert(mine.length > 0, name);
    for (const b of mine) {
      const tag = b.slice(0, b.indexOf('>'));
      assert.match(tag, /\sdata-oyasumi[\s>]/, tag);
      const plus = b.match(/<button type="button" class="sb" data-d="1"[^>]*>/)[0];
      assert.match(plus, /\sdisabled[\s>]/, plus);
    }
  }
});

test('ほかの品には、お休みの印も disabled も付いていない', () => {
  for (const b of cards) {
    if (Object.values(PAUSED).some(p => b.includes(' id="' + p.card + '"'))) continue;
    assert(!/data-oyasumi|class="yasumi/.test(b), b.slice(0, 80));
    assert(!/<button[^>]*\sdisabled[\s>]/.test(b), b.slice(0, 80));
  }
  for (const b of rowBlocks) {
    if (PAUSED[rowName(b)]) continue;
    assert(!/data-oyasumi|\sdisabled[\s>]/.test(b), rowName(b));
  }
});

test('「機械」「故障」「仕入」を書かない', () => {
  for (const [file, text] of [[PAGE, html], ['top.js', js]]) {
    for (const word of ['機械', '故障', '仕入']) assert(!text.includes(word), file + ' に「' + word + '」');
  }
});

// ── top.js の動き（本物の関数を、小さな偽物の部品で動かす）──────────────
function fnSrc(name) {
  const m = js.match(new RegExp('\\n  function ' + name + '\\('));
  assert(m, name + ' が top.js に無い');
  return js.slice(m.index + 1, js.indexOf('\n  }\n', m.index + 1) + 5);
}
function fakeRow(name, { paused = false, qty = 0 } = {}) {
  const num = { textContent: String(qty) };
  const sub = { textContent: '-', classList: { add() {}, remove() {} } };
  return {
    dataset: { productName: name, price: '513', sizeIndex: '0' },
    hasAttribute: k => paused && k === 'data-oyasumi',
    querySelector: s => ({ '.order-qty-num': num, '.order-subtotal': sub })[s] || null,
    get qty() { return Number(num.textContent); },
  };
}
function harness(rows) {
  const alerts = [], listeners = {};
  let reviewOpen = false, closed = 0;
  const context = {
    document: {
      querySelectorAll: s => (s === '.order-product-row' ? rows : []),
      addEventListener: (type, fn, capture) => { assert.equal(capture, true, type + ' は先に拾う（capture）'); listeners[type] = fn; },
    },
    alert: m => alerts.push(m), Date,
    MAX_ROW_QTY: 99, lastInputByKeyboard: false,
    getRowPrice: row => parseInt(row.dataset.price),
    getRowProductName: row => row.dataset.productName,
    findOrderRow: name => rows.find(r => r.dataset.productName === name) || null,
    findCardAdd: () => null, getCardSizeIndex: () => 0,
    updateTotal() {}, updateFloatingCart() {}, announceCartChange() {},
    isOrderReviewOpen: () => reviewOpen, closeOrderReview: () => { closed++; reviewOpen = false; },
  };
  vm.createContext(context);
  const a = js.indexOf('  // お休み中の品（2026-12-10');
  const b = js.indexOf('  // 送料無料達成のお祝い。', a);
  assert(a >= 0 && b > a, 'お休みの守りの場所');
  vm.runInContext([fnSrc('getRowQty'), fnSrc('setRowQty'), fnSrc('addToOrder'), js.slice(a, b)].join('\n'), context);
  return { context, alerts, listeners, openReview() { reviewOpen = true; }, get closed() { return closed; } };
}
const event = target => {
  const e = { target, prevented: false, stopped: false };
  e.preventDefault = () => { e.prevented = true; };
  e.stopImmediatePropagation = () => { e.stopped = true; };
  return e;
};

test('お休み中の行は、カードの「カートに追加」・行の「＋」から数が入らない。ほかの品は今までどおり', () => {
  const kakuni = fakeRow('角煮バーガー', { paused: true }), niku = fakeRow('肉まん');
  const h = harness([kakuni, niku]);
  h.context.addToOrder('角煮バーガー');
  assert.equal(kakuni.qty, 0);
  assert.equal(h.context.setRowQty(kakuni, 3), 0);
  assert.equal(kakuni.qty, 0);
  h.context.addToOrder('肉まん');
  assert.equal(niku.qty, 1);
  assert.equal(h.context.setRowQty(niku, 3), 3);
  assert.deepEqual(h.alerts, []);
});

test('送る前の守り：数が残っていたら外して知らせ、「確認する」「確定する」を止める。無ければ何もしない', () => {
  const kakuni = fakeRow('角煮バーガー', { paused: true, qty: 2 }), niku = fakeRow('肉まん', { qty: 4 });
  const h = harness([kakuni, niku]);
  const form = { id: 'orderForm' };
  const e1 = event(form);
  h.listeners.submit(e1);
  assert.equal(kakuni.qty, 0, '外した');
  assert.equal(niku.qty, 4, 'ほかの品はそのまま');
  assert(e1.prevented && e1.stopped, '確認画面へ進まない');
  assert.deepEqual(h.alerts, ['角煮バーガーは、ただいまお休みしております。カートから外しましたので、ご注文内容をご確認ください。']);
  // 外した後は、いつもの道（止めない）
  const e2 = event(form);
  h.listeners.submit(e2);
  assert(!e2.prevented && !e2.stopped);
  // 「この内容で注文を確定する」：確認画面を閉じて止める
  kakuni.querySelector('.order-qty-num').textContent = '1';
  h.openReview();
  const btn = { closest: s => (s === '#orderConfirmBtn' ? btn : null) };
  const e3 = event(btn);
  h.listeners.click(e3);
  assert(e3.prevented && e3.stopped);
  assert.equal(kakuni.qty, 0);
  assert.equal(h.closed, 1);
  // ほかのボタン・ほかのフォームは見ない
  kakuni.querySelector('.order-qty-num').textContent = '1';
  const e4 = event({ closest: () => null });
  h.listeners.click(e4);
  const e5 = event({ id: 'pointForm' });
  h.listeners.submit(e5);
  assert(!e4.prevented && !e5.prevented);
  assert.equal(kakuni.qty, 1);
});

test('守りは「お金と送信の関数」の外側にある（その関数には手を入れていない）', () => {
  for (const name of ['getOrderReviewDetails', 'handleOrderSubmit', 'confirmReviewedOrder', 'submitReviewedOrder', 'buildOrderPayload', 'updateTotal']) {
    assert(!/oyasumi|Oyasumi/.test(fnSrc(name)), name);
  }
});
