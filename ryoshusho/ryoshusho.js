// 電子領収書のページ（2026-12-18 下書き）
// ご注文ごとの専用リンク（https://aikaro.jp/ryoshusho/#t=…）で開く。
// 合図（#t= の後ろ）は URL の # の後ろなので、このページの置き場（GitHub Pages）には送られない。
// 合図は催事アプリの受け口へ「本文」で送り、出せるか・中身はサーバーが決める。
// 画面に出す字はすべて textContent で入れる（宛名・品名をそのまま HTML として扱わない）。
(function () {
  'use strict';

  var PROD_HOSTS = ['aikaro.jp', 'www.aikaro.jp'];
  var isProd = PROD_HOSTS.indexOf(window.location.hostname) !== -1;
  // 手元の確認では「いま開いている場所」（確認用サーバー）を見に行く。本番の催事アプリへは行かない
  var API = (isProd ? 'https://akira042425-1.onrender.com' : window.location.origin)
    + '/orders/api/receipt';

  var $ = function (id) { return document.getElementById(id); };
  var msg = $('rsMsg');
  var form = $('rsForm');
  var err = $('rsErr');
  var submitBtn = $('rsSubmit');
  var done = $('rsDone');
  var view = $('rcView');
  var sheet = $('rcSheet');

  function readToken() {
    var m = /(?:^|[#&])t=([A-Za-z0-9_-]{40,64})(?:&|$)/.exec(window.location.hash || '');
    return m ? m[1] : '';
  }
  var token = readToken();

  function yen(n) { return Number(n || 0).toLocaleString('ja-JP'); }

  function setMsg(text) {
    msg.textContent = text || '';
    msg.hidden = !text;
  }

  function post(path, body) {
    return fetch(API + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      cache: 'no-store',
      referrerPolicy: 'no-referrer',
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (data) {
        return { status: r.status, data: data || {} };
      });
    });
  }

  var NETWORK_MSG = '通信できませんでした。電波の良い所で、もう一度このページをお開きください。';

  function showState(data) {
    form.hidden = true;
    done.hidden = true;
    if (data.state === 'ready') {
      setMsg('宛名を入れて「領収書を発行する」を押してください。');
      var note = $('rsIssuedNote');
      if (data.issued_count > 0) {
        note.textContent = 'このご注文の領収書は発行済みです（' + data.issued_count
          + '回）。もう一度発行すると「再発行」と入ります。';
        note.hidden = false;
      } else {
        note.hidden = true;
      }
      if (!$('rsName').value) $('rsName').value = data.default_name || '';
      form.hidden = false;
      return;
    }
    setMsg(data.message || NETWORK_MSG);
  }

  function fitSheet() {
    if (view.hidden) return;
    sheet.style.transform = '';
    var w = sheet.offsetWidth;
    var box = view.parentNode;
    var cs = window.getComputedStyle(box);
    var avail = box.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
    var scale = Math.min(1, avail / w);
    sheet.style.transform = scale < 1 ? 'scale(' + scale + ')' : '';
    view.style.width = Math.floor(w * scale) + 'px';
    view.style.height = Math.ceil(sheet.offsetHeight * scale) + 'px';
  }

  function cell(tr, text, className) {
    var td = document.createElement('td');
    if (className) td.className = className;
    td.textContent = text;
    tr.appendChild(td);
  }

  function renderReceipt(rc) {
    $('issue-date').textContent = rc.issue_date;
    $('reissue').textContent = rc.reissue ? '（再発行）' : '';
    $('customer').textContent = rc.addressee;
    $('paymethod').textContent = rc.pay_method;
    var rows = $('rows');
    rows.textContent = '';
    rc.items.forEach(function (it) {
      var tr = document.createElement('tr');
      cell(tr, it.name);
      cell(tr, it.qty, 'num');
      cell(tr, '¥' + yen(it.price), 'yen');
      rows.appendChild(tr);
    });
    // 紙の型と同じ：送料が0円なら行を出さない
    if (rc.shipping && rc.shipping.price > 0) {
      var tr = document.createElement('tr');
      cell(tr, rc.shipping.label);
      cell(tr, '1', 'num');
      cell(tr, '¥' + yen(rc.shipping.price), 'yen');
      rows.appendChild(tr);
    }
    $('total').textContent = yen(rc.total);
    $('sum-items').textContent = yen(rc.sum_items);
    $('sum-ship').textContent = yen(rc.sum_ship);
    $('sum-all').textContent = yen(rc.total);
    $('t8').textContent = yen(rc.t8);
    $('v8').textContent = yen(rc.v8);
    $('t10').textContent = yen(rc.t10);
    $('v10').textContent = yen(rc.v10);
    view.hidden = false;
    fitSheet();
  }

  function load() {
    if (!token) {
      setMsg('このリンクは使えません。お手数ですが、ご注文確認のメールに記載のリンクからもう一度お開きいただくか、お問い合わせください。');
      return;
    }
    post('/status', { t: token }).then(function (res) {
      showState(res.data);
    }).catch(function () { setMsg(NETWORK_MSG); });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    err.hidden = true;
    submitBtn.disabled = true;
    post('/issue', {
      t: token,
      company: $('rsCompany').value,
      name: $('rsName').value,
    }).then(function (res) {
      submitBtn.disabled = false;
      var data = res.data;
      if (data.state === 'issued' && data.receipt) {
        form.hidden = true;
        setMsg('領収書を発行しました。下の「印刷する・PDFで保存する」から保存できます。');
        done.hidden = false;
        renderReceipt(data.receipt);
        view.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      if (data.state === 'bad_input') {
        err.textContent = data.message;
        err.hidden = false;
        return;
      }
      showState(data);
    }).catch(function () {
      submitBtn.disabled = false;
      err.textContent = NETWORK_MSG;
      err.hidden = false;
    });
  });

  $('rsPrint').addEventListener('click', function () { window.print(); });
  $('rsAgain').addEventListener('click', function () {
    view.hidden = true;
    done.hidden = true;
    load();
  });
  window.addEventListener('resize', fitSheet);

  load();
})();
