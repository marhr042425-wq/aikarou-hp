// ポイントの守り 梅（2026-12-05 社長承認）のHP側（top.js）の見張り。
// サーバーの返事に新しい印があるときだけ見た目を変え、印が無い（古いサーバー）ときは今までどおり。
//   ・online_use_ok === false → ポイントを使う枠を隠し、「LINEでつながった方だけ」の案内を出す
//   ・line_link_by_phone_ok === false → 「LINEで連携する」の代わりに会場のご案内（残高確認の箱・注文完了の箱）
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname, '..');
const source = fs.readFileSync(path.join(root, 'top.js'), 'utf8');
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
function segment(start, end) {
  const a = source.indexOf(start), b = source.indexOf(end, a);
  assert(a >= 0 && b > a, start);
  return source.slice(a, b);
}
const code = [
  'let customerPoints = 0, customerMemberId = "";',
  segment('  function lookupPoints(phone)', '  const MIN_POINT_USE'),
  segment('  function showOrderCompleteScreen(', '  function showOrderCompletePending('),
  segment('  // LINE連携の箱の中身を切り替える', '  function linkLineWithPhone()'),
  'this.api = { lookupPoints, checkPointBalance, showOrderCompleteScreen,',
  '  state: () => ({ customerPoints, customerMemberId, lineLinkPhone, orderLinkPhone }) };',
].join('\n');

function harness(response) {
  const nodes = new Map();
  const node = id => {
    if (!nodes.has(id)) {
      const classes = new Set();
      nodes.set(id, { id, value: '', textContent: '', style: {}, max: 0,
        classList: { add: x => classes.add(x), remove: x => classes.delete(x), contains: x => classes.has(x) } });
    }
    return nodes.get(id);
  };
  // 最初の見た目（index.html と同じ：箱は隠れていて、箱の中の「LINEで連携する」側は見えている）
  for (const id of ['pointUseBox', 'pointLineOnlyNote', 'pointLineLinkBox', 'orderCompleteLineLink',
    'pointLineLinkVenue', 'orderLineLinkVenue']) node(id).style.display = 'none';
  node('pointCheckPhone').value = '090-1234-5678';
  const calls = { discount: 0 };
  const ctx = {
    HP_CONFIG: { apiBase: 'https://api.test' },
    document: { getElementById: node },
    fetch: async () => ({ json: async () => response }),
    alert: () => {},
    applyPointDiscount: () => { calls.discount += 1; },
    hideOrderProcessingOverlay: () => {},
    renderOrderCompleteSummary: () => {},
    openOrderComplete: () => {},
    resetOrderForm: () => {},
    navigator: {}, window: { open: () => {} }, setTimeout,
  };
  vm.createContext(ctx);
  vm.runInContext(code, ctx);
  return { api: ctx.api, node, calls };
}
const flush = () => new Promise(r => setTimeout(r, 0));
const shown = n => n.style.display !== 'none';

const MEMBER = { found: true, member_id: '0012', name: '上田', total_points: 300,
  line_linked: false, phone: '09012345678' };

test('index.html に新しい案内の箱がある（top.js が探す id）', () => {
  for (const id of ['pointLineOnlyNote', 'pointLineLinkByPhone', 'pointLineLinkVenue',
    'orderLineLinkByPhone', 'orderLineLinkVenue']) {
    assert.match(html, new RegExp(`id="${id}"`), id);
  }
  assert.match(html, /LINEでポイントカードをおつなぎの方です/);
  assert.match(html, /催事会場でLINEとおつなぎしています/);
});

test('11. online_use_ok: false → ポイント欄は隠れ、案内が出る', async () => {
  const h = harness({ ...MEMBER, online_use_ok: false, line_link_by_phone_ok: false });
  h.api.lookupPoints('09012345678');
  await flush();
  assert.equal(shown(h.node('pointUseBox')), false);
  assert.equal(shown(h.node('pointLineOnlyNote')), true);
  assert.equal(h.api.state().customerPoints, 0);
});

test('11. 鍵が無い（古いサーバー）／true → 今までどおりポイント欄が出る', async () => {
  for (const extra of [{}, { online_use_ok: true, line_link_by_phone_ok: true }]) {
    const h = harness({ ...MEMBER, ...extra });
    h.api.lookupPoints('09012345678');
    await flush();
    assert.equal(shown(h.node('pointUseBox')), true);
    assert.equal(shown(h.node('pointLineOnlyNote')), false);
    assert.equal(h.api.state().customerPoints, 300);
  }
});

test('11. 案内が出た後に番号を打ち直すと案内も消える', async () => {
  const h = harness({ ...MEMBER, online_use_ok: false });
  h.api.lookupPoints('09012345678');
  await flush();
  assert.equal(shown(h.node('pointLineOnlyNote')), true);
  // 別の番号（使える会員）を引き直す
  const h2 = harness({ ...MEMBER, online_use_ok: true });
  h2.node('pointLineOnlyNote').style.display = '';
  h2.api.lookupPoints('09012345678');
  await flush();
  assert.equal(shown(h2.node('pointLineOnlyNote')), false);
});

test('12. 残高確認：line_link_by_phone_ok: false → ボタンの代わりに会場のご案内', async () => {
  const h = harness({ ...MEMBER, online_use_ok: false, line_link_by_phone_ok: false });
  h.api.checkPointBalance();
  await flush();
  assert.equal(shown(h.node('pointLineLinkBox')), true);
  assert.equal(shown(h.node('pointLineLinkByPhone')), false);
  assert.equal(shown(h.node('pointLineLinkVenue')), true);
});

test('12. 残高確認：鍵が無い／true → 今までどおり「LINEで連携する」', async () => {
  for (const extra of [{}, { line_link_by_phone_ok: true }]) {
    const h = harness({ ...MEMBER, ...extra });
    h.api.checkPointBalance();
    await flush();
    assert.equal(shown(h.node('pointLineLinkBox')), true);
    assert.equal(shown(h.node('pointLineLinkByPhone')), true);
    assert.equal(shown(h.node('pointLineLinkVenue')), false);
    assert.equal(h.api.state().lineLinkPhone, '09012345678');
  }
});

test('12. 注文完了：line_link_by_phone_ok: false → 会場のご案内／鍵なしは今までどおり', () => {
  const order = { phone: '090-1234-5678' };
  let h = harness({});
  h.api.showOrderCompleteScreen(order, { line_linked: false, phone: '09012345678', line_link_by_phone_ok: false });
  assert.equal(shown(h.node('orderCompleteLineLink')), true);
  assert.equal(shown(h.node('orderLineLinkByPhone')), false);
  assert.equal(shown(h.node('orderLineLinkVenue')), true);

  h = harness({});
  h.api.showOrderCompleteScreen(order, { line_linked: false, phone: '09012345678' });
  assert.equal(shown(h.node('orderCompleteLineLink')), true);
  assert.equal(shown(h.node('orderLineLinkByPhone')), true);
  assert.equal(shown(h.node('orderLineLinkVenue')), false);

  h = harness({});
  h.api.showOrderCompleteScreen(order, { line_linked: true, line_link_by_phone_ok: false });
  assert.equal(shown(h.node('orderCompleteLineLink')), false);
});
