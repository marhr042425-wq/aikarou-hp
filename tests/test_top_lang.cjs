// 言葉の切り替え（外国のお客様向け・2026-12-04 社長承認）の見張り。
//   ・訳し漏れが無い：index.html の目印（data-i18n）が付いた文・メニューのカードの中の文字・top.js が後から書く字が、
//     4つの言葉（English／中文／한국어／Tiếng Việt）全部で訳せる
//   ・数字（温度・時間・ワット数・個数）が日本語と同じ
//   ・書かない言葉（手作り・手包み・無添加・不使用 に当たる言葉）が、どの言葉にも無い
//   ・値段（¥）は訳しても同じ額のまま
//   ・切り替えの部品（5つの言葉・注文フォームの手前の一文・書体の出し分け）が揃っている
// index.html の日本語を直して、ここが「訳が無い」と落ちたら、i18n.js の表 T に同じ日本語の行を足す（直す）。
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const root = path.join(__dirname, '..');
const read = name => fs.readFileSync(path.join(root, name), 'utf8');
const PAGE = fs.existsSync(path.join(root, 'index-a.html')) ? 'index-a.html' : 'index.html';
const html = read(PAGE);
const js = read('top.js');
const css = read('top.css');
const src = read('i18n.js');
const L = require(path.join(root, 'i18n.js'));

const FOREIGN = ['en', 'zh-Hans', 'ko', 'vi'];
const norm = s => s.replace(/\s+/g, ' ').trim();
const untag = s => s.replace(/<[^>]+>/g, '');
const digits = s => (untag(s).match(/\d+/g) || []).sort().join(' ');
// 全部の言葉で訳せること。訳を返す
function all(ja, where) {
  return FOREIGN.map(lang => {
    const t = L.translate(ja, lang);
    assert(typeof t === 'string' && t.trim() !== '', (where || '') + ' 訳が無い（' + lang + '）: ' + ja);
    return t;
  });
}

// ── index.html から、訳す文を拾う ──────────────
// 目印（data-i18n）が付いた部品。字だけ差し替える所は、中の部品（しるし・数字の入れ物）を除いた字を1つずつ
function markedTexts() {
  const out = [];
  const body = html.slice(html.indexOf('<body>'));
  for (const m of body.matchAll(/<([a-z0-9]+)\b[^>]*\sdata-i18n(?:="([a-z]*)")?[^>]*>([\s\S]*?)<\/\1>/g)) {
    if (m[2] === 'html') { out.push(norm(m[3])); continue; }
    const rest = m[3].replace(/<([a-z0-9]+)\b[^>]*>[\s\S]*?<\/\1>/g, '\u0000');
    for (const piece of rest.split('\u0000')) if (piece.trim()) out.push(piece.trim());
  }
  return out;
}
const cards = html.split('<article ').slice(1).map(b => b.slice(0, b.indexOf('</article>')));
const rows = html.split('<div class="order-product-row ').slice(1).map(block => {
  const tag = block.slice(0, block.indexOf('>'));
  const get = k => (tag.match(new RegExp('data-' + k + '="([^"]*)"')) || [])[1];
  return { name: get('product-name'), sizeLabel: get('size-label') };
});
function cardTexts() {
  const out = [];
  const grab = (block, re) => { for (const m of block.matchAll(re)) out.push(m[1].trim()); };
  for (const b of cards) {
    grab(b, /<h3 class="card-name">([^<]*)<\/h3>/g);
    grab(b, /<span class="tag[^"]*">([^<]*)<\/span>/g);
    grab(b, /<p class="card-desc">([^<]*)<\/p>/g);
    grab(b, /<\/svg>([^<]*)<\/a>/g);                                   // 温め方への案内
    grab(b, /<span class="alg-ic">([^<]*)<\/span>/g);
    grab(b, /<p class="alg-tx"><strong>([^<]*)<\/strong>/g);
    grab(b, /<p class="alg-tx"><strong>[^<]*<\/strong>([^<]*)/g);        // アレルゲンの並び
    grab(b, /<span class="alg-note">([^<]*)<\/span>/g);
    grab(b, /<div class="price">.*?<small>([^<]*)<\/small>/g);
    grab(b, /class="sz[^>]*data-t="([^"]*)"/g);
    grab(b, /class="sz[^>]*data-h="([^"]*)"/g);
    grab(b, /class="sz[^>]*data-b="([^"]*)"/g);
    grab(b, /class="kd[^>]*data-t="([^"]*)"/g);
    grab(b, /class="kd[^>]*data-h="([^"]*)"/g);
    grab(b, /class="kago-btn"[^>]*>([^<]*)<\/button>/g);
  }
  for (const m of html.matchAll(/<span class="tz-name">([^<]*)<\/span>/g)) out.push(m[1]);
  out.push(html.match(/<div class="feat-price">.*?<small>([^<]*)<\/small>/)[1]);
  return out;
}

test('目印（data-i18n）が付いた文は、4つの言葉全部に訳がある', () => {
  const texts = markedTexts();
  assert(texts.length >= 60, '目印の数: ' + texts.length);
  for (const t of texts) all(t, '目印');
  // 温め方の章：見出し7・対象7・手順20・注意5 に全部目印がある（2026-12-12 焼き小籠包の焼き方を足した・社長決定）
  const cook = html.slice(html.indexOf('<section class="cook" id="cooking"'), html.indexOf('</section>', html.indexOf('id="cooking"')));
  assert.equal((cook.match(/<h3 data-i18n>/g) || []).length, (cook.match(/<h3/g) || []).length);
  assert.equal((cook.match(/<li data-i18n="html">/g) || []).length, (cook.match(/<li/g) || []).length);
  assert.equal((cook.match(/<span class="ck-for" data-i18n>/g) || []).length, (cook.match(/class="ck-for"/g) || []).length);
  assert.equal((cook.match(/<p class="ck-note" data-i18n>/g) || []).length, (cook.match(/class="ck-note"/g) || []).length);
  assert.equal((cook.match(/<li/g) || []).length, 20);
});

test('メニューのカードの中の文字（品名・札・説明・アレルゲン・入数と値段・目安・種類・カートに追加）は、全部訳がある', () => {
  assert.equal(cards.length, 10);
  const texts = cardTexts();
  assert(texts.length > 150, String(texts.length));
  for (const t of texts) all(t, 'カード');
});

test('top.js が後から書く字（カートの札・下の帯）も、全部訳がある', () => {
  // カードの「カートに ○個入×1」：注文フォームの全部の行の入数の札で
  const kinds = ['', '生冷凍 ', '調理済み '];
  for (const label of new Set(rows.map(r => r.sizeLabel))) {
    for (const kind of kinds) {
      all('カートに ' + kind + label + '×1', 'カートの札');
      all(kind + label + '×12・', 'カートの札');
    }
  }
  assert.match(js, /\(count \? '' : 'カートに '\) \+ \(tag \? tag \+ ' ' : ''\) \+ \(r\.dataset\.sizeLabel \|\| ''\) \+ '×' \+ q/);
  // 下の帯：top.js に書いてある文と同じ文を訳せること（top.js の文を変えたら、ここが落ちる）
  for (const part of ["'ご注文は税込¥' + MIN_ORDER_SUBTOTAL.toLocaleString() + 'から（あと¥'", "'送料は別途ご案内します'", "'送料無料まで あと¥'",
    "'送料無料になりました'", "'対象地域は送料無料です'", "label.textContent = '注文へ進む'", '<span class="nw">注文内容を</span><span class="nw">確認する</span>']) {
    assert(js.includes(part), 'top.js の文が変わった: ' + part);
  }
  for (const t of ['ご注文は税込¥2,000から（あと¥1,240）', '送料は別途ご案内します', '送料無料まで あと¥7,240', '送料無料になりました', '対象地域は送料無料です',
    '注文へ進む', '注文内容を', '確認する', '/ 4個（税込）', '/ 140g（税込）', '/ 1袋30個入（税込）']) all(t, '下の帯');
  // 値段の同期（催事アプリ）が書く単位が知らない形でも、税込の表記は訳して出す
  assert.equal(L.translate('/ 5本（税込）', 'en'), '/ 5本 (tax incl.)');
});

test('読み上げ用の名前（カートに追加・数量・サイズ・種類）も、全部の品と入数で訳せる', () => {
  for (const r of rows) {
    for (const tail of ['の数量', 'を1つ減らす', 'を取り消す', 'を1つ増やす']) {
      for (const lang of FOREIGN) assert(L.translateLabel(r.name + ' ' + r.sizeLabel + tail, lang), r.name + ' ' + r.sizeLabel + tail + ' ' + lang);
    }
  }
  for (const b of cards) {
    for (const m of b.matchAll(/aria-label="([^"]*(?:をカートに追加|のサイズ|の種類))"/g)) {
      for (const lang of FOREIGN) assert(L.translateLabel(m[1], lang), m[1] + ' ' + lang);
    }
  }
  assert.equal(L.translateLabel('肉焼売【調理済み冷凍】 8個入を1つ増やす', 'en'), 'Pork Shumai (Precooked) 8 pcs: add 1');
  assert.equal(L.translateLabel('知らない品をカートに追加', 'en'), null);
});

test('表に無い文は訳さない（日本語のまま出す）。日本語を選んだ時も訳さない', () => {
  assert.equal(L.translate('表に無い文です', 'en'), null);
  assert.equal(L.translate('肉焼売', 'ja'), null);
  assert.equal(L.translate('肉焼売', 'fr'), null);
  assert.equal(L.translate('肉焼売', 'toString'), null);
  assert.equal(L.translate('constructor', 'en'), null);
  assert.equal(L.translate('小麦・知らない物', 'en'), null, 'アレルゲンは1つでも知らない名前があれば、並びごと日本語のまま');
});

test('表の形：どの行も4つの言葉が揃っていて、空の訳が無い', () => {
  assert.deepEqual(L.LANGS, ['ja', 'en', 'zh-Hans', 'ko', 'vi']);
  for (const [name, table] of [['T', L.T], ['ALLERGEN', L.ALLERGEN]]) {
    for (const [ja, row] of Object.entries(table)) {
      assert.equal(row.length, 4, name + ': ' + ja);
      row.forEach((t, i) => assert(typeof t === 'string' && t.trim() !== '', name + ': ' + ja + ' [' + i + ']'));
    }
  }
  assert.equal(L.NOTE.length, 4);
  // 表の日本語は、今の画面か top.js のどこかにある（使わなくなった行を残さない）
  const hay = norm(html) + js;
  for (const ja of Object.keys(L.T)) assert(hay.includes(ja), '使っていない行: ' + ja);
});

test('数字（温度・時間・ワット数・個数）は、どの言葉でも日本語と同じ', () => {
  // 味の説明の「1度（＝一度）」は、数字で書かない言葉がある（once・一次・한 번・một lần）ので、ここだけは比べない
  const WORDY = ja => /1度/.test(ja);
  let checked = 0;
  for (const [ja, row] of Object.entries(L.T)) {
    if (WORDY(ja)) continue;
    row.forEach((t, i) => assert.equal(digits(t), digits(ja), FOREIGN[i] + ': ' + ja + ' → ' + t));
    checked++;
  }
  assert(checked > 80, String(checked));
  // 画面の文・top.js が書く形でも同じ
  for (const ja of [...cardTexts(), ...markedTexts(), 'カートに 調理済み 12個入×3・', 'ご注文は税込¥2,000から（あと¥1,240）', '送料無料まで あと¥7,240', '2袋 ¥7,500', '280g ¥1,520']) {
    if (WORDY(ja)) continue;
    all(ja).forEach((t, i) => assert.equal(digits(t), digits(ja), FOREIGN[i] + ': ' + ja + ' → ' + t));
  }
  // 単位も落とさない：ワット数・温度・時間
  const row = k => { const hit = Object.keys(L.T).filter(ja => ja.includes(k)); assert(hit.length, k); return hit.flatMap(ja => L.T[ja]); };
  for (const t of row('500W')) assert.match(untag(t), /500W/);
  for (const t of row('180度')) assert.match(untag(t), /180(°C|度|도)/);
  for (const t of row('15分')) assert.match(untag(t), /15 ?(min|minutes|分钟|분|phút)/);
  for (const t of row('1分10秒')) assert.match(untag(t), /1 ?(min|分|분|phút) ?10 ?(sec|秒|초|giây)/);
  for (const t of row('1分30秒')) assert.match(untag(t), /1 ?(min|分|분|phút) ?30 ?(sec|秒|초|giây)/);
  for (const t of row('2〜3分')) assert.match(untag(t), /2[–～~]3 ?(min|分钟|분|phút)/);
  for (const t of row('5〜6分')) assert.match(untag(t), /5[–～~]6 ?(min|分钟|분|phút)/);
});

test('太字・数字の強調の形は、訳しても日本語と同じ（温め方の手順）', () => {
  const tags = s => (s.match(/<[^>]+>/g) || []).sort().join('');
  for (const [ja, row] of Object.entries(L.T)) {
    if (!/</.test(ja)) { row.forEach(t => assert(!/[<>]/.test(t), ja)); continue; }
    row.forEach((t, i) => assert.equal(tags(t), tags(ja), FOREIGN[i] + ': ' + ja));
  }
});

test('値段（¥）は訳しても同じ額。税込の表記も訳す', () => {
  for (const b of cards) {
    for (const m of b.matchAll(/class="sz[^>]*data-t="([^"]*)"/g)) {
      const yen = m[1].match(/¥[\d,]+$/)[0];
      all(m[1]).forEach(t => assert(t.endsWith(' ' + yen), m[1] + ' → ' + t));
    }
  }
  assert.deepEqual(all('/ 4個（税込）'), ['/ 4 pcs (tax incl.)', '/ 4个（含税）', '/ 4개 (세금 포함)', '/ 4 cái (đã gồm thuế)']);
  assert.deepEqual(all('1個 ¥513'), ['1 pc ¥513', '1个 ¥513', '1개 ¥513', '1 cái ¥513']);
  assert.deepEqual(all('2袋 ¥7,500'), ['2 bags ¥7,500', '2袋 ¥7,500', '2봉지 ¥7,500', '2 túi ¥7,500']);
  assert.deepEqual(all('カートに 調理済み 8個入×2'), ['In cart: Precooked 8 pcs ×2', '购物车：已熟制 8个装×2', '장바구니: 조리 완료 8개입×2', 'Trong giỏ: Đã nấu chín gói 8 cái ×2']);
});

test('アレルゲンは1つずつ訳して、その言葉の区切りでつなぐ', () => {
  assert.deepEqual(all('小麦・卵・ごま・大豆・豚肉'), ['Wheat, Egg, Sesame, Soy, Pork', '小麦、鸡蛋、芝麻、大豆、猪肉', '밀, 달걀, 참깨, 대두, 돼지고기', 'Lúa mì, Trứng, Mè (vừng), Đậu nành, Thịt heo']);
  // 画面に出てくるアレルゲンの名前は、全部表にある
  const names = new Set();
  for (const b of cards) for (const m of b.matchAll(/<p class="alg-tx"><strong>[^<]*<\/strong>([^<]*)/g)) m[1].split('・').forEach(n => names.add(n.trim()));
  assert(names.size >= 11, String(names.size));
  for (const n of names) assert(L.ALLERGEN[n], n);
});

test('書かない言葉（手作り・手包み・無添加・不使用 に当たる言葉）が、どの言葉にも無い。絵文字も無い', () => {
  const BAD = [/手作り|手包み|無添加|不使用/,
    /hand[\s-]?(made|crafted|wrapped|folded|rolled)|home[\s-]?made|artisan|additive|preservative|\b[a-z]+-free\b|not? (use|add)|no added|msg/i,
    /手工|手作|手包|亲手|純手|纯手|无添加|零添加|不添加|不使用|未使用|不含/,
    /수제|손수|손으로|무첨가|첨가물|불사용|사용하지|넣지 않/,
    /thủ công|làm tay|bằng tay|tự tay|gói tay|phụ gia|chất bảo quản|không sử dụng|không dùng/i];
  const texts = [];
  for (const row of Object.values(L.T)) texts.push(...row);
  for (const row of Object.values(L.ALLERGEN)) texts.push(...row);
  texts.push(...L.NOTE);
  for (const ja of ['4個 ¥855', '/ 4個（税込）', 'カートに 生冷凍 4個入×1・', 'ご注文は税込¥2,000から（あと¥1,240）', '送料無料まで あと¥7,240']) texts.push(...all(ja));
  for (const lang of FOREIGN) for (const tail of ['をカートに追加', 'の数量', 'を1つ減らす', 'を取り消す', 'を1つ増やす', 'のサイズ', 'の種類']) texts.push(L.translateLabel('肉焼売' + tail, lang));
  for (const t of texts) for (const re of BAD) assert(!re.test(untag(t)), '書かない言葉: ' + t);
  // 日本語の「手作りの」がある説明（肉まん）は、訳にその言葉を入れていない
  const nikuman = Object.keys(L.T).filter(ja => ja.includes('手作り'));
  for (const ja of nikuman) for (const t of L.T[ja]) for (const re of BAD) assert(!re.test(t), t);
  // i18n.js そのもの（コメントを除く）にも、書かない言葉と絵文字が無い
  const code = src.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
  const keys = Object.keys(L.T).join('\n');
  for (const word of ['不使用', '無添加', '手包み']) assert(!code.includes(word), 'i18n.js に「' + word + '」');
  assert.equal((code.match(/手作り/g) || []).length, (keys.match(/手作り/g) || []).length, '「手作り」は、今の画面の日本語（引くための元の文）にだけある');
  const emoji = src.match(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B50}\u{2B55}\u{FE0F}]/u);
  assert.equal(emoji, null, 'i18n.js に絵文字: ' + (emoji && emoji[0]));
});

test('注文フォームの手前の一文：その言葉で「画面は日本語・お届けは日本国内のみ・LINEで問い合わせ」', () => {
  const need = [[/in Japanese/, /within Japan only/], [/日文/, /仅限日本国内/], [/일본어/, /일본 국내만/], [/tiếng Nhật/, /trong nước Nhật/]];
  L.NOTE.forEach((t, i) => {
    for (const re of need[i]) assert.match(t, re);
    assert.match(t, /LINE/);
    assert.match(t, /<a href="https:\/\/lin\.ee\/wbAZif6" target="_blank" rel="noopener">/);
  });
  assert(html.includes('href="https://lin.ee/wbAZif6"'), '公式LINEの行き先が画面と同じ');
  // 置き場所：注文フォームの章の中の頭（最初は隠してある）。注文フォームの章は日本語のまま（lang="ja"）
  const a = html.indexOf('<section class="ord" id="orderform" data-ch="肆" lang="ja">');
  const note = html.indexOf('<p class="lang-note" id="langNote" hidden></p>');
  assert(a > 0 && note > a && note < html.indexOf('<div class="ship rv">') && note < html.indexOf('id="orderItems"'));
  // 注文フォームの中には、訳す目印を付けない（章の見出しだけ）
  const form = html.slice(html.indexOf('<div class="ord-grid">'), html.indexOf('</section>', a));
  assert(!form.includes('data-i18n'), '注文フォームの中に訳す目印がある');
});

test('切り替えの部品：5つの言葉・最初は日本語・JSが動かない時は出さない・広告よけに隠される名前を使わない', () => {
  const box = html.slice(html.indexOf('<details class="lang" id="langBox" hidden>'), html.indexOf('<details class="mnav">'));
  assert(box.length > 100, '上の帯の切り替えが無い（メニューの手前）');
  const rowAt = html.indexOf('<li class="mn-lang" id="langRow" hidden>');
  assert(rowAt > 0);
  const row = html.slice(rowAt, html.indexOf('</li>', rowAt));
  for (const part of [box, row]) {
    const got = [...part.matchAll(/<button type="button" class="lang-b" data-lang="([^"]+)" lang="([^"]+)" aria-pressed="(true|false)">([^<]+)<\/button>/g)];
    assert.deepEqual(got.map(m => m[1]), L.LANGS);
    assert.deepEqual(got.map(m => m[2]), L.LANGS);
    assert.deepEqual(got.map(m => m[3]), ['true', 'false', 'false', 'false', 'false']);
    assert.deepEqual(got.map(m => m[4]), ['日本語', 'English', '中文', '한국어', 'Tiếng Việt']);
    assert.match(part, /<svg viewBox="0 0 26 26" aria-hidden="true"><circle/);
    assert.match(part, /Language/);
  }
  assert.match(html, /<html lang="ja">/);
  const AD_LIKE = /^(ad|ads|adds|add|advert\w*|banner\w*|sponsor\w*|promo\w*)$|^(ad|ads)[-_]/i;
  for (const name of ['lang', 'lang-list', 'lang-b', 'lang-note', 'mn-lang', 'mn-lang-t', 'mn-lang-bs', 'langBox', 'langRow', 'langNote', 'aikaLang']) assert(!AD_LIKE.test(name), name);
  // i18n.js が探す部品の名前（探す先の一覧と id）
  const sels = [...src.matchAll(/var (?:TEXT|HTML|LABEL|WATCH)_SEL = ([^;]+);/g)].map(m => m[1]).join(' ');
  assert(sels.length > 200);
  for (const m of sels.matchAll(/[.#]([A-Za-z][\w-]*)/g)) assert(!AD_LIKE.test(m[1]), 'i18n.js が探す名前: ' + m[1]);
  for (const m of src.matchAll(/getElementById\('([^']+)'\)/g)) { assert(!AD_LIKE.test(m[1]), m[1]); assert(new RegExp('\\sid="' + m[1] + '"').test(html), 'id が無い: ' + m[1]); }
  assert.doesNotMatch(src, /['"][.#](ad|ads|add|adds)\b/);
});

test('部品の読み込み：i18n.js は top.js の後。版の目印は3つ揃っている。外の部品は読まない', () => {
  const m = html.match(/<link rel="stylesheet" href="top\.css\?v=(\w+)">[\s\S]*<script src="top\.js\?v=(\w+)" defer><\/script>\n(?:<!--[^>]*-->\n)?<script src="i18n\.js\?v=(\w+)" defer><\/script>/);
  assert(m, 'i18n.js の読み込みが top.js の直後に無い');
  assert.equal(m[1], m[2]); assert.equal(m[2], m[3]);
  assert.doesNotMatch(src.replace(/https:\/\/lin\.ee\/wbAZif6/g, ''), /https?:\/\//, 'i18n.js が外の場所を読んでいる');
  assert.doesNotMatch(src, /fetch\(|XMLHttpRequest|import\(/);
});

test('日本語のままのお客様には何もしない／選んだ言葉は端末に覚える／<html lang> を切り替える', () => {
  assert.match(src, /if \(lang === 'ja' && was === 'ja'\) return;\s+\/\/ 日本語のままのお客様には何もしない/);
  assert.match(src, /root\.localStorage\.setItem\(STORE_KEY, lang\)/);
  assert.match(src, /root\.localStorage\.getItem\(STORE_KEY\) \|\| 'ja'/);
  assert.match(src, /doc\.documentElement\.setAttribute\('lang', lang\)/);
  assert.doesNotMatch(src, /navigator\.language/, '端末の言葉で自動では切り替えない');
  // 知らない値が保存されていても日本語に戻る
  assert.match(src, /if \(LANGS\.indexOf\(lang\) === -1\) lang = 'ja';/);
});

test('top.js は、訳された画面の字ではなく日本語の元の字で引く（種類の名前・イチオシの値段）', () => {
  assert.match(js, /const tag = ads\.length > 1 && kinds\[k\] \? \(kinds\[k\]\.dataset\.ja \|\| kinds\[k\]\.textContent\)\.trim\(\) : '';/);
  assert.match(js, /const p = map\[\(featuredTitle\.dataset\.ja \|\| featuredTitle\.textContent\)\.trim\(\)\];/);
  assert.match(src, /el\.setAttribute\('data-ja', first\)/);
});

test('書体：外国語の間は「Aika Mincho」（日本語の字だけの書体）を使わず、言葉ごとの並びにする。日本語の所は今までどおり', () => {
  const rule = lang => { const m = css.match(new RegExp(':lang\\(' + lang + '\\)\\{([^}]*)\\}')); assert(m, lang); return m[1]; };
  for (const lang of ['en', 'vi', 'zh', 'ko']) {
    const r = rule(lang);
    assert.match(r, /--serif:/); assert.match(r, /--sans:/);
    assert(!r.includes('Aika Mincho'), lang + ' の並びに Aika Mincho');
  }
  assert.match(rule('zh'), /Songti SC|PingFang SC/);
  assert.match(rule('zh'), /--serif:"Times New Roman","Songti SC"/, '「¥」が空白にならないよう、欧文の書体を先に');
  assert.match(rule('ko'), /Apple SD Gothic Neo/); assert.match(rule('ko'), /Malgun Gothic/);
  assert.match(rule('vi'), /Times New Roman/);
  const root0 = css.match(/:root\{\n([\s\S]*?)\n\}/)[1];
  const ja = rule('ja');
  for (const name of ['--serif', '--sans']) {
    const want = root0.match(new RegExp(name + ':([^;]+);'))[1];
    assert(ja.replace(/\s+/g, ' ').includes(name + ':' + want), '日本語の所の ' + name + ' が :root と違う');
  }
  assert(css.includes(':where([lang]){font-family:var(--sans)}'));
  assert(css.includes(':where([lang="ja"]){word-break:normal;overflow-wrap:normal}'));
  // 日本語のまま残す所には lang="ja" が付いている
  for (const part of ['<a href="#top" class="brand" lang="ja">', '<h1 class="hero-title" lang="ja">', '<section class="about" id="about" data-ch="壱" lang="ja">',
    '<div class="note rv" lang="ja">', '<section class="sch" id="schedule" data-ch="陸" lang="ja">', '<section class="how" id="order" data-ch="漆" lang="ja">',
    '<section class="ct" id="contact" data-ch="捌" lang="ja">', '<footer class="ft" data-ch="華" lang="ja">']) assert(html.includes(part), part);
});
