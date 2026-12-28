/* The door of the game: sign up (email, password, name, picture), sign in, the emailed code, forgotten password.
   Nothing behind it is reachable until BACKEND has a signed-in player. */
window.AUTH = (() => {
  const B = window.BACKEND, PICS = [['shmsher', 'شمشێرباز'], ['tirhawej', 'تیرهاوێژ'], ['jangawar', 'جەنگاوەر'], ['wahshi', 'وەحشی'], ['gurg', 'گورگ'], ['dew', 'دێو']];
  let kind = 'signup', wait = 0, box, mode = 'up', pic = 'shmsher', busy = false, done, mail = '';
  const css = `#door{position:fixed;inset:0;z-index:20;overflow-y:auto;background:#8fc7dc url(a/b0.webp) center/cover;display:flex;flex-direction:column;align-items:center;padding:calc(12px + env(safe-area-inset-top,0px)) 16px calc(16px + env(safe-area-inset-bottom,0px))}
#door h1{flex:none;margin:auto 0 10px}#door form{flex:none;width:100%;max-width:420px;margin-bottom:auto;background:var(--red);border-radius:22px;overflow:hidden;box-shadow:0 16px 44px #0007;display:grid;gap:12px;padding:0 18px 20px}
#door form::before{content:"";height:16px;margin:0 -18px;background:var(--kilim) center/32px 16px}#door .seg button{min-height:46px}
#door label{display:grid;gap:3px;font-weight:700;font-size:15px}#door input{width:100%;height:48px;border-radius:12px;border:2px solid var(--gold);background:var(--cream);color:var(--ink);font:700 16px "Noto Kufi Arabic",sans-serif;padding:0 14px;user-select:text;-webkit-user-select:text}#door input[dir=ltr]{font-family:system-ui,sans-serif}
#door .pw{position:relative}#door .pw input{padding-right:92px}#door .pw button{position:absolute;bottom:2px;inset-inline-start:2px;height:44px;padding:0 13px;color:var(--ink);font-weight:700;font-size:14px}
#door .pick button{border-radius:11px}#door p{margin:0}#door .err{background:#fff3da;color:#8c1f2f;font-weight:700;border-radius:12px;padding:9px 13px}#door .good{background:#3f8a26;font-weight:700;border-radius:12px;padding:9px 13px}#door .ln{min-height:44px;text-decoration:underline;font-weight:700}#door small{font-size:13px;text-align:center}#door small a{color:inherit}`;
  const ERR = { otp_expired: 'کۆدەکە هەڵەیە یان کاتی بەسەرچووە.', invalid_credentials: 'ئیمەیڵ یان پاسۆرد هەڵەیە.', user_already_exists: 'ئەم ئیمەیڵە پێشتر ئەکاونتی هەیە. «چوونەژوورەوە» هەڵبژێرە.', email_exists: 'ئەم ئیمەیڵە پێشتر ئەکاونتی هەیە. «چوونەژوورەوە» هەڵبژێرە.', email_not_confirmed: 'سەرەتا ئیمەیڵەکەت پشتڕاست بکەرەوە.', weak_password: 'پاسۆردەکە لاوازە. پیت و ژمارەی زیاتری تێدا بەکاربهێنە.', same_password: 'پاسۆردێک هەڵبژێرە کە جیاواز بێت لە کۆنەکە.', email_address_invalid: 'ئیمەیڵەکە دروست نییە.', validation_failed: 'ئیمەیڵەکە دروست نییە.', email_address_not_authorized: 'سێرڤەر ناتوانێت ئیمەیڵ بۆ ئەم ناونیشانە بنێرێت.', over_email_send_rate_limit: 'ئیمەیڵی زۆر نێردرا. دوای کەمێک هەوڵ بدەرەوە.', over_request_rate_limit: 'هەوڵی زۆر درا. دوای چەند خولەکێک هەوڵ بدەرەوە.', signup_disabled: 'دروستکردنی ئەکاونت ئێستا وەستاوە.', email_provider_disabled: 'دروستکردنی ئەکاونت ئێستا وەستاوە.' };
  const say = e => ERR[e && e.code] || (!navigator.onLine || /fetch|network|load failed/i.test(e && e.message || '') ? 'پەیوەندی ئینتەرنێت نییە. دووبارە هەوڵ بدەرەوە.' : 'سەرنەکەوت، دووبارە هەوڵ بدەرەوە.');
  const field = (id, t, x) => `<label for="${id}">${t}<input id="${id}" name="${id}" required ${x}></label>`;
  const pass = (t, ac) => `<div class="pw">${field('d-pw', t, `type="password" dir="ltr" minlength="8" maxlength="72" autocomplete="${ac}"`)}<button type="button" data-d="eye">نیشاندان</button></div>`;
  function draw(note = '', good = false) {
    const code = mode === 'code', keep = id => box.querySelector('#' + id)?.value || '', n = keep('d-name'), m = keep('d-mail') || mail, up = mode === 'up';
    const mailF = field('d-mail', 'ئیمەیڵ', 'type="email" dir="ltr" autocomplete="email" inputmode="email" maxlength="120"');
    box.innerHTML = `<h1>شەڕی قەڵاکان</h1><form novalidate>${mode === 'up' || mode === 'in' ? `<div class="seg"><button type="button" data-d="up" class="${up ? 'on' : ''}">ئەکاونتی نوێ</button><button type="button" data-d="in" class="${up ? '' : 'on'}">چوونەژوورەوە</button></div>` : ''}
${note ? `<p class="${good ? 'good' : 'err'}" role="alert"></p>` : ''}
${up ? field('d-name', 'ناوی یاریزان', 'type="text" maxlength="14" autocomplete="nickname"') + `<div role="group" aria-label="وێنەی پرۆفایل"><p style="font-weight:700;font-size:15px;margin-bottom:4px">وێنەی پرۆفایل</p><div class="pick">${PICS.map(([k, t]) => `<button type="button" data-p="${k}" class="${pic === k ? 'on' : ''}" aria-label="${t}" aria-pressed="${pic === k}"><img alt="" src="a/c_${k}.webp"></button>`).join('')}</div></div>` + mailF + pass('پاسۆرد (لانیکەم ٨ پیت)', 'new-password') : mode === 'in' ? mailF + pass('پاسۆرد', 'current-password') : mode === 'forgot' ? '<p>ئیمەیڵەکەت بنووسە. کۆدێکت بۆ دەنێرین بۆ دانانی پاسۆردی نوێ.</p>' + mailF : code ? `<p>کۆدەکەمان نارد بۆ <bdi id="d-to"></bdi>. ئەگەر نەتبینی، سەیری Spam بکە.</p>${field('d-code', 'کۆد', 'type="text" dir="ltr" inputmode="numeric" autocomplete="one-time-code" maxlength="10" style="text-align:center;font-size:26px;letter-spacing:8px"')}` : mode === 'new' ? '<p>پاسۆردێکی نوێ بۆ ئەکاونتەکەت دابنێ.</p>' + pass('پاسۆردی نوێ', 'new-password') : ''}
${`<button class="go" ${busy ? 'disabled' : ''}>${busy ? 'چاوەڕێ بە...' : { up: 'دروستکردنی ئەکاونت', in: 'چوونەژوورەوە', forgot: 'ناردنی کۆد', code: 'پشتڕاستکردنەوە', new: 'پاشەکەوتکردن' }[mode]}</button>`}
${mode === 'in' ? '<button type="button" class="ln" data-d="forgot">پاسۆردم لەبیر چووە</button>' : code ? '<button type="button" class="ln" data-d="again">کۆد نەهات؟ دووبارە بینێرە</button><button type="button" class="ln" data-d="in">گەڕانەوە</button>' : mode === 'forgot' ? '<button type="button" class="ln" data-d="in">گەڕانەوە بۆ چوونەژوورەوە</button>' : ''}
${up ? '<small>بە دروستکردنی ئەکاونت، <a href="privacy.html" target="_blank">سیاسەتی تایبەتمەندی</a> قبووڵ دەکەیت.</small>' : ''}</form>`;
    if (note) box.querySelector('[role=alert]').textContent = note; if (code) box.querySelector('#d-to').textContent = mail;
    if (box.querySelector('#d-name')) box.querySelector('#d-name').value = n; if (box.querySelector('#d-mail')) box.querySelector('#d-mail').value = m;
  }
  const bad = (id, t) => { const pw = box.querySelector('#d-pw')?.value; draw(t); const p = box.querySelector('#d-pw'); if (p && pw) p.value = pw; box.querySelector('#' + id)?.focus(); };
  async function send() {
    if (busy) return; const v = id => (box.querySelector('#' + id)?.value || ''), name = v('d-name').replace(/[<>\u0000-\u001f]/g, '').trim(), email = v('d-mail').trim(), pw = v('d-pw'), code = v('d-code').replace(/[٠-٩]/g, d => '٠١٢٣٤٥٦٧٨٩'.indexOf(d)).replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d)).replace(/\D/g, '');
    if (mode === 'code' && code.length < 6) return bad('d-code', 'هەموو ژمارەکانی کۆدەکە بنووسە.');
    if (mode === 'up' && !name) return bad('d-name', 'ناوێک بۆ یاریزانەکەت بنووسە.');
    if (mode !== 'new' && mode !== 'code' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return bad('d-mail', 'ئیمەیڵێکی دروست بنووسە.');
    if (mode !== 'forgot' && mode !== 'code' && (mode === 'in' ? !pw : pw.length < 8)) return bad('d-pw', mode === 'in' ? 'پاسۆردەکەت بنووسە.' : 'پاسۆرد دەبێت لانیکەم ٨ پیت بێت.');
    mail = email || mail; busy = true; draw(); const p = box.querySelector('#d-pw'); if (p) p.value = pw;
    try {
      const r = mode === 'up' ? await B.signUp(email, pw, name, pic) : mode === 'in' ? await B.signIn(email, pw) : mode === 'forgot' ? await B.forgot(email) : mode === 'code' ? await B.verify(mail, code, kind) : await B.setPassword(pw);
      busy = false;
      if (mode === 'forgot') return toCode('recovery');
      if (mode === 'code' && kind === 'recovery') { mode = 'new'; return draw(); }
      if (!r) return toCode('signup'); // new account: the address is confirmed with the emailed code
      box.remove(); done(r);
    } catch (e) { console.warn('auth', e && e.message); busy = false;
      if (e && e.code === 'email_not_confirmed') { toCode('signup'); return again(); }
      bad(mode === 'new' ? 'd-pw' : mode === 'code' ? 'd-code' : 'd-mail', say(e)); }
  }
  function toCode(k) { kind = k; mode = 'code'; wait = Date.now() + 60000; draw(); box.querySelector('#d-code').focus(); }
  async function again() { const n = document.activeElement; try { await (kind === 'recovery' ? B.forgot(mail) : B.resend(mail)); wait = Date.now() + 60000; draw('کۆدێکی نوێمان نارد.', true); } catch (e) { draw(say(e)); } void n; }
  function open(m) { return new Promise(r => { done = r; mode = m; const s = document.createElement('style'); s.textContent = css; document.head.append(s); box = document.createElement('div'); box.id = 'door'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'ئەکاونت'); document.body.append(box); draw();
    box.addEventListener('submit', e => { e.preventDefault(); send(); });
    box.addEventListener('click', e => { const p = e.target.closest('[data-p]'), d = e.target.closest('[data-d]'); if (p) { pic = p.dataset.p; box.querySelectorAll('[data-p]').forEach(b => { const on = b === p; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); return; } if (!d || busy) return;
      if (d.dataset.d === 'eye') { const i = box.querySelector('#d-pw'), h = i.type === 'password'; i.type = h ? 'text' : 'password'; d.textContent = h ? 'شاردنەوە' : 'نیشاندان'; return; } if (d.dataset.d === 'again') { const l = Math.ceil((wait - Date.now()) / 1000); return l > 0 ? draw(`دوای ${l.toLocaleString('ar-IQ-u-nu-arab')} چرکەی تر دەتوانیت دووبارە بینێریت.`) : again(); } mode = d.dataset.d; draw(); }); }); }
  // resolves with the player's id once they are in
  return { enter: async () => { const s = await B.session(); if (s.recovery) return open('new'); if (s.id) return s.id; let known = false; try { known = !!localStorage.getItem('qala_owner'); } catch (e) {} return open(known ? 'in' : 'up'); } };
})();
