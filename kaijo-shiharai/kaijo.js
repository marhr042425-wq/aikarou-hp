// 会場でのお支払い（見本・2026-12-13）
// 催事の会場でQRを読んだお客様が、金額を入れてカードで払うページ。
// 住所・送料・お名前・最低金額・ポイント・注文メールは一切なし（HPのご注文とは別枠）。
//
// 【大事】支払いの成立を決めるのはサーバー（Stripe の合図か、サーバーが Stripe に直接たずねた結果）だけ。
// 完了画面は、サーバーが「払われた」と答えた時だけ「お支払い完了」を出す。
//
// 印（?c=…）：QRごとの推測できない印。どの催事の売上かをサーバーが見分ける。
(function () {
  'use strict';

  var PROD_HOSTS = ['aikaro.jp', 'www.aikaro.jp'];
  var isProd = PROD_HOSTS.indexOf(window.location.hostname) !== -1;
  // 手元の確認では、手元で動かした催事アプリ（127.0.0.1:5055）を見に行く
  var API = isProd
    ? 'https://akira042425-1.onrender.com/kaijo-pay'
    : 'http://127.0.0.1:5055/kaijo-pay';
  // 完了画面で「時間が経っている」と知らせるまでの分
  var STALE_MINUTES = 15;

  var params = new URLSearchParams(window.location.search);
  var code = params.get('c') || '';
  var piFromUrl = params.get('pi') || params.get('payment_intent') || '';

  var $ = function (id) { return document.getElementById(id); };
  var info = null;
  var stripe = null;
  var elements = null;
  var current = null; // { pi, amount, client_secret }

  function show(id) {
    ['kpLoading', 'kpClosed', 'kpStep1', 'kpStep2', 'kpStep3'].forEach(function (s) {
      $(s).hidden = (s !== id);
    });
    window.scrollTo(0, 0);
  }
  function yen(n) { return '¥' + Number(n).toLocaleString('ja-JP'); }
  function closed(msg) { $('kpClosedMsg').textContent = msg; show('kpClosed'); }
  function toHalf(s) {
    return String(s || '').replace(/[０-９]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    }).replace(/[^0-9]/g, '');
  }

  // ---------- ① 金額 ----------
  function amountValue() {
    var v = toHalf($('kpAmount').value);
    return v ? parseInt(v, 10) : 0;
  }
  function checkAmount() {
    var n = amountValue();
    var ok = info && n >= info.min_amount && n <= info.max_amount;
    $('kpNext').disabled = !ok;
    $('kpNext').textContent = n ? yen(n) + ' をカードで払う' : 'カードで払う';
    $('kpErr1').textContent = (n && info && n > info.max_amount)
      ? info.max_amount.toLocaleString('ja-JP') + '円までです。それ以上はスタッフにお声がけください。' : '';
  }
  $('kpAmount').addEventListener('input', function () {
    var n = amountValue();
    this.value = n ? n.toLocaleString('ja-JP') : '';
    checkAmount();
  });

  $('kpNext').addEventListener('click', function () {
    var n = amountValue();
    var btn = this;
    btn.disabled = true;
    $('kpErr1').textContent = '';
    fetch(API + '/api/create-intent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ c: code, amount: n }),
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (b) { return { ok: r.ok, b: b }; });
    }).then(function (res) {
      if (!res.ok) throw new Error(res.b.error || 'カード払いの準備ができませんでした。');
      current = { pi: res.b.payment_intent, amount: res.b.amount, client_secret: res.b.client_secret };
      $('kpAmount2').textContent = yen(current.amount);
      $('kpPay').textContent = yen(current.amount) + ' を支払う';
      // 言葉を消すのは入力欄を作る「前」。読み込めなかった時の言葉を残すため
      // （2026-12-14 公開用の鍵の食い違いで、言葉が出た直後に消えていた）
      $('kpErr2').textContent = '';
      mountCard(res.b.publishable_key);
      show('kpStep2');
    }).catch(function (e) {
      $('kpErr1').textContent = (e && e.message && e.message !== 'Failed to fetch')
        ? e.message : '通信がうまくいきませんでした。電波の良い所で、もう一度お試しください。';
      checkAmount();
    });
  });

  // ---------- ② カード ----------
  // 入力欄を読み込めなかった時は、言葉を残し、支払うボタンを押せなくする
  var cardBroken = false;
  function cardLoadFailed(why) {
    cardBroken = true;
    if (window.console) console.warn('kaijo card load error', why || '');
    $('kpErr2').textContent = 'カードの入力欄を読み込めませんでした。ページを読み込み直してください。'
      + '直らない時は、お手数ですが別のお支払い方法をお願いします。';
    $('kpPay').disabled = true;
  }
  function mountCard(pk) {
    cardBroken = false;
    $('kpPay').disabled = false;
    if (!window.Stripe || !pk) {
      cardLoadFailed(!window.Stripe ? 'no Stripe.js' : 'no publishable key');
      return false;
    }
    var pe;
    try {
      stripe = stripe || window.Stripe(pk);
      elements = stripe.elements({
        clientSecret: current.client_secret,
        locale: 'ja',
        appearance: {
          theme: 'night',
          variables: {
            colorPrimary: '#FFD27A', colorBackground: '#16161C', colorText: '#EDEBE6',
            colorDanger: '#FF9C94', fontSizeBase: '16px', borderRadius: '2px',
          },
        },
      });
      pe = elements.create('payment', {
        layout: 'tabs',
        // お名前・住所などは聞かない（カードの番号・期限・裏の3桁だけ）
        fields: { billingDetails: { name: 'never', email: 'never', phone: 'never', address: 'never' } },
        wallets: { applePay: 'auto', googlePay: 'auto', link: 'never' },
      });
    } catch (e) {
      cardLoadFailed('elements failed ' + (e && e.message));
      return false;
    }
    // 鍵の種類の食い違いなどで入力欄そのものが出ない時（Stripe の loaderror）
    pe.on('loaderror', function (ev) {
      cardLoadFailed('loaderror ' + ((ev && ev.error && ev.error.type) || ''));
    });
    $('payment-element').innerHTML = '';
    pe.mount('#payment-element');
    return true;
  }

  $('kpBack').addEventListener('click', function () {
    current = null;
    show('kpStep1');
    checkAmount();
  });

  $('kpPay').addEventListener('click', function () {
    if (cardBroken || !stripe || !elements || !current) return;
    var btn = this;
    btn.disabled = true;
    $('kpErr2').textContent = '';
    var back = window.location.origin + window.location.pathname
      + '?c=' + encodeURIComponent(code) + '&pi=' + encodeURIComponent(current.pi);
    stripe.confirmPayment({
      elements: elements,
      redirect: 'if_required',
      confirmParams: {
        return_url: back,
        payment_method_data: { billing_details: { name: '', email: '', phone: '',
          address: { country: 'JP', line1: '', line2: '', city: '', state: '', postal_code: '' } } },
      },
    }).then(function (res) {
      if (res.error) {
        if (window.console) console.warn('kaijo confirm error', res.error.type, res.error.code || '', res.error.message || '');
        btn.disabled = cardBroken;
        $('kpErr2').textContent = res.error.type === 'validation_error'
          ? 'カードの情報を最後まで入れてください。'
          : res.error.code === 'payment_intent_unexpected_state'
            // カードの失敗が3回続いて、この支払いを取り消した時
            ? 'このお支払いは受け付けを終了しました。お手数ですが、スタッフにお声がけください。'
            : 'お支払いができませんでした。カードをお確かめのうえ、もう一度お試しいただくか、別のお支払い方法をお願いします。';
        return;
      }
      goDone(current.pi);
    }).catch(function (e) {
      if (window.console) console.warn('kaijo confirm exception', e && e.message);
      if (cardBroken) return; // 読み込めなかった言葉を上書きしない
      btn.disabled = false;
      $('kpErr2').textContent = 'お支払いができませんでした。もう一度お試しください。';
    });
  });

  // ---------- ③ 完了 ----------
  var serverOffset = 0; // サーバーの時計 − この端末の時計（ミリ秒）
  var paidAtMs = 0;
  function parseJst(s) { // 'YYYY-MM-DD HH:MM:SS'（日本時間）
    return s ? new Date(s.replace(' ', 'T') + '+09:00').getTime() : 0;
  }
  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function tick() {
    var now = new Date(Date.now() + serverOffset);
    var j = new Date(now.getTime() + 9 * 3600 * 1000); // 日本時間で表示
    $('kpClock').textContent = pad(j.getUTCHours()) + ':' + pad(j.getUTCMinutes()) + ':' + pad(j.getUTCSeconds());
    if (paidAtMs) {
      var sec = Math.max(0, Math.floor((now.getTime() - paidAtMs) / 1000));
      var m = Math.floor(sec / 60);
      var el = $('kpElapsed');
      el.textContent = 'お支払いから ' + m + '分' + pad(sec % 60) + '秒';
      var stale = m >= STALE_MINUTES;
      el.className = 'kp-elapsed' + (stale ? ' old' : '');
      $('kpStep3').classList.toggle('stale', stale);
      if (stale) el.textContent += '（時間が経っています）';
    }
  }

  function goDone(pi) {
    show('kpStep3');
    history.replaceState(null, '', '?c=' + encodeURIComponent(code) + '&pi=' + encodeURIComponent(pi));
    setInterval(tick, 250);
    tick();
    poll(pi, 0);
  }

  function poll(pi, n) {
    fetch(API + '/api/status?pi=' + encodeURIComponent(pi), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (b) {
        if (b.server_now) serverOffset = parseJst(b.server_now) - Date.now();
        if (b.status === 'succeeded') {
          $('kpState').textContent = 'お支払い完了';
          $('kpState').className = 'kp-state ok';
          $('kpDoneAmount').textContent = yen(b.amount);
          $('kpDoneVenue').textContent = b.venue || '';
          $('kpReceipt').textContent = b.receipt_no || '―';
          $('kpPaidAt').textContent = (b.paid_at || '').slice(11, 16);
          paidAtMs = parseJst(b.paid_at);
          tick();
          return;
        }
        // 取り消し・知らない支払いは、もう払われることがないので見に行くのをやめる
        if (b.status === 'canceled' || b.status === 'unknown') {
          $('kpState').textContent = 'お支払いは完了していません';
          $('kpState').className = 'kp-state ng';
          return;
        }
        // 'failed'＝直前のカードが断られた。同じ支払いで別のカードで払い直して
        // 成功することがあるので、ここでは止めずに見に行き続ける（2026-12-13 巨匠の点検で直した）
        if (b.status === 'failed') {
          $('kpState').textContent = 'お支払いは完了していません（確認を続けています）';
          $('kpState').className = 'kp-state ng';
        }
        if (n < 40) setTimeout(function () { poll(pi, n + 1); }, 1500);
        else $('kpState').textContent = '確認に時間がかかっています。スタッフにお声がけください。';
      })
      .catch(function () {
        if (n < 40) setTimeout(function () { poll(pi, n + 1); }, 2000);
      });
  }

  // ---------- はじめ ----------
  if (!code) { closed('QRコードを読み直してください。'); return; }
  if (piFromUrl) { // 完了画面を開き直した時・本人確認から戻った時
    goDone(piFromUrl);
    return;
  }
  fetch(API + '/api/info?c=' + encodeURIComponent(code), { cache: 'no-store' })
    .then(function (r) { return r.json().catch(function () { return {}; }); })
    .then(function (b) {
      if (!b.open) { closed(b.message || 'このQRコードは使えません。スタッフにお声がけください。'); return; }
      info = b;
      $('kpVenue1').textContent = b.venue;
      $('kpVenue2').textContent = b.venue;
      $('kpRange').textContent = b.min_amount.toLocaleString('ja-JP') + '円から'
        + b.max_amount.toLocaleString('ja-JP') + '円まで';
      show('kpStep1');
      checkAmount();
    })
    .catch(function () { closed('通信がうまくいきませんでした。電波の良い所で、ページを読み込み直してください。'); });
})();
