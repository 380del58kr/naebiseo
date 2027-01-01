// 내비서 웹앱 - 이 폰에 저장, 금고 열고 닫기, 온라인(Supabase)과 맞추기
'use strict';
const Store = (() => {
  const LS = window.localStorage;
  const get = (k, d) => { try { const v = LS.getItem(k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } };
  const put = (k, v) => { try { LS.setItem(k, JSON.stringify(v)); } catch (e) { console.warn('저장 공간 부족', e); } };

  const cfg = window.NB_CONFIG || {};
  const S = {
    data: NB.Data(),
    conf: get('nb.conf', { url: cfg.url || '', key: cfg.key || '', email: '' }),
    sess: get('nb.sess', null),          // { refresh, access, until }
    meta: get('nb.meta', { rev: 0, base: '' }),   // 지난번 온라인과 맞춘 번호와 내용
    shared: get('nb.shared', null),      // 상대가 같이 보기로 올린 일정 { rev, email, events }. 읽기만 한다
    status: { busy: false, at: get('nb.at', ''), error: '' },
    onChange: () => {}, onAuthLost: () => {}, onStatus: () => {}, beforeLock: () => {},
  };
  let key = null, lastPlain = null, saveTimer = 0, syncTimer = 0, again = false;

  const locked = () => !!S.data.vault && !key;
  const memoLocked = () => locked() && S.data.vault.memo;
  const loggedIn = () => !!(S.sess && S.sess.refresh && S.conf.url && S.conf.key);

  function blankSecret(d) { d.book = NB.Book(); if (d.vault && d.vault.memo) d.memos = []; }

  // 파일과 같은 모양의 글. 잠겨 있으면 가계부(와 메모)는 암호로 감싼다
  async function fileText() {
    const d = S.data;
    if (!d.vault) return NB.J(d);
    if (key) {
      const plain = NB.SecretText(d);
      if (plain !== lastPlain) { d.vault.body = await NB.Seal(key, NB.te.encode(plain)); lastPlain = plain; }
    }
    const f = NB.clone(d); f.book = null; if (d.vault.memo) f.memos = null;
    return NB.J(f);
  }
  const same = (a, b) => { try { return NB.J(NB.Parse(a)) === NB.J(NB.Parse(b)); } catch (e) { return false; } };

  function load() {
    const text = get('nb.local', null) || S.meta.base;
    if (text) { try { S.data = NB.Parse(text); } catch (e) { S.data = NB.Data(); } }
    if (S.data.vault) blankSecret(S.data);
  }
  async function saveNow() { clearTimeout(saveTimer); saveTimer = 0; put('nb.local', await fileText()); }
  // 바꿀 때마다 부른다: 잠깐 뒤 이 폰에 저장하고 온라인에 올린다
  function changed() {
    clearTimeout(saveTimer); saveTimer = setTimeout(saveNow, 400);
    clearTimeout(syncTimer); syncTimer = setTimeout(sync, 1500);
  }

  // ---- 금고 ----
  async function unlock(pw, code) {
    const v = S.data.vault; if (!v) return true;
    const k = code ? await NB.ByCode(v, pw) : await NB.ByPw(v, pw);
    if (!k || !(await NB.OpenBody(S.data, k))) return false;
    key = k; lastPlain = NB.SecretText(S.data);
    if (NB.RunFixed(S.data.book, new Date()) > 0) changed();
    return true;
  }
  async function lock() {
    if (!S.data.vault || !key) return;
    S.beforeLock();
    await saveNow(); key.fill(0); key = null; lastPlain = null; blankSecret(S.data);
  }

  // ---- 온라인 ----
  class Fail extends Error { constructor(m, auth) { super(m); this.auth = auth; } }
  async function api(path, body, token, method) {
    let res;
    try {
      const h = { apikey: S.conf.key, 'Content-Type': 'application/json', Accept: 'application/json' };
      if (token) h.Authorization = 'Bearer ' + token;
      res = await fetch(S.conf.url + path, { method: method || (body === undefined ? 'GET' : 'POST'), headers: h, body: body === undefined ? undefined : JSON.stringify(body), cache: 'no-store' });
    } catch (e) { throw new Fail('인터넷에 연결하지 못했습니다', false); }
    const txt = await res.text(); let j = null; try { j = JSON.parse(txt); } catch (e) { }
    if (!res.ok) {
      const m = (j && (j.error_description || j.msg || j.message || j.error)) || '';
      let say = '온라인 오류 ' + res.status + (m ? ': ' + m : '');
      if (path.startsWith('/auth/') && res.status === 404) say = '프로젝트 주소가 맞지 않습니다. Project URL(https://영문자.supabase.co)을 적어 주세요';
      else if (/Invalid login credentials/.test(m)) say = '이메일이나 비밀번호가 맞지 않습니다';
      else if (/different from the old/i.test(m)) say = '지금 비밀번호와 다른 비밀번호를 적어 주세요';
      else if (/weak|at least \d+ char/i.test(m)) say = '너무 쉬운 비밀번호입니다. 더 길게 적어 주세요';
      else if (/Email not confirmed/.test(m)) say = '이메일 인증이 아직 안 됐습니다';
      else if (/naebiseo_docs|save_doc/.test(m)) say = 'Supabase 에 자료 칸이 없습니다. supabase.sql 을 먼저 실행해 주세요';
      else if (res.status === 401 && /API key/i.test(m)) say = '공개 키가 맞지 않습니다';
      throw new Fail(say, res.status === 401 || (path.startsWith('/auth/') && res.status === 400));
    }
    return j;
  }
  function take(j) {
    if (!j || !j.access_token || !j.refresh_token) throw new Fail('로그인 응답이 이상합니다', true);
    S.sess = { refresh: j.refresh_token, access: j.access_token, until: Date.now() + Math.max(60, (j.expires_in || 3600) - 120) * 1000 };
    put('nb.sess', S.sess);
  }
  // 대시보드 주소나 뒤에 경로가 붙은 주소도 https://영문자.supabase.co 로 바꾼다
  function normUrl(u) {
    u = (u || '').trim();
    const m = /supabase\.com\/dashboard\/project\/([A-Za-z0-9]+)/.exec(u);
    if (m) return 'https://' + m[1].toLowerCase() + '.supabase.co';
    if (!/^https?:\/\//.test(u) && u.includes('.')) u = 'https://' + u;
    try { const x = new URL(u); if (x.protocol === 'https:') return 'https://' + x.host; } catch (e) { }
    return u.replace(/\/+$/, '');
  }
  async function login(url, k, email, pw) {
    const old = S.conf;
    S.conf = { url: url.replace(/\/+$/, ''), key: k, email };
    try { take(await api('/auth/v1/token?grant_type=password', { email, password: pw })); }
    catch (e) { S.conf = old; throw e; }
    if (old.email !== email || old.url !== S.conf.url) { S.shared = null; LS.removeItem('nb.shared'); S.meta = { rev: 0, base: '' }; put('nb.meta', S.meta); }
    put('nb.conf', S.conf);
  }
  // 로그인 비밀번호 바꾸기. 지금 비밀번호로 한 번 더 로그인해 본인인지 확인한 뒤 바꾼다. 다른 기기는 서버가 로그아웃시킨다
  async function changePw(old, now) {
    for (let i = 0; S.status.busy && i < 100; i++) await new Promise(r => setTimeout(r, 100));    // 맞추는 중에 로그인이 뒤바뀌지 않게
    let j;
    try { j = await api('/auth/v1/token?grant_type=password', { email: S.conf.email, password: old }); }
    catch (e) { if (/이메일이나 비밀번호/.test(e.message)) e.message = '지금 비밀번호가 맞지 않습니다'; throw e; }
    await api('/auth/v1/user', { password: now }, j.access_token, 'PUT');
    take(j);
  }
  async function token() {
    if (!S.sess) throw new Fail('로그인이 필요합니다', true);
    if (Date.now() >= S.sess.until) take(await api('/auth/v1/token?grant_type=refresh_token', { refresh_token: S.sess.refresh }));
    return S.sess.access;
  }
  // 이 폰의 기록을 모두 지우고 로그아웃 (온라인 기록은 그대로)
  function logout() {
    key = null; lastPlain = null; S.sess = null; S.meta = { rev: 0, base: '' }; S.data = NB.Data(); S.shared = null;
    for (const k of ['nb.shared', 'nb.push', 'nb.pushAt', 'nb.sess', 'nb.meta', 'nb.local', 'nb.at', 'nb.fired']) LS.removeItem(k);
  }

  // 받은 내용(text)을 지난번 맞춘 내용(baseText)을 기준으로 합친다 (PC 의 MergeIn 과 같은 규칙)
  async function mergeRemote(text, baseText) {
    const t = NB.Parse(text); let drop = false, opened = false;
    if (t.vault) { if (key) opened = await NB.OpenBody(t, key); if (!opened) drop = key != null || S.data.vault == null; }
    let b = NB.Data();
    if (baseText) { b = NB.Parse(baseText); if (b.vault && key) await NB.OpenBody(b, key); }
    // 여기부터는 기다리지 않고 한 번에: 그사이 바꾼 것까지 합친다
    const d = S.data, mineNew = !!d.vault && !b.vault;
    const r = NB.Merge(b, d, t);
    if (!t.vault && !mineNew) { r.vault = null; key = null; lastPlain = null; if (b.vault) { r.book = NB.clone(t.book); r.memos = NB.clone(t.memos); } }
    if (drop && !mineNew) { key = null; lastPlain = null; r.vault = NB.clone(t.vault); r.book = NB.Book(); if (t.vault.memo) r.memos = []; }
    if (key && r.vault) {
      // 내용이 받은 것과 같으면 받은 암호문을 그대로 써서 기기끼리 서로 다시 올리는 일을 막는다
      const plain = NB.SecretText(r);
      if (opened && plain === NB.SecretText(t)) { r.vault.body = t.vault.body; lastPlain = plain; } else lastPlain = null;
    }
    S.data = adopt(d, r);
    if (locked()) blankSecret(S.data);
  }

  // 합친 뒤에도 같은 항목은 같은 물건으로 남긴다. 그래야 열어 둔 입력창이 옛 사본에 적어 내용을 잃는 일이 없다
  function adopt(o, n) {
    const rows = (a, b) => { const M = new Map(a.map(x => [x.id, x])); return b.map(x => { const p = M.get(x.id); if (!p) return x; if (x.tasks) x.tasks = rows(p.tasks, x.tasks); return Object.assign(p, x); }); };
    for (const k of ['todos', 'events', 'games', 'memos']) n[k] = rows(o[k], n[k]);
    n.book.txs = rows(o.book.txs, n.book.txs); n.book.fixeds = rows(o.book.fixeds, n.book.fixeds); n.book = Object.assign(o.book, n.book);
    return n;
  }

  // ---- 폰 알림: 앱이 닫혀 있어도 서버가 보낸다. 켜고 끄는 것은 이 기기에만 적는다 ----
  const canPush = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
  const pushOn = () => canPush() && Notification.permission === 'granted' && !!get('nb.push', false);
  const un64 = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
  async function pushStart(hello) {
    const tk = await token(), pub = await api('/rest/v1/rpc/push_key', {}, tk);
    if (!pub) throw new Fail('알림 준비가 아직 안 됐습니다. 1분 뒤 다시 눌러 주세요', false);
    const reg = await navigator.serviceWorker.ready, k = un64(pub);
    let s = await reg.pushManager.getSubscription();
    if (s) { const o = s.options && s.options.applicationServerKey; if (o && String(new Uint8Array(o)) !== String(k)) { await s.unsubscribe(); s = null; } }
    if (!s) s = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: k });
    const j = s.toJSON();
    await api('/rest/v1/rpc/push_on', { p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth, p_hello: !!hello }, tk);
    put('nb.push', true); put('nb.pushAt', NB.D(new Date()));
  }
  async function pushStop() {
    put('nb.push', false);
    const reg = await navigator.serviceWorker.getRegistration(), s = reg && await reg.pushManager.getSubscription(); if (!s) return;
    const end = s.endpoint; await s.unsubscribe();       // 이 기기에서 먼저 끊는다. 인터넷이 없어도 알림은 멈춘다
    await api('/rest/v1/rpc/push_off', { p_endpoint: end }, await token());
  }
  // 하루 한 번 주소를 다시 알려 준다 (아이폰이 주소를 바꾸는 때가 있다)
  const pushKeep = () => { if (pushOn() && loggedIn() && get('nb.pushAt', '') !== NB.D(new Date())) pushStart(false).catch(() => { }); };

  // 상대가 같이 보기로 표시한 일정 받기. 못 받으면 지난번 것을 그대로 둔다
  async function pullShared(tk) {
    const who = S.conf.email; let j;
    try { j = await api('/rest/v1/rpc/shared_events', { p_rev: S.shared ? S.shared.rev : -1 }, tk); } catch (e) { return; }
    if (!loggedIn() || S.conf.email !== who) return;
    if (!j || typeof j.rev !== 'number') { if (S.shared) { S.shared = null; LS.removeItem('nb.shared'); S.onChange(false); } return; }
    if (!j.email) return;
    S.shared = { rev: j.rev, email: j.email, events: (j.events || []).map(NB.Ev) }; put('nb.shared', S.shared); S.onChange(false);
  }
  function status(p) { Object.assign(S.status, p); S.onStatus(S.status); }
  async function sync() {
    clearTimeout(syncTimer); syncTimer = 0;
    if (!loggedIn()) return;
    if (S.status.busy) { again = true; return; }
    status({ busy: true });
    try {
      const tk = await token();
      const rows = await api('/rest/v1/naebiseo_docs?select=rev', undefined, tk);
      const r = rows && rows.length ? rows[0].rev : 0;
      if (r > 0 && r !== S.meta.rev) {
        const got = await api('/rest/v1/naebiseo_docs?select=body,rev', undefined, tk);
        if (got && got.length) {
          await mergeRemote(got[0].body, S.meta.rev ? S.meta.base : null);
          S.meta = { rev: got[0].rev, base: got[0].body }; put('nb.meta', S.meta);
          await saveNow(); S.onChange(true);
        }
      } else if (r === 0 && S.meta.rev !== 0) { S.meta = { rev: 0, base: '' }; put('nb.meta', S.meta); }
      if (!locked() && NB.RunFixed(S.data.book, new Date()) > 0) { await saveNow(); S.onChange(false); }      // 비밀번호가 없어도 고정비를 채운다
      const text = await fileText();
      if (!(S.meta.rev > 0 && same(text, S.meta.base))) {
        const n = await api('/rest/v1/rpc/save_doc', { p_body: text, p_rev: S.meta.rev, p_by: '폰' }, tk);
        if (n > 0) { S.meta = { rev: n, base: text }; put('nb.meta', S.meta); } else again = true;   // 그사이 PC 가 먼저 바꿈
      }
      await pullShared(tk);
      const at = NB.Stamp(new Date()); put('nb.at', at);
      status({ busy: false, at, error: '' });
    } catch (e) {
      status({ busy: false, error: e.message || String(e) });
      if (e.auth) { S.sess = null; LS.removeItem('nb.sess'); S.onAuthLost(); }
    }
    if (again) { again = false; syncTimer = setTimeout(sync, 400); }
  }

  return Object.assign(S, { token, api, load, changed, saveNow, unlock, lock, locked, memoLocked, loggedIn, login, changePw, normUrl, logout, sync, fileText, mergeRemote, canPush, pushOn, pushStart, pushStop, pushKeep, get, put });
})();
