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
