// 会員の方の入口：PayPal の申し込みボタンと、ほかの端末から入るフォーム（2026-12-21）
// 秘密は入っていない。Client ID とプランID は公開してよい値。PayPal の Secret は Cloudflare の Worker の中だけ。
(() => {
  const API = 'https://holos-members.loveit-circus.workers.dev';
  const CLIENT_ID = 'BAA33GU7RPieCZGUC4hKwiesRg_4eW5-bBg1ERl-BEDgIm4hafhaU0CcyD9Wis3WWUGs1fjh01iEv6Dc40';
  const PLANS = { tsukuyomi: 'P-92332023A7775752PNMUO5OI', tamazusa: 'P-1AU23062674990440NMUO6AY' };
  const NAME = { tsukuyomi: '月読', tamazusa: '玉章' };
  const $ = s => document.querySelector(s);
  const g = k => { try { return localStorage.getItem(k); } catch { return null; } };
  const st = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  function save(j, sid) {
    st('holos_sid', sid);
    st('holos_pass', JSON.stringify({ plan: j.plan, exp: j.exp }));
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
    s.onload = () => Object.keys(PLANS).forEach(k => {
      const box = $('#pp-' + k); if (!box) return;
      paypal.Buttons({
        style: { shape: 'rect', color: 'black', label: 'subscribe', height: 46 },
        createSubscription: (_, a) => a.subscription.create({ plan_id: PLANS[k] }),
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
    s.onerror = () => { $('#jm').textContent = 'PayPal のボタンを読みこめませんでした。通信の状態をご確認のうえ、ページを読みこみ直してください。'; };
    document.head.appendChild(s);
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

  showNow(); login(); buttons();
})();
