// 代金引換を選べない間は一覧から本当に外す（iPhone Safari は option の display:none を無視するため・2026-12-04 社長決定）
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const js = fs.readFileSync(path.join(__dirname, '..', 'top.js'), 'utf8');

test('代金引換の出し入れ：disabled の変化を見て置き場と一覧の間を動かす', () => {
  assert.match(js, /new MutationObserver\(placeCodOption\)\.observe\(codOption, \{ attributes: true, attributeFilter: \['disabled'\] \}\)/);
  assert.match(js, /if \(codOption\.disabled\) \{\n\s+if \(codOption\.parentNode !== parking\) parking\.appendChild\(codOption\);/);
  assert.match(js, /paymentSelect\.appendChild\(codOption\);/);
});

test('出し入れの仕組みは最初の updatePaymentOptions() より前に置く', () => {
  assert.ok(js.indexOf('placeCodOption();') < js.lastIndexOf('updatePaymentOptions();'));
});

// 2026-12-15 龍星さん指摘：カード・銀行振込のまま佐川→ヤマトにすると代金引換に変わっていた。
// 置き場にいる間に代金引換へ「選ばれた」印が付き、一覧へ戻すとそのまま選ばれる（Chrome で再現）。
test('代金引換を一覧へ戻しても、お客様が選んだ支払い方法は変えない', () => {
  assert.match(js, /const keepPayment = paymentSelect\.value;\n\s+paymentSelect\.appendChild\(codOption\);\n\s+if \(paymentSelect\.value !== keepPayment\) paymentSelect\.value = keepPayment;/);
});
