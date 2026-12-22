// 会員の方の入口：PayPal の申し込みボタンと、ほかの端末から入るフォーム（2026-12-21）
// 秘密は入っていない。Client ID とプランID は公開してよい値。PayPal の Secret は Cloudflare の Worker の中だけ。
(() => {
  const API = 'https://holos-members.loveit-circus.workers.dev';
  const CLIENT_ID = 'BAA33GU7RPieCZGUC4hKwiesRg_4eW5-bBg1ERl-BEDgIm4hafhaU0CcyD9Wis3WWUGs1fjh01iEv6Dc40';
  const PLANS = { tsukuyomi: 'P-92332023A7775752PNMUO5OI', tamazusa: 'P-1AU23062674990440NMUO6AY' };
  // ご招待の方のプラン（コードを確かめた人にだけ出す。コードは申し込みに添えて、1人だけに結びつく）
  const INVITE = { tsukuyomi: 'P-1JS296758B5513824NMUO6PA', tamazusa: 'P-8N01681493405653FNMUO64Q' };
  const YEN = { tsukuyomi: ['888', '666'], tamazusa: ['3,333', '2,222'] };
  let code = '';
  const NAME = { tsukuyomi: '月読', tamazusa: '玉章' };
  const $ = s => document.querySelector(s);
  const g = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const st = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  function save(j, sid) {
    st('holos_sid', sid);
    st('holos_pass', JSON.stringify({ plan: j.plan, exp: j.exp }));
    if (j.until) st('holos-gift-until', String(j.until)); // プレゼントの終わる日（アプリの5日前のお知らせに使う）
    if (j.token) document.cookie = `holos_token=${j.token}; domain=.holos88.com; path=/; max-age=${7 * 86400}; secure; samesite=lax`;
  }
  async function verify(body) {
    const r = await fetch(API + '/verify', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) });
    return r.json();
  }
  const day = s => { const d = new Date(s * 1000); return `${d.getMonth() + 1}月${d.getDate()}日`; };

  // いまの状態（このブラウザで入っているか）
  function showNow() {
    let p = null; try { p = JSON.parse(g('holos_pass') || 'null'); } catch {}
    const el = $('#now'); if (!el) return;
    if (p && p.exp > Date.now() / 1000 && NAME[p.plan]) {
      el.innerHTML = `このブラウザでは、<b>${NAME[p.plan]}</b>で入っています。<a href="../open/">アプリをひらく</a>`;
      el.hidden = false;
    }
  }

  // 1) 申し込みボタン（PayPal の公式の部品）
  function buttons() {
    const s = document.createElement('script');
    s.src = `https://www.paypal.com/sdk/js?client-id=${CLIENT_ID}&vault=true&intent=subscription&locale=ja_JP&disable-funding=card`;
    s.setAttribute('data-namespace', 'paypal');
    s.onload = render;
    s.onerror = () => { $('#jm').textContent = 'PayPal のボタンを読みこめませんでした。通信の状態をご確認のうえ、ページを読みこみ直してください。'; };
    document.head.appendChild(s);
  }
  function render() {
    if (!window.paypal) return;
    Object.keys(PLANS).forEach(k => {
      const box = $('#pp-' + k); if (!box) return;
      box.innerHTML = '';
      paypal.Buttons({
        style: { shape: 'rect', color: 'black', label: 'subscribe', height: 46 },
        createSubscription: (_, a) => a.subscription.create(code ? { plan_id: INVITE[k], custom_id: code } : { plan_id: PLANS[k] }),
        onApprove: async ({ subscriptionID }) => {
          const m = $('#jm');
          st('holos_sid', subscriptionID);
          m.textContent = 'お申し込みを確かめています…';
          try {
            let j = await verify({ sid: subscriptionID });
            if (!j.ok) { await new Promise(r => setTimeout(r, 4000)); j = await verify({ sid: subscriptionID }); }
            if (j.ok) {
              save(j, subscriptionID);
              m.innerHTML = `お申し込みありがとうございます。<b>${NAME[j.plan]}</b>で入りました。<br>プロフィールID：<b>${subscriptionID}</b><br><small>ほかの端末で入るときに使います。控えておいてください（PayPal の「自動支払い」でも見られます）。</small><br><a class="btn sun" href="../open/">アプリをひらく</a>`;
              showNow();
            } else {
              m.innerHTML = `お申し込みは受けつけました。確かめに少し時間がかかっています。数分後に、上の「入る」から、申し込みのメールアドレスと次のIDで入ってください。<br>プロフィールID：<b>${subscriptionID}</b>`;
            }
          } catch {
            m.innerHTML = `お申し込みは受けつけました。通信がうまくいきませんでした。少し時間をおいて、上の「入る」から入ってください。<br>プロフィールID：<b>${subscriptionID}</b>`;
          }
          m.scrollIntoView({ block: 'center', behavior: 'smooth' });
        },
        onError: () => { $('#jm').textContent = 'PayPal とのやりとりがうまくいきませんでした。少し時間をおいて、もう一度お試しください。'; },
      }).render(box);
    });
  }

  // 3) ご招待のコード（?invite=12345678 でも入る）
  function inviteForm() {
    const f = $('#iv'); if (!f) return;
    const m = $('#ivm');
    const apply = async raw => {
      m.textContent = '確かめています…';
      try {
        const r = await fetch(API + '/invite', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: raw }) });
        const j = await r.json();
        if (!j.ok) { m.textContent = j.message || 'コードを確かめられませんでした。'; return; }
        code = j.code;
        Object.keys(YEN).forEach(k => { const y = $('#yen-' + k); if (y) y.innerHTML = `ご優待価格　月額 <b>${YEN[k][1]}</b>円<small>（税込）</small>`; });
        document.querySelector('.join').classList.add('is-invite');
        m.innerHTML = `ご招待のコードを確かめました。下のボタンから、<b>ご優待価格</b>でお申し込みいただけます。ご継続中は、ずっとこの価格のままです。`;
        render();
      } catch { m.textContent = 'いま確かめられません。少し時間をおいて、もう一度お試しください。'; }
    };
    f.addEventListener('submit', e => { e.preventDefault(); apply(f.code.value); });
    const q = new URLSearchParams(location.search).get('invite');
    if (q) { f.code.value = q.replace(/(\d{4})(\d{4})/, '$1 $2'); $("#ivd").open = true; apply(q); }
  }

  // 2) ほかの端末から入る
  function login() {
    const f = $('#f'); if (!f) return;
    f.addEventListener('submit', async e => {
      e.preventDefault();
      const email = f.email.value.trim(), sid = f.sid.value.trim().toUpperCase(), m = $('#m');
      m.textContent = '確かめています…';
      try {
        const j = await verify({ email, sid });
        if (j.ok) { save(j, sid); m.innerHTML = `${NAME[j.plan]}で入りました。<a href="../open/">アプリをひらく</a>`; showNow(); }
        else m.textContent = j.message || '入れませんでした。';
      } catch { m.textContent = 'いま確かめられません。少し時間をおいて、もう一度お試しください。'; }
    });
  }

  // 4) プレゼントの番号（えーちゃんのご友人へ。?gift=12345678 のリンクから来た方にだけ欄を出す）。PayPal は使わない
  function giftForm() {
    const f = $('#gf'); if (!f) return;
    const m = $('#gfm');
    const go = async raw => {
      m.textContent = '確かめています…';
      try {
        const r = await fetch(API + '/gift', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ code: raw }) });
        const j = await r.json();
        if (!j.ok) { m.textContent = j.message || '番号を確かめられませんでした。'; return; }
        save(j, j.sid);
        m.innerHTML = `プレゼントの番号で、<b>月読</b>に入りました。${day(j.until)}まで無料でお使いいただけます。<br><small>ほかの端末でも、同じ番号で入れます。続けてお使いになるときは、そのころにご案内します。</small><br><a class="btn sun" href="../open/">アプリをひらく</a>`;
        showNow();
      } catch { m.textContent = 'いま確かめられません。少し時間をおいて、もう一度お試しください。'; }
    };
    f.addEventListener('submit', e => { e.preventDefault(); go(f.code.value); });
    const q = new URLSearchParams(location.search).get('gift');
    if (q) { f.code.value = q.replace(/(\d{4})(\d{4})/, '$1 $2'); $('#gfd').hidden = false; $('#gfd').open = true; go(q); $('#gfd').scrollIntoView({ block: 'center' }); }
  }

  // 5) 会員の方が、大切な方を招待する（PayPal の月読・玉章の方だけ。ご招待した方が申し込んだら、ご自分もご優待価格に切りかえられる）
  function share() {
    const sec = $('#share'), sid = g('holos_sid') || '';
    if (!sec || !/^I-/.test(sid)) return;
    sec.hidden = false;
    const m = $('#sm'), box = $('#sbox');
    const post = (path, body) => fetch(API + path, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body) }).then(r => r.json());
    const show = async () => {
      m.textContent = '確かめています…';
      try {
        const j = await post('/mycode', { sid });
        if (!j.ok) { m.textContent = j.message || 'いま確かめられません。'; return; }
        const link = `https://www.holos88.com/app/members/?invite=${j.code}#join`;
        box.innerHTML = `<p>あなたのご招待のコード：<b class="code">${j.code.slice(0, 4)} ${j.code.slice(4)}</b></p><p class="lk">${link}</p><p><button class="btn small line" type="button" id="cp">リンクをコピーする</button></p><p class="sm">${j.max}名さままでお使いいただけます（いま${j.used}名さま）。</p>` + (j.canRevise ? `<p class="sm">ご招待した方のお申し込みを確かめました。あなたのお支払いも、ご優待価格に切りかえられます。PayPal の画面で、1回承認してください。</p><p><button class="btn sun" type="button" id="rv">ご優待価格に切りかえる</button></p>` : '');
        box.hidden = false; m.textContent = '';
        $('#cp').onclick = async () => { try { await navigator.clipboard.writeText(link); m.textContent = 'リンクをコピーしました。'; } catch { m.textContent = 'コピーできませんでした。上のリンクを長押しして、コピーしてください。'; } };
        const rv = $('#rv');
        if (rv) rv.onclick = async () => {
          m.textContent = 'PayPal の画面をひらいています…';
          try { const k = await post('/revise', { sid, back: location.origin + location.pathname }); if (k.ok) location.href = k.approve; else m.textContent = k.message; }
          catch { m.textContent = 'いま切りかえられません。少し時間をおいて、もう一度お試しください。'; }
        };
      } catch { m.textContent = 'いま確かめられません。少し時間をおいて、もう一度お試しください。'; }
    };
    $('#shareBtn').onclick = show;
    if (new URLSearchParams(location.search).get('revised')) {
      m.textContent = 'ご優待価格への切りかえを受けつけました。次のお支払いから、ご優待価格になります。';
      sec.scrollIntoView({ block: 'center' });
    }
  }

  showNow(); login(); inviteForm(); giftForm(); share(); buttons();
})();
