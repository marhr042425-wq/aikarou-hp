// 注文フォームの「領収書」（要らない／自分で受け取る（電子）／紙で箱に入れてほしい）のテスト（2027-01-01 見本）。
// top.js の本物の関数をそのまま動かす。通信はしない。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const js = read('top.js'), html = read('index.html');
function segment(start, end) {
  const a = js.indexOf(start), b = js.indexOf(end, a);
  assert(a >= 0 && b > a, start);
  return js.slice(a, b);
}
const code = segment('  function getOrderTotalNum()', '  function useAllPoints()')
  + segment('  // ── 領収書の要る・要らない', '  // 完了画面の「注文内容」。');

function harness({ payment = 'credit', points = '0', balance = 1000, separate = false } = {}) {
  const radio = {};
  for (const v of ['None', 'Denshi', 'Paper']) {
    let on = v === 'None';
    radio[v] = { disabled: false, get checked() { return on; },
      set checked(x) { if (x) for (const o of Object.values(radio)) o.off(); on = x; }, off() { on = false; } };
  }
  const nodes = { orderReceiptNone: radio.None, orderReceiptDenshi: radio.Denshi, orderReceiptPaper: radio.Paper,
    orderReceiptNote: { textContent: '' }, orderPayment: { value: payment }, pointUseAmount: { value: points },
    orderTotal: { textContent: '¥5,000' } };
  const ship = { separate };
  const context = { document: { getElementById: id => nodes[id] || null }, customerPoints: balance, MIN_POINT_USE: 50,
    calcShipping: () => ship, getOrderSubtotal: () => 5000 };
  vm.createContext(context); vm.runInContext(code, context);
  return { radio, nodes, ship, context,
    sync() { context.syncReceiptOptions(); },
    choose(v) { radio[v].checked = true; context.onReceiptChosen(); },
    choice: () => context.getReceiptChoice(), hint: () => nodes.orderReceiptNote.textContent,
    note: text => context.withReceiptMark(text) };
}

test('最初は「要らない」。3つとも選べる形で、ページに1つずつある', () => {
  const inputs = [...html.matchAll(/<input type="radio" name="orderReceipt"[^>]*>/g)].map(m => m[0]);
  assert.deepEqual(inputs.map(i => i.match(/value="(\w+)"/)[1]), ['none', 'denshi', 'paper']);
  assert.deepEqual(inputs.map(i => / checked /.test(i)), [true, false, false]);
  const h = harness(); h.sync();
  assert.equal(h.choice(), 'none'); assert.equal(h.radio.Denshi.disabled, false);
  // JS が書く最初の一言は、ページに書いてある一言と同じ（開いた瞬間に文が変わらない）
  assert(html.includes('id="orderReceiptNote" role="status">' + h.hint() + '</p>'));
});

test('画面に出す言葉は、ページの選択肢と確認画面で同じ', () => {
  for (const label of ['要らない', '自分で受け取る（電子）', '紙で箱に入れてほしい']) {
    assert(html.includes('<span>' + label + '</span></label>'), label);
    assert(js.includes(": '" + label + "'"), label);
  }
});

test('備考の頭に目印を付けて運ぶ。お客様の備考はそのまま後ろに残る', () => {
  const h = harness();
  assert.equal(h.note(''), '【領収書】不要');
  h.choose('Denshi'); assert.equal(h.note(''), '【領収書】電子で受け取る（紙は入れない）');
  h.choose('Paper'); assert.equal(h.note('夕方に\n届けてください'), '【領収書】紙で同封を希望　／　夕方に\n届けてください');
  assert.equal(h.note('  '), '【領収書】紙で同封を希望');
});

for (const [name, ng, ok, word] of [
  ['代金引換', h => { h.nodes.orderPayment.value = 'cod'; }, h => { h.nodes.orderPayment.value = 'credit'; }, '代金引換'],
  ['ポイント利用', h => { h.nodes.pointUseAmount.value = '100'; }, h => { h.nodes.pointUseAmount.value = '0'; }, 'ポイント'],
  ['送料が別途ご案内', h => { h.ship.separate = true; }, h => { h.ship.separate = false; }, '送料'],
]) {
  test(name + '：「電子」を選べなくして理由を添える。選んでいたら紙へ切り替え、戻れば電子に戻す', () => {
    const h = harness(); h.choose('Denshi');
    ng(h); h.sync();
    assert.equal(h.radio.Denshi.disabled, true); assert.equal(h.radio.Paper.checked, true);
    assert.match(h.hint(), new RegExp(word)); assert.match(h.hint(), /切り替えました/);
    h.sync(); assert.match(h.hint(), /切り替えました/); // 何度通っても同じ
    ok(h); h.sync();
    assert.equal(h.radio.Denshi.disabled, false); assert.equal(h.choice(), 'denshi');
  });
  test(name + '：「要らない」「紙」は変えない。「あとで発行できる」とは言わない', () => {
    const h = harness(); ng(h); h.sync();
    assert.equal(h.choice(), 'none');
    assert.match(h.hint(), /お出しできません/); assert.doesNotMatch(h.hint(), /あとで|発行できます/);
    h.choose('Paper'); ok(h); h.sync();
    assert.equal(h.choice(), 'paper');
  });
}

test('切り替わった後にご自分で「要らない」を選び直したら、電子には戻さない', () => {
  const h = harness(); h.choose('Denshi'); h.nodes.orderPayment.value = 'cod'; h.sync();
  h.choose('None'); h.nodes.orderPayment.value = 'credit'; h.sync();
  assert.equal(h.choice(), 'none');
});

test('50pt未満・残高なし（実際には使われないポイント）では「電子」を止めない', () => {
  for (const opt of [{ points: '49' }, { points: '100', balance: 0 }]) {
    const h = harness(opt); h.sync(); assert.equal(h.radio.Denshi.disabled, false);
  }
});

test('画面の更新より先に注文の中身を作っても、出せない「電子」は紙として運ぶ', () => {
  const h = harness(); h.choose('Denshi'); h.nodes.orderPayment.value = 'cod';
  assert.equal(h.note(''), '【領収書】紙で同封を希望');
});

test('銀行振込は「ご入金の確認後」と正直に伝える', () => {
  const h = harness({ payment: 'bank' });
  h.sync(); assert.match(h.hint(), /ご入金の確認後/);
  h.choose('Denshi'); assert.match(h.hint(), /ご入金の確認後/); assert.match(h.hint(), /メールアドレス/);
});

test('注文の後は「要らない」に戻る（前のお客様の切り替えの印を残さない）', () => {
  const body = segment('  function resetOrderForm()', '  function closeOrderComplete()');
  assert.match(body, /receiptAutoSwitched = false;\n\s+document\.getElementById\('orderForm'\)\.reset\(\);/);
});
