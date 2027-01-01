// 내비서 웹앱 - 화면
'use strict';
(() => {
  const $ = s => document.querySelector(s);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const main = $('#main'), titleEl = $('#title');
  const D = () => Store.data;
  const now = () => new Date();
  const GAME_COLORS = ['#2B57D9', '#C2571A', '#1F8A5B', '#8A3FC4', '#C22F5E', '#5C6372'];
  const GAME_DARK = ['#7C9DFF', '#F0935A', '#4CC38A', '#BE86F0', '#F0769B', '#A0A8B7'];
  // 화면 모드: 기기와 같게(auto), 밝게(light), 어둡게(dark). 이 폰에만 적용된다
  let theme = Store.get('nb.theme', 'auto');
  const dark = () => theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme: dark)').matches);
  function applyTheme() {
    document.documentElement.dataset.theme = theme;
    document.querySelectorAll('meta[name=theme-color]').forEach(m => { m.content = dark() ? '#15171C' : '#F4F5F8'; });
  }
  applyTheme(); matchMedia('(prefers-color-scheme: dark)').addEventListener('change', () => { applyTheme(); render(); });
  const gameColor = i => (dark() ? GAME_DARK : GAME_COLORS)[Math.abs(i) % 6];
  const REPEATS = [['none', '반복 안 함'], ['daily', '매일'], ['weekday', '평일마다'], ['weekly', '매주'], ['monthly', '매월'], ['yearly', '매년']];
  const REMINDS = [[-1, '알림 없음'], [0, '시작할 때'], [5, '5분 전'], [10, '10분 전'], [15, '15분 전'], [30, '30분 전'], [60, '1시간 전'], [120, '2시간 전'], [1440, '하루 전']];
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const md = d => (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + NB.Kday(d) + '요일';

  let page = Store.get('nb.page', 'today');
  let calMonth = NB.dayOf(now()); calMonth.setDate(1);
  let calSel = NB.dayOf(now());
  let ledMonth = new Date(now().getFullYear(), now().getMonth(), 1);
  let ledPay = Store.get('nb.ledPay', false), payM = null;      // 월급날 기준으로 보기. payM 이 없으면 지금 기간
  const payMonth = () => payM || NB.PayMonth(D().book, now()), setPay = v => { ledPay = v; payM = null; Store.put('nb.ledPay', v); };
  let ledYear = false, showDone = false, sorting = false, dirty = false;
  const draft = { text: '', force: null };                       // 적다 만 빠른 입력
  // 회사·집 메모장. PC 바탕화면 메모장과 같은 메모다. 고른 탭은 이 폰에만 기억한다
  const PADS = { office: ['desktop-pad', '회사'], home: ['desktop-pad-home', '집'] }, PAD_IDS = ['desktop-pad', 'desktop-pad-home'];
  let memoTab = Store.get('nb.memoTab', 'all'), padBase = '', padTimer = 0;
  let memoQ = '', undo = null, lastTouch = Date.now(), hiddenAt = 0;
  const fired = Store.get('nb.fired', []);

  // ---- 공통 ----
  function changed() { Store.changed(); render(); }
  function toast(text, undoAct) {
    const t = $('#toast'); t.innerHTML = '<span>' + esc(text) + '</span>' + (undoAct ? '<button>되돌리기</button>' : '');
    t.hidden = false; clearTimeout(toast.timer); toast.timer = setTimeout(() => { t.hidden = true; undo = null; }, 3500);
    if (undoAct) t.querySelector('button').onclick = () => { t.hidden = true; undoAct(); };
  }
  // 지우기 전 상태를 남겨 되돌리기
  function remove(msg, act) {
    const before = NB.J(D()); act(); changed();
    undo = before;
    toast(msg, () => { if (undo !== before) return; undo = null; Store.data = NB.Data(JSON.parse(before)); changed(); });
  }
  function openSheet(html, full) {
    const s = $('#sheet'); s.className = full ? 'full' : ''; s.innerHTML = '<div class="grab"></div>' + html;
    $('#sheetLayer').hidden = false; return s;
  }
  function closeSheet() { closeSheet.flush = null; $('#sheetLayer').hidden = true; $('#sheet').innerHTML = ''; render(); }
  $('#scrim').onclick = () => { if (closeSheet.guard && closeSheet.guard() === false) return; closeSheet(); };
  const opt = (list, v) => list.map(([k, n]) => '<option value="' + esc(k) + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
  const val = sel => { const e = $('#sheet ' + sel); return e ? e.value.trim() : ''; };
  const err = (m, focus) => { const e = $('#sheet .err'); if (e) e.textContent = m; if (focus) { const f = $('#sheet ' + focus); if (f) f.focus(); } };

  function go(p) {
    flushPad(); sorting = false; page = p; Store.put('nb.page', p); window.scrollTo(0, 0); render();
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.page));

  function render() {
    if (!Store.loggedIn()) { renderLogin(); if (window.Cute3D) Cute3D.after(); return; }
    dirty = false; flushPad();
    $('#tabs').hidden = false;
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.page === page));
    const names = { today: '오늘', homework: '숙제', calendar: '캘린더', ledger: '가계부', memo: '메모', planner: '플래너' };
    titleEl.textContent = names[page] || '내비서';
    const y = window.scrollY;
    clearTimeout(padTimer); main.innerHTML = ({ today: pToday, homework: pHomework, calendar: pCalendar, ledger: pLedger, memo: pMemo, planner: Planner.page }[page] || pToday)();
    Planner.bind(main); window.scrollTo(0, y); if (window.Cute3D) Cute3D.after(); drawQuick(); padBase = $('#pad') ? $('#pad').value : '';
    showStatus(Store.status);
  }

  // ---- 동기화 표시 ----
  function showStatus(s) {
    const d = $('#syncDot'); d.className = 'dot ' + (s.busy ? 'busy' : s.error ? 'err' : s.at ? 'ok' : '');
  }
  Store.onStatus = s => { showStatus(s); const st = $('#sheet .status'); if (st) st.innerHTML = statusHtml(); };
  // 글을 적는 중이면 화면을 갈아엎지 않고 다 적은 뒤에 다시 그린다
  const typing = () => { const a = document.activeElement; return !!a && main.contains(a) && /INPUT|TEXTAREA/.test(a.tagName); };
  Store.onChange = merged => { if (merged) undo = null; if ($('#sheetLayer').hidden && !typing()) render(); else dirty = true; };
  Store.beforeLock = () => { flushPad(); if (closeSheet.guard) { const g = closeSheet.guard; closeSheet.guard = null; g(); if (D().vault.memo) closeSheet(); } };
  Store.onAuthLost = () => { toast('로그인이 풀렸습니다. 다시 로그인해 주세요'); render(); };
  function statusHtml() {
    const s = Store.status;
    if (s.busy) return '맞추는 중…';
    if (s.error) return '<b>맞추지 못했습니다</b><br>' + esc(s.error);
    return s.at ? '마지막으로 맞춘 때 <b>' + esc(s.at.slice(5, 16)) + '</b>' : '아직 맞추지 않았습니다';
  }
  $('#syncBtn').onclick = () => {
    if (!Store.loggedIn()) return;
    const s = openSheet('<h2>설정</h2>' +
      '<div class="card"><div class="status">' + statusHtml() + '</div><div class="row"><div class="txt"><div class="t">' + esc(Store.conf.email) + '</div><div class="s">PC 내비서와 같은 기록</div></div><button class="btn outline" id="syncNow">지금 맞추기</button></div>' +
      '<div class="row"><div class="txt"><div class="t">로그인 비밀번호</div><div class="s">폰과 PC에서 같이 씁니다</div></div><button class="btn outline" id="pwChg">바꾸기</button></div></div>' +
      (D().vault ? '<div class="card"><div class="row"><div class="txt"><div class="t">가계부 비밀번호</div><div class="s">' + (Store.locked() ? '잠겨 있습니다' : '열려 있습니다. 5분 동안 안 쓰면 잠깁니다') + '</div></div>' + (Store.locked() ? '' : '<button class="btn outline" id="lockNow">잠그기</button>') + '</div></div>' : '') +
      '<div class="card"><div class="row"><div class="txt"><div class="t">일정 알림</div><div class="s">' + notifText() + '</div></div>' + (!Store.canPush() || Notification.permission === 'denied' ? '' : Store.pushOn() ? '<button class="btn outline" id="notifOff">끄기</button>' : '<button class="btn outline" id="notif">켜기</button>') + '</div>' + (Store.pushOn() ? '<div class="row"><div class="txt"><div class="s">1분 안에 이 폰으로 옵니다</div></div><button class="btn outline" id="notifTry">시험 알림</button></div>' +
        '<div class="row"><div class="txt"><div class="t">안 한 숙제 알림</div><div class="s">주간 숙제는 초기화 전날에</div></div><select class="in" id="hwAt" aria-label="안 한 숙제 알림 시각">' + hwTimes().map(h => '<option value="' + h + '"' + (h === D().settings.hwAlarm ? ' selected' : '') + '>' + (h ? NB.Clock12(h) : '끄기') + '</option>').join('') + '</select></div>' : '') + '<div class="err" id="notifErr"></div></div>' +
      '<div class="field"><label>모양</label><div class="skin-pick" id="skin"><button data-skin="cute" class="sc' + (Planner.skin() === 'cute' ? ' on' : '') + '"><i></i><b>귀엽게</b><span>하늘과 블록 마을</span></button><button data-skin="classic" class="sk' + (Planner.skin() === 'classic' ? ' on' : '') + '"><i></i><b>기본</b><span>단정한 예전 모양</span></button></div></div>' +
      '<div class="field"><label>화면 모드</label><div class="seg" id="th">' + [['auto', '기기와 같게'], ['light', '밝게'], ['dark', '어둡게']].map(([k, n]) => '<button data-th="' + k + '" class="' + (k === theme ? 'on' : '') + '">' + n + '</button>').join('') + '</div></div>' +
      '<p class="note">가계부 비밀번호를 걸고 바꾸는 것과 엑셀로 내보내기는 PC 내비서에서 해 주세요.</p>' +
      '<div class="foot"><button class="btn danger" id="logout">로그아웃</button><span style="flex:1"></span><button class="btn primary" id="close">닫기</button></div>');
    s.querySelector('#close').onclick = closeSheet;
    s.querySelectorAll('#th button').forEach(b => b.onclick = () => { theme = b.dataset.th; Store.put('nb.theme', theme); applyTheme(); s.querySelectorAll('#th button').forEach(x => x.classList.toggle('on', x === b)); });
    s.querySelectorAll('#skin button').forEach(b => b.onclick = () => { Planner.setSkin(b.dataset.skin); s.querySelectorAll('#skin button').forEach(x => x.classList.toggle('on', x === b)); });
    s.querySelector('#syncNow').onclick = () => Store.sync();
    s.querySelector('#pwChg').onclick = pwSheet;
    const ln = s.querySelector('#lockNow'); if (ln) ln.onclick = async () => { await Store.lock(); closeSheet(); toast('잠갔습니다'); };
    const nb = s.querySelector('#notif'); if (nb) nb.onclick = async () => {
      nb.disabled = true;
      try {
        if (await Notification.requestPermission() !== 'granted') { closeSheet(); toast('알림이 허용되지 않았습니다'); return; }
        await Store.pushStart(true); closeSheet(); toast('알림을 켰습니다. 1분 안에 확인 알림이 옵니다');
      } catch (e) { nb.disabled = false; s.querySelector('#notifErr').textContent = '켜지 못했습니다. ' + (e.message || e); }
    };
    const hw = s.querySelector('#hwAt'); if (hw) hw.onchange = () => { D().settings.hwAlarm = hw.value; Store.changed(); toast(hw.value ? '매일 ' + NB.Clock12(hw.value) + '에 안 한 숙제를 알려 드립니다' : '숙제 알림을 껐습니다'); };
    const nt = s.querySelector('#notifTry'); if (nt) nt.onclick = async () => { nt.disabled = true; try { await Store.pushStart(true); closeSheet(); toast('보냈습니다. 화면을 끄고 1분만 기다려 주세요'); } catch (e) { nt.disabled = false; s.querySelector('#notifErr').textContent = e.message || String(e); } };
    const no = s.querySelector('#notifOff'); if (no) no.onclick = async () => { no.disabled = true; try { await Store.pushStop(); } catch (e) { } closeSheet(); toast('이 폰의 알림을 껐습니다'); };
    s.querySelector('#logout').onclick = () => {
      const c = openSheet('<h2>로그아웃할까요?</h2><p class="note">이 폰에 담긴 기록을 지웁니다. 온라인과 PC 기록은 그대로 있어서 다시 로그인하면 돌아옵니다. 아직 못 올린 변경이 있으면 사라질 수 있습니다.</p><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="yes" style="background:var(--red)">로그아웃</button></div>');
      c.querySelector('#no').onclick = closeSheet;
      c.querySelector('#yes').onclick = async () => { if (Store.pushOn()) await Promise.race([Store.pushStop().catch(() => { }), new Promise(r => setTimeout(r, 4000))]); Store.logout(); closeSheet(); };
    };
  };
  function pwSheet() {
    const box = (id, name, ac) => '<div class="field"><label for="' + id + '">' + name + '</label><input class="in" id="' + id + '" type="password" autocomplete="' + ac + '" maxlength="72"></div>';
    const s = openSheet('<h2>로그인 비밀번호 바꾸기</h2><p class="note">바꾸면 다른 폰과 PC는 로그아웃됩니다. 거기서는 새 비밀번호로 다시 로그인해 주세요. 기록은 그대로 있습니다.</p>' +
      '<input type="email" autocomplete="username" value="' + esc(Store.conf.email) + '" hidden>' +
      box('p0', '지금 비밀번호', 'current-password') + box('p1', '새 비밀번호 (8자 이상)', 'new-password') + box('p2', '새 비밀번호 한 번 더', 'new-password') +
      '<div class="err" role="alert"></div><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="yes">바꾸기</button></div>');
    const f = id => s.querySelector('#' + id), b = f('yes'); f('no').onclick = closeSheet;
    b.onclick = async () => {
      const a = f('p0').value, n = f('p1').value; err('');
      if (!a) return err('지금 비밀번호를 적어 주세요', '#p0');
      if (n.length < 8) return err('새 비밀번호는 8자 이상으로 적어 주세요', '#p1');
      if (n !== f('p2').value) return err('새 비밀번호 두 칸이 서로 다릅니다', '#p2');
      if (n === a) return err('지금 비밀번호와 다른 비밀번호를 적어 주세요', '#p1');
      b.disabled = true; b.textContent = '바꾸는 중…';
      try { await Store.changePw(a, n); if (b.isConnected) closeSheet(); toast('로그인 비밀번호를 바꿨습니다'); }
      catch (e) { if (b.isConnected) { b.disabled = false; b.textContent = '바꾸기'; err(e.message || String(e)); } else toast('비밀번호를 바꾸지 못했습니다'); }
    };
    f('p2').onkeydown = e => { if (e.key === 'Enter') b.click(); };
  }
  // 한 시간 단위로 고르되, PC 에서 정한 21:30 같은 시각도 그대로 보인다
  function hwTimes() {
    const a = ['']; for (let h = 7; h < 24; h++) a.push(String(h).padStart(2, '0') + ':00');
    const c = D().settings.hwAlarm; return a.includes(c) ? a : a.concat(c).sort();
  }
  function notifText() {
    if (!Store.canPush()) return '홈 화면에 추가한 아이콘으로 열면 켤 수 있습니다';
    if (Store.pushOn()) return '켜져 있습니다. 앱을 닫아 두어도 옵니다';
    if (Notification.permission === 'denied') return '꺼져 있습니다. 아이폰 설정 > 알림에서 켜 주세요';
    return '앱을 닫아 두어도 알려 드립니다';
  }

  // ---- 로그인 ----
  function renderLogin() {
    $('#tabs').hidden = true; titleEl.textContent = '내비서';
    const c = Store.conf, needCfg = !(c.url && c.key);
    main.innerHTML = '<div class="login"><h2>로그인</h2><p class="note">PC 내비서에서 연결한 Supabase 계정으로 로그인하면 같은 기록을 씁니다.</p>' +
      '<details' + (needCfg ? ' open' : '') + '><summary>Supabase 주소와 공개 키</summary>' +
      '<div class="field"><label>프로젝트 주소</label><input class="in" id="lu" inputmode="url" autocapitalize="off" autocomplete="off" placeholder="https://abcd1234.supabase.co" value="' + esc(c.url) + '"></div>' +
      '<div class="field"><label>공개 키 (Publishable key)</label><input class="in" id="lk" autocapitalize="off" autocomplete="off" placeholder="sb_publishable_..." value="' + esc(c.key) + '"></div></details>' +
      '<div class="field"><label>이메일</label><input class="in" id="le" type="email" autocomplete="username" autocapitalize="off" value="' + esc(c.email) + '"></div>' +
      '<div class="field"><label>비밀번호</label><input class="in" id="lp" type="password" autocomplete="current-password"></div>' +
      '<div class="err" id="lerr"></div><button class="btn primary" id="lgo" style="width:100%">로그인</button></div>';
    const go2 = async () => {
      const u = Store.normUrl($('#lu').value), k = $('#lk').value.trim(), e = $('#le').value.trim(), p = $('#lp').value, er = $('#lerr');
      if (u.includes('supabase.com')) { er.textContent = '대시보드 주소가 아니라 Project URL(https://영문자.supabase.co)을 적어 주세요'; return; }
      if (!/^https:\/\/.{6,}/.test(u)) { er.textContent = 'https:// 로 시작하는 주소를 적어 주세요'; return; }
      if (k.length < 20) { er.textContent = '공개 키를 적어 주세요'; return; }
      if (!e || !p) { er.textContent = '이메일과 비밀번호를 적어 주세요'; return; }
      const b = $('#lgo'); b.disabled = true; b.textContent = '로그인 중…';
      try { await Store.login(u, k, e, p); render(); await Store.sync(); render(); }
      catch (x) { er.textContent = x.message; b.disabled = false; b.textContent = '로그인'; }
    };
    $('#lgo').onclick = go2; $('#lp').onkeydown = e => { if (e.key === 'Enter') go2(); };
  }

  // ---- 오늘 ----
  function itemRow(it, n) {
    let sub = '', right = '', check = '<span class="check' + (it.done ? ' on' : '') + (it.kind === 'event' ? ' ev' : '') + '"></span>';
    if (it.kind === 'event') { sub = NB.Clock12(it.time) + (it.ev.repeat !== 'none' ? ' · ' + REPEATS.find(r => r[0] === it.ev.repeat)[1] : ''); }
    else if (it.kind === 'hw') {
      sub = it.game.name + (it.task.weekly ? ' · 주간' : '');
      const max = Math.max(1, it.task.target);
      if (max > 1) right = '<span class="count' + (it.count >= max ? ' full' : '') + '">' + it.count + '/' + max + '</span>';
    } else if (!it.done && it.todo.date && it.todo.date < NB.D(n)) {
      const late = Math.round((NB.dayOf(n) - NB.TryDate(it.todo.date)) / 86400000); sub = late === 1 ? '어제부터' : late + '일 밀림';
    }
    return '<div class="row' + (it.done ? ' done' : '') + '" data-key="' + esc(it.key) + '">' + check + '<div class="txt"><div class="t">' + esc(it.title || '(제목 없음)') + '</div>' + (sub ? '<div class="s">' + esc(sub) + '</div>' : '') + '</div>' + right +
      (sorting ? '<span class="grip" role="img" aria-label="끌어서 옮기기">≡</span>' : it.kind !== 'hw' ? '<button class="more-btn" data-edit="' + esc(it.key) + '" aria-label="고치기">⋯</button>' : '') + '</div>';
  }
  const secHead = (name, n, btn) => '<div class="h2"><b>' + name + '</b>' + (n ? '<i>' + n + '</i>' : '') + '<span></span>' + (btn || '') + '</div>';
  // 상대가 같이 보기로 올린 일정. 내 기록이 아니라 읽기만 한다
  const shEvents = () => (Store.shared ? Store.shared.events : []), shName = () => (Store.shared ? Store.shared.email.split('@')[0] : '');
  const shOn = d => NB.On({ events: shEvents() }, d), byTime = (a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0);
  // 그날 내 일정과 상대 일정을 시간순으로. sh 는 상대 것
  const bothOn = d => NB.On(D(), d).map(e => ({ e, time: e.time, sh: false })).concat(shOn(d).map(e => ({ e, time: e.time, sh: true }))).sort(byTime);
  function sharedSheet(e, day) {
    const s = openSheet('<h2>' + esc(e.title) + '</h2><div class="card"><div class="row"><div class="txt"><div class="t">' + md(day) + '</div><div class="s">' + NB.Clock12(e.time) + (e.repeat !== 'none' ? ' · ' + (REPEATS.find(r => r[0] === e.repeat) || ['', ''])[1] : '') + '</div></div></div></div>' +
      (e.memo ? '<p class="note" style="white-space:pre-wrap;color:var(--ink)">' + esc(e.memo) + '</p>' : '') + '<p class="note">' + esc(shName()) + '님이 같이 보기로 올린 일정입니다. 고치거나 지우는 것은 올린 사람만 할 수 있습니다.</p><div class="foot"><button class="btn primary" id="close">닫기</button></div>');
    s.querySelector('#close').onclick = closeSheet;
  }
  const quiet = t => '<div class="quiet">' + t + '</div>';
  function pToday() {
    const n = now(), today = NB.D(n), items = NB.TodayItems(D(), n), left = items.filter(i => !i.done), h = NB.Holiday(n), done = items.filter(i => i.done && i.kind !== 'event');
    const shs = shOn(n).map(e => ({ sh: true, title: e.title, time: e.time, ev: e, done: false }));
    const evs = items.filter(i => i.kind === 'event').concat(shs).sort(byTime), todos = left.filter(i => i.kind === 'todo'), hws = left.filter(i => i.kind === 'hw');
    const parts = [['일정', left.length - todos.length - hws.length + shs.length], ['할 일', todos.length], ['숙제', hws.length]].filter(x => x[1]).map(x => x[0] + ' ' + x[1] + '개').join(', ');
    let s = Planner.todayTop() + '<div class="head"><b>' + md(n) + '</b>' + (h ? ' <span class="holi">' + esc(h) + '</span>' : '') + '<br>' + (parts ? parts + ' 남음' : items.length ? '오늘 할 일을 모두 끝냈습니다' : '') + '</div>';
    s += '<div class="add" style="margin-bottom:0"><input class="in" id="quick" aria-label="빠른 입력" placeholder="내일 3시 치과, 점심 9000" enterkeyhint="done" autocomplete="off" maxlength="200" value="' + esc(draft.text) + '"><button class="btn primary" id="addQ">추가</button></div><div id="qv" aria-live="polite"></div>';
    const dd = NB.Ddays(D().events, n).map(x => ({ ...x, w: 'me' })).concat(NB.Ddays(shEvents(), n).map(x => ({ ...x, w: 'sh' }))).sort((a, b) => a.n - b.n);
    if (dd.length) s += '<div class="chips ddays">' + dd.map(x => '<button data-dd="' + x.w + '|' + esc(x.ev.id) + '|' + NB.D(NB.addDays(NB.dayOf(n), x.n)) + '"><b>' + NB.DdayText(x.n) + '</b><span>' + esc(x.ev.title) + '</span></button>').join('') + '</div>';

    // 일정: 시간순, 지금 선, 바로 다음 일정은 색으로
    s += secHead('일정', left.length - todos.length - hws.length + shs.length, '<button class="more" id="addEv">추가</button>');
    if (!evs.length) s += quiet('오늘 일정이 없습니다');
    else {
      const mins = NB.Mins(NB.pad(n.getHours()) + ':' + NB.pad(n.getMinutes())), next = evs.find(i => !i.done && i.time && NB.Mins(i.time) >= mins), line = '<div class="nowline"><span>지금 ' + NB.Clock12(NB.pad(n.getHours()) + ':' + NB.pad(n.getMinutes())).slice(3) + '</span></div>';
      let marked = !evs.some(i => i.time); s += '<div class="card">';
      for (const it of evs) {
        if (!marked && it.time && NB.Mins(it.time) >= mins) { s += line; marked = true; }
        const past = it.time && NB.Mins(it.time) < mins, memo = [it.sh ? shName() : it.ev.share ? '같이 보기' : '', (it.ev.memo || '').replace(/\s+/g, ' ').trim()].filter(Boolean).join(' · ');
        s += '<div class="row ev' + (it.done ? ' done' : past ? ' past' : '') + (it === next ? ' next' : '') + (it.sh ? '" data-sev="' + esc(it.ev.id) + '|' + today : '" data-key="' + esc(it.key)) + '"><span class="when">' + NB.Clock12(it.time) + '</span><div class="txt"><div class="t">' + esc(it.title || '(제목 없음)') + '</div>' + (memo ? '<div class="s">' + esc(memo) + '</div>' : '') + '</div>' +
          (it === next ? '<span class="r">' + NB.Left(NB.at(n, it.time) - n) + ' 뒤</span>' : past && !it.done ? '<span class="r">지남</span>' : '') + (it.sh ? '</div>' : '<span class="check ev' + (it.done ? ' on' : '') + '"></span><button class="more-btn" data-edit="' + esc(it.key) + '" aria-label="고치기">⋯</button></div>');
      }
      s += (marked ? '' : line) + '</div>';
    }

    const sortBtn = l => (l.length > 1 || sorting ? '<button class="more" id="sort">' + (sorting ? '순서 정하기 끝' : '순서') + '</button>' : '');
    s += secHead('할 일', todos.length, sortBtn(todos) + '<button class="more" id="newT">추가</button>');
    s += todos.length ? '<div class="card">' + todos.map(i => itemRow(i, n)).join('') + '</div>' : quiet(done.some(i => i.kind === 'todo') ? '할 일을 모두 끝냈습니다' : '오늘 할 일이 없습니다');
    if (D().games.some(g => g.tasks.length)) {
      s += secHead('숙제', hws.length, '<button class="more" data-go="homework">전체 보기</button>');
      s += hws.length ? '<div class="card">' + hws.map(i => itemRow(i, n)).join('') + '</div>' : quiet('오늘 숙제를 모두 끝냈습니다');
    }
    if (done.length) s += '<button class="btn fold" id="showDone">' + (showDone ? '끝낸 것 접기' : '끝낸 것 ' + done.length + '개 보기') + '</button>' + (showDone ? '<div class="card">' + done.map(i => itemRow(i, n)).join('') + '</div>' : '');

    s += secHead('가계부', 0, '');
    if (Store.locked()) s += '<div class="card"><div class="row" data-go="ledger"><div class="txt"><div class="t">잠겨 있습니다</div></div><span class="r">열기</span><span class="chev">›</span></div></div>';
    else {
      const b = D().book, spent = NB.Total(NB.In(b, NB.Ym(n)), false), rest = b.budget - spent;
      s += '<div class="card"><div class="row" data-go="ledger"><div class="txt"><div class="t">오늘 ' + NB.Won(NB.Total(b.txs.filter(t => t.date === today), false)) + '</div><div class="s">이번 달 ' + NB.Won(spent) + (b.budget > 0 ? (rest >= 0 ? ', 예산 ' + NB.Won(rest) + ' 남음' : ', 예산 ' + NB.Won(-rest) + ' 넘음') : '') + '</div></div><span class="chev">›</span></div></div>';
    }

    // 앞으로 7일
    s += secHead('앞으로 7일', 0, '<button class="more" data-go="calendar">캘린더</button>'); let up = '';
    for (let i = 1; i <= 7; i++) {
      const d = NB.addDays(NB.dayOf(n), i), k = NB.D(d), ho = NB.Holiday(d), es = bothOn(d).filter(x => x.e.repeat !== 'daily' && x.e.repeat !== 'weekday'), ts = D().todos.filter(t => !t.doneAt && t.date === k);
      if (!es.length && !ts.length && !ho) continue;
      up += '<div class="day-h' + (ho ? ' holi' : '') + '">' + (i === 1 ? '내일, ' : '') + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + NB.Kday(d) + (ho ? ', ' + esc(ho) : '') + '</div>' +
        es.map(({ e, sh }) => '<div class="row slim" ' + (sh ? 'data-sev="' + esc(e.id) + '|' + k : 'data-up="events|' + esc(e.id) + '|' + k) + '"><span class="when">' + NB.Clock12(e.time) + '</span><div class="txt"><div class="t">' + esc(e.title) + '</div></div>' + (sh ? '<span class="r who">' + esc(shName()) + '</span>' : '') + '</div>').join('') +
        ts.map(t => '<div class="row slim" data-up="todos|' + esc(t.id) + '|' + k + '"><span class="when">할 일</span><div class="txt"><div class="t">' + esc(t.title) + '</div></div></div>').join('');
    }
    return s + (up ? '<div class="card" style="padding:4px 0 6px">' + up + '</div>' : quiet('예정된 일정이 없습니다'));
  }

  // ---- 한 줄 빠른 입력 ----
  const KINDS = [['todo', '할 일'], ['event', '일정'], ['out', '지출'], ['in', '수입']];
  function drawQuick(msg) {
    const v = $('#qv'); if (!v) return;
    if (!draft.text.trim()) { v.innerHTML = ''; return; }
    const q = Quick.Parse(draft.text, now(), D().book, draft.force);
    v.innerHTML = '<div class="seg">' + KINDS.map(([k, n]) => '<button data-kind="' + k + '" class="' + (k === q.kind ? 'on' : '') + '">' + n + '</button>').join('') + '</div><p' + (msg ? ' class="err"' : '') + '>' + esc(msg || q.error || Quick.Describe(q, now())) + '</p>';
  }
  function addQuick() {
    const i = $('#quick'); if (!draft.text.trim()) { i.focus(); return; }
    const q = Quick.Parse(draft.text, now(), D().book, draft.force);
    if (q.error) { drawQuick(q.error); i.focus(); return; }
    if (Store.locked() && (q.kind === 'out' || q.kind === 'in')) return askUnlock('가계부에 넣으려면 비밀번호가 필요합니다', addQuick);
    const msg = Quick.Describe(q, now()), had = document.activeElement === i;
    draft.text = ''; draft.force = null; remove(msg, () => Quick.Put(D(), q));
    if (had && $('#quick')) $('#quick').focus();
  }
  function askUnlock(why, then) {
    const s = openSheet('<h2>비밀번호</h2><p class="note">' + esc(why) + '</p><div class="field"><input class="in" id="up" type="password" aria-label="비밀번호" autocomplete="off" enterkeyhint="go"></div><div class="err"></div><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="ok">열기</button></div>');
    const run = async () => { const b = s.querySelector('#ok'); b.disabled = true; const e = await tryUnlock(s.querySelector('#up').value, false); b.disabled = false; if (e) return err(e, '#up'); closeSheet(); then(); };
    s.querySelector('#no').onclick = closeSheet; s.querySelector('#ok').onclick = run; s.querySelector('#up').onkeydown = e => { if (e.key === 'Enter') run(); };
    s.querySelector('#up').focus();
  }

  // ---- 끌어서 순서 바꾸기 (손잡이를 잡았을 때만) ----
  function startDrag(ev, row) {
    if (row.classList.contains('drag')) return;
    ev.preventDefault(); const box = row.parentElement, id = ev.pointerId; let y0 = ev.clientY, moved = false;
    row.classList.add('drag'); try { row.setPointerCapture(id); } catch (e) { }
    const move = e => {
      if (e.pointerId !== id) return; let dy = e.clientY - y0;
      for (const [sib, up] of [[row.previousElementSibling, true], [row.nextElementSibling, false]]) {
        if (!sib || (up ? dy > -sib.offsetHeight / 2 : dy < sib.offsetHeight / 2)) continue;
        const h = sib.offsetHeight; box.insertBefore(row, up ? sib : sib.nextElementSibling); y0 += up ? -h : h; dy = e.clientY - y0; moved = true; break;
      }
      row.style.transform = 'translateY(' + dy + 'px)';
    };
    const end = e => {
      if (e.pointerId !== id) return; for (const n of ['pointermove', 'pointerup', 'pointercancel']) document.removeEventListener(n, { pointermove: move }[n] || end);
      row.classList.remove('drag'); row.style.transform = ''; if (!moved) return;
      const vis = NB.TodayItems(D(), now()).filter(i => !i.done && i.key !== row.dataset.key).map(i => i.key), nx = row.nextElementSibling, pv = row.previousElementSibling;
      NB.Move(D(), now(), row.dataset.key, nx ? vis.indexOf(nx.dataset.key) : vis.indexOf(pv.dataset.key) + 1); changed();
    };
    document.addEventListener('pointermove', move); document.addEventListener('pointerup', end); document.addEventListener('pointercancel', end);
  }
  function toggleItem(key) {
    const n = now(), today = NB.D(n), it = NB.TodayItems(D(), n).find(i => i.key === key); if (!it) return;
    if (it.kind === 'event') { const i = it.ev.doneDates.indexOf(today); if (i >= 0) it.ev.doneDates.splice(i, 1); else it.ev.doneDates.push(today); }
    else if (it.kind === 'hw') NB.Bump(it.game, it.task, n);
    else it.todo.doneAt = it.todo.doneAt ? '' : NB.Stamp(n);
    changed();
  }
  // ---- 할 일 시트 ----
  function todoSheet(t) {
    const isNew = !t; t = t || NB.Todo({ date: NB.D(now()) });
    const s = openSheet('<h2>' + (isNew ? '새 할 일' : '할 일') + '</h2><div class="field"><label>제목</label><input class="in" id="tt" maxlength="200" value="' + esc(t.title) + '"></div>' +
      '<div class="field"><label>날짜 (이날부터 오늘 목록에 나옵니다)</label><input class="in" id="td" type="date" value="' + esc(t.date) + '"></div><div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="del">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    if (isNew) setTimeout(() => s.querySelector('#tt').focus(), 250);
    s.querySelector('#ok').onclick = () => { const v = val('#tt'); if (!v) return err('제목을 적어 주세요', '#tt'); t.title = v; t.date = val('#td') || t.date; if (isNew) { t.id = NB.NewId(); D().todos.push(t); } closeSheet(); changed(); };
    s.querySelector('#del').onclick = () => { closeSheet(); if (!isNew) remove('할 일을 지웠습니다', () => { D().todos = D().todos.filter(x => x !== t); }); };
  }

  // ---- 일정 시트 ----
  function eventSheet(e, day) {
    const isNew = !e; e = e || NB.Ev({ date: NB.D(day || now()) });
    const rem = REMINDS.some(r => r[0] === e.remind) ? REMINDS : REMINDS.concat([[e.remind, e.remind + '분 전']]);
    const s = openSheet('<h2>' + (isNew ? '새 일정' : '일정') + '</h2>' +
      '<div class="field"><label>제목</label><input class="in" id="et" maxlength="200" value="' + esc(e.title) + '"></div>' +
      '<div class="two"><div class="field"><label>날짜</label><input class="in" id="ed" type="date" value="' + esc(e.date) + '"></div>' +
      '<div class="field"><label>시각 (비우면 종일)</label><input class="in" id="eh" type="time" value="' + esc(e.time) + '"></div></div>' +
      '<div class="two"><div class="field"><label>반복</label><select class="in" id="er">' + opt(REPEATS, e.repeat) + '</select></div>' +
      '<div class="field"><label>알림</label><select class="in" id="ea">' + opt(rem, e.remind) + '</select></div></div>' +
      '<div class="field"><label>메모</label><textarea class="in" id="em" rows="3" maxlength="2000">' + esc(e.memo) + '</textarea></div>' +
      '<div class="field"><label class="tick"><input type="checkbox" id="edd"' + (e.dday ? ' checked' : '') + '><span>D-day로 표시</span></label>' +
      (Store.shared || e.share ? '<label class="tick"><input type="checkbox" id="esh"' + (e.share ? ' checked' : '') + '><span>' + (Store.shared ? esc(shName()) + '님과 같이 보기 (메모 포함)' : '같이 보기') + '</span></label>' : '') + '</div><div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="cancel">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    s.querySelector('#ok').onclick = () => {
      const t = val('#et'), d = val('#ed'); if (!t) return err('제목을 적어 주세요', '#et'); if (!NB.TryDate(d)) return err('날짜를 골라 주세요', '#ed');
      const h = val('#eh');
      Object.assign(e, { title: t, date: d, time: /^\d{2}:\d{2}$/.test(h) ? h : '', repeat: val('#er') || 'none', remind: parseInt(val('#ea'), 10), memo: $('#sheet #em').value, dday: $('#sheet #edd').checked, share: $('#sheet #esh') ? $('#sheet #esh').checked : e.share });
      if (e.remind >= 0 && !e.time) e.remind = -1;
      if (isNew) { e.id = NB.NewId(); D().events.push(e); }
      closeSheet(); changed(); toast(isNew ? '일정을 넣었습니다' : '고쳤습니다');
    };
    const c = s.querySelector('#cancel'); if (c) c.onclick = closeSheet;
    const del = s.querySelector('#del'); if (del) del.onclick = () => {
      if (e.repeat === 'none') { closeSheet(); remove('일정을 지웠습니다', () => { D().events = D().events.filter(x => x !== e); }); return; }
      const on = NB.D(day || now()), q = openSheet('<h2>반복 일정 지우기</h2><p class="note">' + esc(e.title) + '</p><div class="card">' +
        '<div class="row" id="one"><div class="txt"><div class="t">' + esc(on) + ' 하루만</div></div></div><div class="row" id="all"><div class="txt"><div class="t" style="color:var(--red)">반복 전체</div></div></div></div>' +
        '<div class="foot"><button class="btn outline" id="no" style="flex:1">취소</button></div>');
      q.querySelector('#one').onclick = () => { closeSheet(); remove(on + ' 일정을 뺐습니다', () => { if (!e.skipDates.includes(on)) e.skipDates.push(on); }); };
      q.querySelector('#all').onclick = () => { closeSheet(); remove('반복 일정을 지웠습니다', () => { D().events = D().events.filter(x => x !== e); }); };
      q.querySelector('#no').onclick = closeSheet;
    };
    if (isNew) setTimeout(() => s.querySelector('#et').focus(), 250);
  }

  // ---- 숙제 ----
  function pHomework() {
    const n = now(), games = D().games;
    if (!games.length) return '<div class="empty">아직 숙제 일정이 없습니다.<br>일정을 넣고 일일·주간 숙제를 적어 두세요.</div><button class="fab" id="addGame">+ 일정 추가</button>';
    let s = '';
    games.forEach(g => {
      const c = gameColor(g.color);
      s += '<div class="sec"><span style="color:' + c + '">●</span> ' + esc(g.name) + '<button class="more" data-game="' + esc(g.id) + '">고치기</button></div><div class="card">';
      for (const weekly of [false, true]) {
        const ts = g.tasks.filter(t => t.weekly === weekly); if (!ts.length) continue;
        const left = NB.NextReset(g, weekly, n) - n;
        s += '<div class="row" style="min-height:36px;background:var(--press)"><div class="txt"><div class="s">' + (weekly ? '주간' : '일일') + ' · 초기화까지 ' + NB.Left(left) + '</div></div></div>';
        for (const t of ts) {
          const cnt = NB.Count(g, t, n), max = Math.max(1, t.target), done = cnt >= max;
          s += '<div class="row' + (done ? ' done' : '') + '" data-hw="' + esc(g.id) + '|' + esc(t.id) + '"><span class="bar" style="background:' + c + '"></span><div class="txt"><div class="t">' + esc(t.title) + '</div>' + (t.showToday ? '' : '<div class="s">오늘 목록에 안 보임</div>') + '</div>' +
            (max > 1 ? '<span class="count' + (done ? ' full' : '') + '">' + cnt + '/' + max + '</span>' : '<span class="check' + (done ? ' on' : '') + '"></span>') +
            '<button class="more-btn" data-task="' + esc(g.id) + '|' + esc(t.id) + '" aria-label="고치기">⋯</button></div>';
        }
      }
      s += '<div class="row" data-addtask="' + esc(g.id) + '"><div class="txt"><div class="t" style="color:var(--accent)">+ 숙제 추가</div></div></div></div>';
    });
    return s + '<button class="fab" id="addGame">+ 일정 추가</button>';
  }
  function gameSheet(g) {
    const isNew = !g; g = g || NB.Game({ color: D().games.length % 6 });
    const s = openSheet('<h2>' + (isNew ? '일정 추가' : '일정 수정') + '</h2><div class="field"><label>이름</label><input class="in" id="gn" maxlength="40" value="' + esc(g.name) + '"></div>' +
      '<div class="field"><label>일일 초기화 시각</label><input class="in" id="gd" type="time" value="' + esc(g.dailyTime) + '"></div>' +
      '<div class="two"><div class="field"><label>주간 초기화 요일</label><select class="in" id="gw">' + opt(WEEKDAYS.map((w, i) => [i, w + '요일']), g.weeklyDay) + '</select></div>' +
      '<div class="field"><label>주간 초기화 시각</label><input class="in" id="gt" type="time" value="' + esc(g.weeklyTime) + '"></div></div>' +
      '<div class="field"><label>색</label><div class="chips" id="gc">' + GAME_COLORS.map((x, i) => '<button data-c="' + i + '" class="' + (i === g.color % 6 ? 'on' : '') + '" style="width:44px;padding:0;color:' + gameColor(i) + '">●</button>').join('') + '</div></div><div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="cancel">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    let color = g.color;
    s.querySelectorAll('#gc button').forEach(b => b.onclick = () => { color = +b.dataset.c; s.querySelectorAll('#gc button').forEach(x => x.classList.toggle('on', x === b)); });
    s.querySelector('#ok').onclick = () => {
      const nm = val('#gn'); if (!nm) return err('이름을 적어 주세요', '#gn');
      Object.assign(g, { name: nm, dailyTime: val('#gd') || '05:00', weeklyTime: val('#gt') || '05:00', weeklyDay: parseInt(val('#gw'), 10), color });
      if (isNew) { g.id = NB.NewId(); D().games.push(g); }
      closeSheet(); changed();
    };
    const c = s.querySelector('#cancel'); if (c) c.onclick = closeSheet;
    const del = s.querySelector('#del'); if (del) del.onclick = () => { closeSheet(); remove(g.name + '을(를) 지웠습니다', () => { D().games = D().games.filter(x => x !== g); }); };
  }
  function taskSheet(g, t) {
    const isNew = !t; t = t || NB.HwTask();
    const s = openSheet('<h2>' + esc(g.name) + ' 숙제</h2><div class="field"><label>이름</label><input class="in" id="tn" maxlength="80" value="' + esc(t.title) + '"></div>' +
      '<div class="field"><label>주기</label><div class="seg" id="tw"><button data-w="0" class="' + (t.weekly ? '' : 'on') + '">일일</button><button data-w="1" class="' + (t.weekly ? 'on' : '') + '">주간</button></div></div>' +
      '<div class="two"><div class="field"><label>횟수</label><input class="in" id="tc" type="number" inputmode="numeric" min="1" max="99" value="' + Math.max(1, t.target) + '"></div>' +
      '<div class="field"><label>오늘 목록</label><select class="in" id="ts">' + opt([[1, '보이기'], [0, '숨기기']], t.showToday ? 1 : 0) + '</select></div></div><div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="cancel">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    let weekly = t.weekly;
    s.querySelectorAll('#tw button').forEach(b => b.onclick = () => { weekly = b.dataset.w === '1'; s.querySelectorAll('#tw button').forEach(x => x.classList.toggle('on', x === b)); });
    s.querySelector('#ok').onclick = () => {
      const nm = val('#tn'), c = parseInt(val('#tc'), 10); if (!nm) return err('이름을 적어 주세요', '#tn'); if (!(c >= 1 && c <= 99)) return err('횟수는 1에서 99 사이로 적어 주세요', '#tc');
      if (weekly !== t.weekly) { t.count = 0; t.stamp = ''; }
      Object.assign(t, { title: nm, weekly, target: c, showToday: val('#ts') === '1' });
      if (isNew) { t.id = NB.NewId(); g.tasks.push(t); }
      closeSheet(); changed();
    };
    const c = s.querySelector('#cancel'); if (c) c.onclick = closeSheet;
    const del = s.querySelector('#del'); if (del) del.onclick = () => { closeSheet(); remove('숙제를 지웠습니다', () => { g.tasks = g.tasks.filter(x => x !== t); }); };
    if (isNew) setTimeout(() => s.querySelector('#tn').focus(), 250);
  }
  const findHw = v => { const [gi, ti] = v.split('|'), g = D().games.find(x => x.id === gi); return { g, t: g && g.tasks.find(x => x.id === ti) }; };

  // ---- 캘린더 ----
  function pCalendar() {
    const y = calMonth.getFullYear(), m = calMonth.getMonth(), first = new Date(y, m, 1), start = NB.addDays(first, -first.getDay()), today = NB.D(now()), sel = NB.D(calSel);
    let s = '<div class="month"><button class="icon" id="prevM" aria-label="지난달">‹</button><b>' + y + '년 ' + (m + 1) + '월</b><button class="icon" id="nextM" aria-label="다음 달">›</button></div>';
    s += '<div class="card"><div class="grid">' + WEEKDAYS.map(w => '<div class="wd">' + w + '</div>').join('');
    const weeks = Math.ceil((first.getDay() + NB.daysIn(y, m)) / 7);
    for (let i = 0; i < weeks * 7; i++) {
      const d = NB.addDays(start, i), k = NB.D(d), evs = NB.On(D(), d).length, shs = shOn(d).length, tds = D().todos.filter(t => !t.doneAt && t.date === k).length;
      const cls = ['day', d.getMonth() !== m ? 'other' : '', d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : '', NB.Holiday(d) ? 'holi' : '', k === today ? 'today' : '', k === sel ? 'sel' : ''].filter(Boolean).join(' ');
      s += '<button class="' + cls + '" data-day="' + k + '"><span class="n">' + d.getDate() + '</span><span class="dots">' + '<i></i>'.repeat(Math.min(3, evs)) + (shs ? '<i class="s"></i>' : '') + (tds ? '<i class="t"></i>' : '') + '</span></button>';
    }
    s += '</div></div>';
    const h = NB.Holiday(calSel), evs = bothOn(calSel), tds = D().todos.filter(t => t.date === sel);
    s += '<div class="sec">' + md(calSel) + (h ? ' <span class="holi">' + esc(h) + '</span>' : '') + '</div><div class="card">';
    if (!evs.length && !tds.length) s += '<div class="empty">일정이 없습니다</div>';
    for (const { e, sh } of evs) s += '<div class="row' + (e.doneDates.includes(sel) ? ' done' : '') + (sh ? '" data-sev="' + esc(e.id) + '|' + sel : '" data-ev="' + esc(e.id)) + '"><div class="txt"><div class="t">' + esc(e.title) + '</div><div class="s">' + NB.Clock12(e.time) + (e.repeat !== 'none' ? ' · ' + REPEATS.find(r => r[0] === e.repeat)[1] : '') + (sh ? ' · ' + esc(shName()) : e.share ? ' · 같이 보기' : '') + (e.memo ? ' · ' + esc(e.memo.split('\n')[0]) : '') + '</div></div></div>';
    for (const t of tds) s += '<div class="row' + (t.doneAt ? ' done' : '') + '" data-todo="' + esc(t.id) + '"><span class="check' + (t.doneAt ? ' on' : '') + '"></span><div class="txt"><div class="t">' + esc(t.title) + '</div><div class="s">할 일</div></div><button class="more-btn" data-etodo="' + esc(t.id) + '" aria-label="고치기">⋯</button></div>';
    if (!Store.locked()) { const tx = D().book.txs.filter(t => t.date === sel), out = NB.Total(tx, false), inc = NB.Total(tx, true); if (tx.length) s += '<div class="row" data-money="' + sel + '"><div class="txt"><div class="t">' + (out || !inc ? '쓴 돈' : '들어온 돈') + '</div></div><span class="r money' + (out || !inc ? '' : ' in') + '">' + NB.Won(out || !inc ? out : inc) + '</span><span class="chev">›</span></div>'; }
    s += '</div><button class="fab" id="addEv">+ 일정</button>';
    return s;
  }

  // ---- 가계부 ----
  function lockPage(what) {
    return '<div class="lockbox"><div class="ic">🔒</div><h3>' + what + '가 잠겨 있습니다</h3><input class="in" id="pw" type="password" placeholder="비밀번호" autocomplete="off" enterkeyhint="go"><div class="err" id="perr"></div><button class="btn primary" id="unlock">열기</button><button class="btn ghost" id="byCode">비밀번호를 잊었어요</button></div>';
  }
  let wrong = 0, waitTill = 0;
  async function tryUnlock(pw, code) {
    const left = Math.ceil((waitTill - Date.now()) / 1000);
    if (left > 0) return left + '초 뒤에 다시 해 주세요';
    if (!pw) return code ? '복구 코드를 적어 주세요' : '비밀번호를 적어 주세요';
    if (await Store.unlock(pw, code)) { wrong = 0; lastTouch = Date.now(); return ''; }
    if (++wrong % 5 === 0) { waitTill = Date.now() + 30000; return '여러 번 틀려서 30초 동안 잠급니다'; }
    return code ? '복구 코드가 맞지 않습니다' : '비밀번호가 맞지 않습니다';
  }
  function bindLock() {
    const go3 = async () => { const b = $('#unlock'); b.disabled = true; b.textContent = '여는 중…'; const e = await tryUnlock($('#pw').value, false); if (e) { $('#perr').textContent = e; b.disabled = false; b.textContent = '열기'; $('#pw').select(); } else render(); };
    $('#unlock').onclick = go3; $('#pw').onkeydown = e => { if (e.key === 'Enter') go3(); };
    $('#byCode').onclick = () => {
      const s = openSheet('<h2>복구 코드로 열기</h2><p class="note">비밀번호를 걸 때 받은 코드를 적어 주세요. 새 비밀번호는 PC 내비서에서 정해 주세요.</p><div class="field"><input class="in" id="rc" autocapitalize="characters" autocomplete="off" placeholder="ABCD-EFGH-JKMN-PQRS"></div><div class="err"></div><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="ok">열기</button></div>');
      s.querySelector('#no').onclick = closeSheet;
      s.querySelector('#ok').onclick = async () => { const e = await tryUnlock(val('#rc'), true); if (e) return err(e, '#rc'); closeSheet(); };
    };
  }
  function pLedger() {
    if (Store.locked()) return lockPage('가계부');
    const b = D().book, n = now(), ym = NB.Ym(ledMonth), txs = NB.In(b, ym), out = NB.Total(txs, false), inc = NB.Total(txs, true), cur = ym === NB.Ym(n);
    let s = '<div class="seg" style="margin-bottom:12px"><button id="byPay" class="' + (!ledYear && ledPay ? 'on' : '') + '">월급날 기준</button><button id="byMonth" class="' + (ledYear || ledPay ? '' : 'on') + '">월별</button><button id="byYear" class="' + (ledYear ? 'on' : '') + '">연간</button></div>';
    if (ledYear) return s + yearView(b);
    if (ledPay) return s + payView(b);
    s += '<div class="month"><button class="icon" id="prevL" aria-label="지난달">‹</button><b>' + ledMonth.getFullYear() + '년 ' + (ledMonth.getMonth() + 1) + '월</b><button class="icon" id="nextL" aria-label="다음 달">›</button></div>';
    s += '<div class="card sum"><div class="s" style="color:var(--sub);font-size:14px">쓴 돈</div><div class="big">' + NB.Won(out) + '</div>';
    if (b.budget > 0) {
      const p = Math.min(100, out / b.budget * 100), rest = b.budget - out;
      s += '<div class="meter"><i class="' + (rest < 0 ? 'over' : '') + '" style="width:' + p.toFixed(1) + '%"></i></div><div class="line"><span>예산 ' + NB.Won(b.budget) + '</span><span>' + (rest >= 0 ? NB.Won(rest) + ' 남음' : NB.Won(-rest) + ' 넘음') + '</span></div>';
    }
    s += '<div class="line"><span>들어온 돈</span><span class="money in">' + NB.Won(inc) + '</span></div>';
    const prev = NB.PrevSpent(b, ledMonth, n);
    if (prev >= 0) { const diff = out - prev; s += '<div class="line"><span>' + (cur ? '지난달 같은 날보다' : '지난달보다') + '</span><span>' + (diff === 0 ? '같음' : NB.Won(Math.abs(diff)) + (diff > 0 ? ' 더 씀' : ' 덜 씀')) + '</span></div>'; }
    if (cur) { const fl = NB.FixedLeft(b, n); if (fl > 0) s += '<div class="line"><span>이번 달 남은 고정 지출</span><span>' + NB.Won(fl) + '</span></div>'; }
    s += '</div><button class="btn outline wide" id="budget">예산과 분류 고치기</button>';
    const cats = NB.ByCat(txs, false);
    if (cats.length) {
      const top = cats[0].amount;
      s += '<div class="sec">분류별 지출</div><div class="card" style="padding:6px 0">' + cats.map(c => { const cb = b.catBudget[c.name] || 0; return '<div class="catrow"><span class="nm">' + esc(c.name || '기타') + '</span><span class="meter"><i class="' + (cb && c.amount > cb ? 'over' : '') + '" style="width:' + (c.amount / top * 100).toFixed(1) + '%"></i></span><span class="v">' + NB.Won(c.amount) + '</span></div>'; }).join('') + '</div>';
    }
    s += fixedView(b, n, ym, cur) + '<div class="sec">기록 ' + txs.length + '건</div>';
    if (!txs.length) s += '<div class="card"><div class="empty">이 달 기록이 없습니다</div></div>';
    return s + txDays(txs) + '<button class="fab" id="addTx">+ 기록</button>';
  }
  function txDays(txs) {
    let s = ''; const days = [...new Set(txs.map(t => t.date))].sort().reverse();
    for (const d of days) {
      const dd = NB.TryDate(d), list = txs.filter(t => t.date === d);
      s += '<div class="sec" style="margin-top:14px">' + (dd ? (dd.getMonth() + 1) + '월 ' + dd.getDate() + '일 ' + NB.Kday(dd) : esc(d)) + '<span class="more" style="color:var(--sub)">' + NB.Won(NB.Total(list, false)) + '</span></div><div class="card">';
      s += list.map(t => '<div class="row" data-tx="' + esc(t.id) + '"><div class="txt"><div class="t">' + esc(t.memo || t.cat || (t.income ? '수입' : '지출')) + '</div><div class="s">' + esc(t.cat) + (t.fixedId ? ' · 고정' : '') + '</div></div><span class="r money' + (t.income ? ' in' : '') + '">' + (t.income ? '+' : '') + NB.Won(t.amount) + '</span></div>').join('') + '</div>';
    }
    return s;
  }
  // 월급날부터 다음 월급 전날까지. 아직 안 나간 고정비도 미리 넣어 보여 준다
  function payView(b) {
    const { from, to } = NB.PaySpan(b, payMonth()), { done: txs, plan, gone, will, inc, have, left, cur, days } = NB.PayState(b, from, to, now());
    const md2 = d => (d.getMonth() + 1) + '월 ' + d.getDate() + '일', line = (a, v, c = '') => '<div class="line"><span>' + a + '</span><span class="money' + c + '">' + v + '</span></div>', pc = v => Math.max(0, Math.min(100, v / inc * 100));
    let s = '<div class="month"><button class="icon" id="prevP" aria-label="이전 기간">‹</button><b>' + md2(from) + ' ~ ' + md2(to) + '</b><button class="icon" id="nextP" aria-label="다음 기간">›</button></div>';
    s += '<div class="card sum"><div class="s" style="color:var(--sub);font-size:14px">' + (inc <= 0 ? '나가는 돈' : cur ? '지금 남은 돈' : '남은 돈') + '</div><div class="big">' + NB.Won(inc > 0 ? have : gone + will) + '</div>';
    if (inc > 0) s += '<div class="meter pay" role="img" aria-label="들어온 돈의 ' + Math.round(gone / inc * 100) + '%를 썼고 ' + Math.round(will / inc * 100) + '%가 나갈 예정"><i style="width:' + pc(gone).toFixed(1) + '%"></i><i class="' + (left < 0 ? 'over' : 'plan') + '" style="width:' + Math.min(pc(will), 100 - pc(gone)).toFixed(1) + '%"></i></div>' + line('들어온 돈', NB.Won(inc), ' in');
    s += line('<i class="pkey"></i>지금까지 쓴 돈' + (inc > 0 ? ' ' + Math.round(gone / inc * 100) + '%' : ''), NB.Won(gone)) + line('<i class="pkey plan"></i>나갈 예정', NB.Won(will));
    if (inc > 0) s += '<div class="verdict' + (left < 0 ? ' bad' : '') + '"><b>' + (left < 0 ? NB.Won(-left) + ' 모자랍니다' : (will > 0 ? '다 내고 ' : '') + NB.Won(left) + ' 남습니다') + '</b>' + (cur && left > 0 ? '<span>' + md2(to) + '까지 하루 ' + NB.Won(Math.floor(left / days)) + '씩 쓸 수 있습니다</span>' : '') + '</div>';
    s += '</div><button class="btn outline wide" id="payday">월급날 매달 ' + NB.PayDay(b) + '일, 바꾸기</button>';
    if (plan.length) s += '<div class="sec">나갈 예정 ' + plan.length + '건<span class="more" style="color:var(--sub)">' + NB.Won(will) + '</span></div><div class="card">' + plan.map(t => { const d = NB.TryDate(t.date); return '<div class="row" data-' + (b.txs.includes(t) ? 'tx' : 'fixed') + '="' + esc(t.id) + '"><div class="txt"><div class="t">' + esc(t.memo || t.cat) + '</div><div class="s">' + md2(d) + ' ' + NB.Kday(d) + ' · ' + esc(t.cat) + '</div></div><span class="r money' + (t.income ? ' in' : '') + '">' + (t.income ? '+' : '') + NB.Won(t.amount) + '</span></div>'; }).join('') + '</div>';
    s += '<div class="sec">기록 ' + txs.length + '건</div>' + (txs.length ? txDays(txs) : '<div class="card"><div class="empty">이 기간에는 기록이 없습니다</div></div>');
    return s + '<button class="fab" id="addTx">+ 기록</button>';
  }
  function paydaySheet() {
    const s = openSheet('<h2>월급날</h2><div class="field"><label>매달 며칠</label><input class="in" id="pd" type="number" inputmode="numeric" min="1" max="31" value="' + NB.PayDay(D().book) + '"></div><p class="note">월급날부터 다음 월급 전날까지를 한 기간으로 봅니다. 31일로 정하면 짧은 달은 말일로 봅니다.</p><div class="err"></div><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="ok">저장</button></div>');
    s.querySelector('#no').onclick = closeSheet;
    s.querySelector('#ok').onclick = () => { if (Store.locked()) return err(LOCKED); const d = +val('#pd'); if (!(Number.isInteger(d) && d >= 1 && d <= 31)) return err('1에서 31 사이 숫자로 적어 주세요', '#pd'); D().book.payday = d; payM = null; closeSheet(); changed(); toast('월급날을 ' + d + '일로 정했습니다'); };
  }
  function txSheet(t) {
    const b = D().book, isNew = !t; t = t || NB.Tx({ date: ledPay && !ledYear ? (payM ? NB.D(NB.PaySpan(b, payM).from) : NB.D(now())) : NB.D(NB.Ym(ledMonth) === NB.Ym(now()) ? now() : ledMonth) });
    let income = t.income, cat = t.cat;
    const chips = () => (income ? b.inCats : b.outCats).map(c => '<button data-cat="' + esc(c) + '" class="' + (c === cat ? 'on' : '') + '">' + esc(c) + '</button>').join('');
    const s = openSheet('<h2>' + (isNew ? '새 기록' : t.fixedId ? '고정비 기록' : '기록') + '</h2><div class="field"><div class="seg" id="io"><button data-i="0" class="' + (income ? '' : 'on') + '">지출</button><button data-i="1" class="' + (income ? 'on' : '') + '">수입</button></div></div>' +
      '<div class="field"><label>금액</label><input class="in amount" id="xa" inputmode="numeric" placeholder="9000 또는 1만 5천" value="' + (t.amount ? t.amount.toLocaleString('en-US') : '') + '"></div>' +
      '<div class="field"><label>분류</label><div class="chips" id="xc">' + chips() + '</div></div>' +
      '<div class="two"><div class="field"><label>날짜</label><input class="in" id="xd" type="date" value="' + esc(t.date) + '"></div><div class="field"><label>내용</label><input class="in" id="xm" maxlength="100" value="' + esc(t.memo) + '"></div></div>' + (isNew ? '<label class="tick"><input type="checkbox" id="rep"><span></span></label>' : '') + '<div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="cancel">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    const bindChips = () => s.querySelectorAll('#xc button').forEach(x => x.onclick = () => { cat = x.dataset.cat; s.querySelectorAll('#xc button').forEach(y => y.classList.toggle('on', y === x)); });
    bindChips();
    s.querySelectorAll('#io button').forEach(x => x.onclick = () => {
      income = x.dataset.i === '1'; s.querySelectorAll('#io button').forEach(y => y.classList.toggle('on', y === x));
      if (!(income ? b.inCats : b.outCats).includes(cat)) cat = ''; s.querySelector('#xc').innerHTML = chips(); bindChips();
    });
    const rep = s.querySelector('#rep'), say = () => { const d = NB.TryDate(val('#xd')); rep.nextElementSibling.textContent = '매달 ' + (d ? d.getDate() : '') + '일에 자동으로 기록 (고정비)'; };
    if (rep) { say(); s.querySelector('#xd').onchange = say; }
    s.querySelector('#ok').onclick = () => {
      if (Store.locked()) return err('그사이 가계부가 잠겼습니다. 닫고 비밀번호를 넣은 뒤 다시 적어 주세요');
      const b = D().book, a = NB.ParseMoney(val('#xa')), d = val('#xd');
      if (a == null) return err('금액을 9000 이나 1만 5천처럼 적어 주세요', '#xa');
      if (!NB.TryDate(d)) return err('날짜를 골라 주세요', '#xd');
      if (rep && rep.checked) {
        // 고른 날짜의 달부터 매달. 앞날이면 그날이 되었을 때 기록된다
        const nm = val('#xm'), d0 = NB.TryDate(d); if (!nm) return err('매달 기록할 이름을 내용 칸에 적어 주세요. 예: 월세', '#xm');
        b.fixeds.push(NB.Fixed({ id: NB.NewId(), title: nm, cat: cat || '기타', income, amount: a, day: d0.getDate(), last: NB.Ym(new Date(d0.getFullYear(), d0.getMonth() - 1, 1)) }));
        NB.RunFixed(b, now()); closeSheet(); changed(); toast('고정비로 등록했습니다. 매달 ' + d0.getDate() + '일에 저절로 기록됩니다'); return;
      }
      Object.assign(t, { income, amount: a, cat: cat || '기타', date: d, memo: val('#xm') });
      if (isNew) { t.id = NB.NewId(); b.txs.push(t); }
      closeSheet(); changed(); toast((income ? '수입 ' : '지출 ') + NB.Won(a) + ' 기록했습니다');
    };
    const c = s.querySelector('#cancel'); if (c) c.onclick = closeSheet;
    const del = s.querySelector('#del'); if (del) del.onclick = () => { closeSheet(); if (Store.locked()) return; remove('기록을 지웠습니다', () => { const b = D().book; b.txs = b.txs.filter(x => x !== t); }); };
    if (isNew) setTimeout(() => s.querySelector('#xa').focus(), 250);
  }

  // 매달 고정비: 이번 달에 기록됐는지, 아직인지
  function fixedView(b, n, ym, cur) {
    const l = b.fixeds.slice().sort((x, y) => x.income - y.income || x.day - y.day); let s = '<div class="sec">매달 고정비<button class="more" id="addFixed">추가</button></div><div class="card">';
    if (!l.length) return s + '<div class="empty">월세, 통신비, 구독료를 날짜와 함께 등록하면<br>매달 저절로 기록됩니다</div></div>';
    s += '<div class="row slim"><div class="txt s">한 달 합계</div><span class="r">' + NB.Won(l.filter(f => !f.income).reduce((a, f) => a + f.amount, 0)) + '</span></div>';
    for (const f of l) {
      const st = b.txs.some(t => t.id === 'f' + f.id + ym.replace('-', '')) ? ', 기록됨' : cur && f.last < ym ? ', 예정' : '';
      s += '<div class="row" data-fixed="' + esc(f.id) + '"><div class="txt"><div class="t">' + esc(f.title) + '</div><div class="s">매달 ' + f.day + '일' + st + '</div></div><span class="r money' + (f.income ? ' in' : '') + '">' + (f.income ? '+' : '') + NB.Won(f.amount) + '</span></div>';
    }
    return s + '</div>';
  }
  const LOCKED = '그사이 가계부가 잠겼습니다. 닫고 비밀번호를 넣은 뒤 다시 적어 주세요';
  function fixedSheet(f) {
    const isNew = !f, n = now(), b0 = D().book; f = f || NB.Fixed({ cat: b0.outCats.includes('주거·통신') ? '주거·통신' : b0.outCats[0], day: 0 }); let income = f.income;
    const cats = () => { const l = (income ? b0.inCats : b0.outCats).slice(); if (income === f.income && f.cat && !l.includes(f.cat)) l.push(f.cat); return opt(l.map(c => [c, c]), income === f.income ? f.cat : l[0]); };
    const s = openSheet('<h2>' + (isNew ? '고정비 추가' : '고정비 수정') + '</h2><div class="field"><div class="seg" id="io"><button data-i="0" class="' + (income ? '' : 'on') + '">지출</button><button data-i="1" class="' + (income ? 'on' : '') + '">수입</button></div></div>' +
      '<div class="field"><label>이름</label><input class="in" id="fn" maxlength="60" placeholder="예: 월세, 넷플릭스" value="' + esc(f.title) + '"></div>' +
      '<div class="two"><div class="field"><label>금액</label><input class="in" id="fa" placeholder="예: 50만" value="' + (f.amount ? f.amount.toLocaleString('en-US') : '') + '"></div><div class="field"><label>매달 며칠</label><input class="in" id="fd" type="number" inputmode="numeric" min="1" max="31" placeholder="1~31" value="' + (f.day || '') + '"></div></div>' +
      '<div class="field"><label>분류</label><select class="in" id="fc">' + cats() + '</select></div>' + (isNew ? '<label class="tick"><input type="checkbox" id="fm" checked><span>' + (n.getMonth() + 1) + '월 것도 기록하기</span></label>' : '<p class="note">바꾼 내용은 다음 기록부터 적용됩니다</p>') + '<div class="err"></div>' +
      '<div class="foot"><button class="btn ' + (isNew ? 'outline' : 'danger') + '" id="del">' + (isNew ? '취소' : '지우기') + '</button><button class="btn primary" id="ok">' + (isNew ? '추가' : '저장') + '</button></div>');
    s.querySelectorAll('#io button').forEach(x => x.onclick = () => { income = x.dataset.i === '1'; s.querySelectorAll('#io button').forEach(y => y.classList.toggle('on', y === x)); s.querySelector('#fc').innerHTML = cats(); });
    s.querySelector('#ok').onclick = () => {
      if (Store.locked()) return err(LOCKED);
      const nm = val('#fn'), a = NB.ParseMoney(val('#fa')), d = +val('#fd'), b = D().book;
      if (!nm) return err('이름을 적어 주세요', '#fn'); if (a == null) return err('금액을 50000 이나 5만처럼 적어 주세요', '#fa'); if (!(Number.isInteger(d) && d >= 1 && d <= 31)) return err('날짜를 1에서 31 사이 숫자로 적어 주세요', '#fd');
      Object.assign(f, { title: nm, amount: a, day: d, income, cat: val('#fc') });
      if (isNew) { f.id = NB.NewId(); f.last = NB.Ym(s.querySelector('#fm').checked ? new Date(n.getFullYear(), n.getMonth() - 1, 1) : n); b.fixeds.push(f); }
      NB.RunFixed(b, now()); closeSheet(); changed(); toast(isNew ? '고정비로 등록했습니다. 매달 ' + d + '일에 저절로 기록됩니다' : '고쳤습니다');
    };
    s.querySelector('#del').onclick = () => { closeSheet(); if (!isNew && !Store.locked()) remove('고정비를 지웠습니다. 이미 기록된 것은 남아 있습니다', () => { const b = D().book; b.fixeds = b.fixeds.filter(x => x !== f); }); };
    if (isNew) setTimeout(() => s.querySelector('#fn').focus(), 250);
  }
  function budgetSheet() {
    const b0 = D().book, line = (c, inc) => '<div class="catedit" data-old="' + esc(c) + '"><input class="in cn" maxlength="12" aria-label="분류 이름" placeholder="분류 이름" value="' + esc(c) + '">' + (inc ? '' : '<input class="in cm" aria-label="분류 예산" placeholder="예산 없음" value="' + (b0.catBudget[c] > 0 ? b0.catBudget[c].toLocaleString('en-US') : '') + '">') + '<button class="more-btn" data-rm aria-label="분류 빼기">×</button></div>';
    const s = openSheet('<h2>예산과 분류</h2><div class="field"><label>한 달 전체 예산</label><input class="in" id="bt" placeholder="비우면 예산 없음, 예: 80만" value="' + (b0.budget > 0 ? b0.budget.toLocaleString('en-US') : '') + '"></div>' +
      '<div class="field"><label>지출 분류와 분류별 예산</label><div id="co">' + b0.outCats.map(c => line(c, false)).join('') + '</div><button class="btn ghost" data-addc="co">+ 지출 분류</button></div>' +
      '<div class="field"><label>수입 분류</label><div id="ci">' + b0.inCats.map(c => line(c, true)).join('') + '</div><button class="btn ghost" data-addc="ci">+ 수입 분류</button></div>' +
      '<div class="stick"><div class="err"></div><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="ok">저장</button></div></div>', true);
    s.onclick = ev => {
      const r = ev.target.closest('[data-rm]'), a = ev.target.closest('[data-addc]'); if (r) r.closest('.catedit').remove();
      if (a) { const h = s.querySelector('#' + a.dataset.addc); h.insertAdjacentHTML('beforeend', line('', a.dataset.addc === 'ci')); h.lastElementChild.querySelector('.cn').focus(); }
    };
    const shut = () => { s.onclick = null; closeSheet(); };
    s.querySelector('#no').onclick = shut;
    s.querySelector('#ok').onclick = () => {
      if (Store.locked()) return err(LOCKED);
      const bad = (m, e) => { err(m); if (e) e.focus(); }, money = e => { const v = e.value.trim(); return v === '' || v === '0' ? 0 : NB.ParseMoney(v); }, b = D().book;
      const tot = money(s.querySelector('#bt')); if (tot == null) return bad('전체 예산을 80만처럼 적어 주세요', s.querySelector('#bt'));
      const cb = {}, res = [];
      for (const [id, inc] of [['#co', false], ['#ci', true]]) {
        const seen = [], map = {};
        for (const r of s.querySelectorAll(id + ' .catedit')) {
          const e = r.querySelector('.cn'), nm = e.value.trim(), m = inc ? null : r.querySelector('.cm');
          if (!nm) return bad('분류 이름이 비어 있습니다', e); if (seen.includes(nm)) return bad("'" + nm + "' 분류가 두 개입니다", e); seen.push(nm);
          if (m) { const w = money(m); if (w == null) return bad(nm + ' 예산을 30만처럼 적어 주세요', m); if (w > 0) cb[nm] = w; }
          if (r.dataset.old && r.dataset.old !== nm) map[r.dataset.old] = nm;
        }
        if (!seen.length) return bad('분류가 하나는 있어야 합니다'); res.push([inc, seen, map]);
      }
      // 이름을 바꾸면 지난 기록의 분류도 같이 바꾼다
      for (const [inc, , map] of res) for (const x of b.txs.concat(b.fixeds)) if (x.income === inc && Object.hasOwn(map, x.cat)) x.cat = map[x.cat];
      Object.assign(b, { budget: tot, catBudget: cb, outCats: res[0][1], inCats: res[1][1] }); shut(); changed(); toast('저장했습니다');
    };
  }
  function yearView(b) {
    const y = ledMonth.getFullYear(), txs = NB.In(b, y + '-'), out = NB.Total(txs, false), inc = NB.Total(txs, true), cats = NB.ByCat(txs, false);
    let s = '<div class="month"><button class="icon" id="prevY" aria-label="지난해">‹</button><b>' + y + '년</b><button class="icon" id="nextY" aria-label="다음 해">›</button></div>' +
      '<div class="card sum"><div class="s" style="color:var(--sub);font-size:14px">쓴 돈</div><div class="big">' + NB.Won(out) + '</div><div class="line"><span>들어온 돈</span><span class="money in">' + NB.Won(inc) + '</span></div></div><div class="card">';
    const ms = Array.from({ length: 12 }, (_, i) => NB.In(b, y + '-' + NB.pad(i + 1))), top = Math.max(1, ...ms.map(l => NB.Total(l, false)));
    ms.forEach((l, i) => { const o = NB.Total(l, false), n = NB.Total(l, true); s += '<div class="row slim" data-month="' + i + '"><span class="mn">' + (i + 1) + '월</span><span class="meter"><i style="width:' + (o / top * 100).toFixed(1) + '%"></i></span><span class="mv">' + (o || n ? NB.Won(o) : '-') + (n ? '<br><small class="money in">+' + NB.Won(n) + '</small>' : '') + '</span></div>'; });
    s += '</div>';
    if (cats.length) s += '<div class="sec">분류별 지출</div><div class="card" style="padding:6px 0">' + cats.map(c => '<div class="catrow"><span class="nm">' + esc(c.name || '기타') + '</span><span class="meter"><i style="width:' + (c.amount / cats[0].amount * 100).toFixed(1) + '%"></i></span><span class="v">' + NB.Won(c.amount) + '</span></div>').join('') + '</div>';
    return s;
  }

  // ---- 메모 ----
  function pMemo() {
    if (Store.memoLocked()) return lockPage('메모');
    let s = '<div class="seg" style="margin-bottom:12px">' + [['all', '메모'], ['office', '회사'], ['home', '집']].map(([k, n]) => '<button data-mtab="' + k + '" class="' + (k === memoTab ? 'on' : '') + '">' + n + '</button>').join('') + '</div>';
    if (PADS[memoTab]) {
      const m = D().memos.find(x => x.id === PADS[memoTab][0]);
      return s + '<div class="card padbox"><textarea id="pad" maxlength="100000" aria-label="' + PADS[memoTab][1] + ' 메모장" placeholder="' + PADS[memoTab][1] + ' 메모를 적으세요">' + esc(m ? m.text : '') + '</textarea></div><div class="padfoot"><span>PC 바탕화면 메모장의 ' + PADS[memoTab][1] + ' 탭과 같은 글입니다</span><button class="btn ghost" id="padTodo">할 일로</button></div>';
    }
    // 메모장 두 개는 탭에 있으니 찾을 때만 목록에 같이 보인다
    const all = D().memos.filter(m => m.text.trim() !== '' && (memoQ.trim() || !PAD_IDS.includes(m.id))), list = NB.FindMemos(all, memoQ);
    s += '<div class="add"><input class="in" id="memoQ" type="search" placeholder="메모 찾기" value="' + esc(memoQ) + '"></div><div class="card">';
    if (!list.length) s += '<div class="empty">' + (memoQ ? '찾는 메모가 없습니다' : '메모가 없습니다') + '</div>';
    s += list.map(m => { const pi = PAD_IDS.indexOf(m.id); return '<div class="row" data-memo="' + esc(m.id) + '"><div class="txt"><div class="t">' + (pi >= 0 ? '<span class="pin">' + ['회사', '집'][pi] + '</span>' : m.pinned ? '<span class="pin">고정</span>' : '') + esc(NB.MemoTitle(m)) + '</div><div class="s">' + esc((m.updated || '').slice(5, 16)) + '  ' + esc(NB.Snippet(m, memoQ)) + '</div></div></div>'; }).join('');
    return s + '</div><button class="fab" id="addMemo">+ 메모</button>';
  }
  // 메모장에 적은 것을 저장한다. 적은 게 없으면 다른 기기에서 온 글을 덮지 않는다
  function flushPad() {
    clearTimeout(padTimer); const p = $('#pad'); if (!p || p.value === padBase || !PADS[memoTab] || Store.memoLocked()) return;
    let m = D().memos.find(x => x.id === PADS[memoTab][0]); if (!m) { m = NB.Memo({ id: PADS[memoTab][0] }); D().memos.push(m); }
    m.text = padBase = p.value; m.updated = NB.Stamp(now()); Store.changed();
  }
  function todoFromMemo(m) {
    const lines = NB.TodoLines(m.text); if (!lines.length) { closeSheet(); return toast('할 일로 바꿀 내용이 없습니다'); }
    const pad = PAD_IDS.includes(m.id), s = openSheet('<h2>할 일로 바꾸기</h2>' + (lines.length > 1 ? '<p class="note">한 줄이 할 일 하나가 됩니다</p>' : '') + '<div class="field">' + lines.map((l, i) => '<label class="tick"><input type="checkbox" class="ln" data-n="' + i + '" checked><span>' + esc(l) + '</span></label>').join('') + '</div>' +
      '<div class="field"><label>언제 할 일인가요</label><input class="in" id="md" type="date" value="' + NB.D(now()) + '"></div>' + (pad ? '' : '<label class="tick"><input type="checkbox" id="mx"><span>바꾼 뒤 메모는 지우기</span></label>') + '<div class="err"></div><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="ok">바꾸기</button></div>');
    s.querySelector('#no').onclick = closeSheet;
    s.querySelector('#ok').onclick = () => {
      const pick = [...s.querySelectorAll('.ln')].filter(c => c.checked).map(c => lines[+c.dataset.n]), d = val('#md'), x = s.querySelector('#mx'), del = !!x && x.checked;
      if (!pick.length) return err('할 일로 바꿀 줄을 하나는 골라 주세요'); if (!NB.TryDate(d)) return err('날짜를 골라 주세요', '#md');
      closeSheet(); remove((d === NB.D(now()) ? '오늘' : md(NB.TryDate(d))) + ' 할 일 ' + pick.length + '개를 만들었습니다', () => { for (const t of pick) D().todos.push(NB.Todo({ id: NB.NewId(), title: t, date: d })); if (del) D().memos = D().memos.filter(y => y.id !== m.id); });
    };
  }
  function memoSheet(m) {
    const isNew = !m; m = m || NB.Memo({ id: NB.NewId() });
    const s = openSheet('<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><button class="btn ghost" id="done" style="padding-left:0">완료</button><span style="flex:1"></span><button class="btn outline" id="toTodo">할 일로</button><button class="btn outline" id="pin">' + (m.pinned ? '고정 풀기' : '고정') + '</button>' + (isNew ? '' : '<button class="btn danger" id="del">지우기</button>') + '</div><textarea class="memo-edit" id="mt" placeholder="메모를 적어 주세요">' + esc(m.text) + '</textarea>', true);
    const ta = s.querySelector('#mt'); let timer = 0, base = ta.value; const added = () => D().memos.includes(m);
    const flush = () => {
      clearTimeout(timer); if (ta.value === base || Store.memoLocked()) return;
      m.text = base = ta.value; m.updated = NB.Stamp(now());
      if (!added() && m.text.trim() !== '') D().memos.push(m);
      Store.changed();
    };
    ta.oninput = () => { clearTimeout(timer); timer = setTimeout(flush, 700); };
    closeSheet.guard = () => { flush(); closeSheet.guard = null; }; closeSheet.flush = flush;
    s.querySelector('#done').onclick = () => {
      flush(); closeSheet.guard = null;
      if (added() && m.text.trim() === '') { D().memos = D().memos.filter(x => x !== m); Store.changed(); }      // 비운 메모는 지운다
      closeSheet();
    };
    s.querySelector('#pin').onclick = () => { flush(); m.pinned = !m.pinned; if (!added()) D().memos.push(m); m.updated = m.updated || NB.Stamp(now()); Store.changed(); s.querySelector('#pin').textContent = m.pinned ? '고정 풀기' : '고정'; };
    s.querySelector('#toTodo').onclick = () => { flush(); closeSheet.guard = null; todoFromMemo(m); };
    const del = s.querySelector('#del'); if (del) del.onclick = () => { closeSheet.guard = null; closeSheet(); remove('메모를 지웠습니다', () => { D().memos = D().memos.filter(x => x !== m); }); };
    if (isNew) setTimeout(() => ta.focus(), 250);
  }

  // ---- 누르기 (한곳에서 받는다) ----
  main.addEventListener('click', ev => {
    const el = ev.target.closest('button, .row, [data-day]'); if (!el) return;
    const ds = el.dataset;
    if (sorting && ds.key) return;
    if (ds.kind) { draft.force = ds.kind; drawQuick(); return; }
    if (ds.go) return go(ds.go);
    if (ds.up) { const [k, id, d] = ds.up.split('|'), x = D()[k].find(i => i.id === id); if (x) k === 'events' ? eventSheet(x, NB.TryDate(d)) : todoSheet(x); return; }
    if (ds.sev) { const [id, d] = ds.sev.split('|'), e = shEvents().find(x => x.id === id); if (e) sharedSheet(e, NB.TryDate(d)); return; }
    if (ds.dd) { const [w, id, d] = ds.dd.split('|'), e = (w === 'sh' ? shEvents() : D().events).find(x => x.id === id); if (e) (w === 'sh' ? sharedSheet : eventSheet)(e, NB.TryDate(d)); return; }
    if (ds.etodo) { const t = D().todos.find(x => x.id === ds.etodo); if (t) todoSheet(t); return; }
    if (ds.money) { const d = NB.TryDate(ds.money); ledMonth = new Date(d.getFullYear(), d.getMonth(), 1); ledYear = ledPay = false; return go('ledger'); }
    if (ds.fixed) { const f = D().book.fixeds.find(x => x.id === ds.fixed); if (f) fixedSheet(f); return; }
    if (ds.month) { ledMonth = new Date(ledMonth.getFullYear(), +ds.month, 1); ledYear = false; setPay(false); window.scrollTo(0, 0); return render(); }
    if (ds.mtab) { flushPad(); memoTab = ds.mtab; Store.put('nb.memoTab', memoTab); return render(); }
    if (ds.edit) {
      const it = NB.TodayItems(D(), now()).find(i => i.key === ds.edit); if (!it) return;
      if (it.kind === 'event') eventSheet(it.ev, now()); else if (it.kind === 'todo') todoSheet(it.todo);
      return;
    }
    if (ds.key) return toggleItem(ds.key);
    if (ds.task) { const { g, t } = findHw(ds.task); if (t) taskSheet(g, t); return; }
    if (ds.hw) { const { g, t } = findHw(ds.hw); if (t) { NB.Bump(g, t, now()); changed(); } return; }
    if (ds.addtask) { const g = D().games.find(x => x.id === ds.addtask); if (g) taskSheet(g, null); return; }
    if (ds.game) { const g = D().games.find(x => x.id === ds.game); if (g) gameSheet(g); return; }
    if (ds.day) { calSel = NB.TryDate(ds.day); if (calSel.getMonth() !== calMonth.getMonth()) calMonth = new Date(calSel.getFullYear(), calSel.getMonth(), 1); render(); return; }
    if (ds.ev) { const e = D().events.find(x => x.id === ds.ev); if (e) eventSheet(e, calSel); return; }
    if (ds.todo) { const t = D().todos.find(x => x.id === ds.todo); if (t) { t.doneAt = t.doneAt ? '' : NB.Stamp(now()); changed(); } return; }
    if (ds.tx) { const t = D().book.txs.find(x => x.id === ds.tx); if (t) txSheet(t); return; }
    if (ds.memo) { const m = D().memos.find(x => x.id === ds.memo); if (m && PAD_IDS.includes(m.id)) { memoTab = m.id === PAD_IDS[0] ? 'office' : 'home'; Store.put('nb.memoTab', memoTab); memoQ = ''; render(); } else if (m) memoSheet(m); return; }
    switch (el.id) {
      case 'addQ': return addQuick();
      case 'newT': return todoSheet(null);
      case 'sort': sorting = !sorting; return render();
      case 'showDone': showDone = !showDone; return render();
      case 'byMonth': ledYear = false; setPay(false); return render();
      case 'byPay': ledYear = false; setPay(true); return render();
      case 'prevP': case 'nextP': { const m = payMonth(), x = new Date(m.getFullYear(), m.getMonth() + (el.id === 'nextP' ? 1 : -1), 1); payM = NB.Ym(x) === NB.Ym(NB.PayMonth(D().book, now())) ? null : x; return render(); }
      case 'payday': return paydaySheet();
      case 'byYear': ledYear = true; window.scrollTo(0, 0); return render();
      case 'prevY': case 'nextY': ledMonth = new Date(ledMonth.getFullYear() + (el.id === 'nextY' ? 1 : -1), ledMonth.getMonth(), 1); return render();
      case 'addFixed': return fixedSheet(null);
      case 'budget': return budgetSheet();
      case 'padTodo': { flushPad(); const m = D().memos.find(x => x.id === PADS[memoTab][0]); return m && m.text.trim() ? todoFromMemo(m) : toast('할 일로 바꿀 내용이 없습니다'); }
      case 'addEv': return eventSheet(null, page === 'calendar' ? calSel : now());
      case 'addGame': return gameSheet(null);
      case 'prevM': calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() - 1, 1); return render();
      case 'nextM': calMonth = new Date(calMonth.getFullYear(), calMonth.getMonth() + 1, 1); return render();
      case 'prevL': ledMonth = new Date(ledMonth.getFullYear(), ledMonth.getMonth() - 1, 1); return render();
      case 'nextL': ledMonth = new Date(ledMonth.getFullYear(), ledMonth.getMonth() + 1, 1); return render();
      case 'addTx': return txSheet(null);
      case 'addMemo': return memoSheet(null);
    }
  });
  main.addEventListener('keydown', ev => { if (ev.target.id === 'quick' && ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); addQuick(); } });
  // 종류 단추를 눌러도 자판이 내려가지 않게
  main.addEventListener('pointerdown', ev => { if (ev.target.closest('[data-kind]')) ev.preventDefault(); const h = ev.target.closest('.grip'); if (h) startDrag(ev, h.closest('.row')); });
  main.addEventListener('mousedown', ev => { if (ev.target.closest('[data-kind]')) ev.preventDefault(); });
  main.addEventListener('input', ev => {
    if (ev.target.id === 'quick') { draft.text = ev.target.value; if (!draft.text.trim()) draft.force = null; drawQuick(); return; }
    if (ev.target.id === 'pad') { clearTimeout(padTimer); padTimer = setTimeout(flushPad, 700); return; }
    if (ev.target.id === 'memoQ') { memoQ = ev.target.value; const pos = ev.target.selectionStart; render(); const q = $('#memoQ'); q.focus(); q.setSelectionRange(pos, pos); }
  });
  // 잠긴 화면은 그릴 때마다 단추를 다시 잇는다
  new MutationObserver(() => { if ($('#unlock') && !$('#unlock').bound) { $('#unlock').bound = true; bindLock(); } }).observe(main, { childList: true });

  // ---- 알림, 자동 잠금, 주기적 동기화 ----
  async function ring(title, sub) {
    toast('🔔 ' + title + ' · ' + sub);
    try {
      if (!Store.pushOn() && 'Notification' in window && Notification.permission === 'granted') {      // 폰 알림을 켰으면 서버가 보내므로 두 번 띄우지 않는다
        const reg = navigator.serviceWorker && await navigator.serviceWorker.getRegistration();
        if (reg) reg.showNotification(title, { body: sub, icon: 'icon-192.png', tag: title }); else new Notification(title, { body: sub });
      }
    } catch (e) { }
  }
  let lastMinute = '';
  function tick() {
    const n = now();
    if (D().vault && !Store.locked() && Date.now() - lastTouch > 5 * 60000) { Store.lock().then(() => { if ($('#sheetLayer').hidden) render(); }); }
    for (const a of NB.DueAlarms(D(), n, fired)) { fired.push(a.key); ring(a.title, a.sub); }
    while (fired.length && fired[0] < NB.D(NB.addDays(n, -2))) fired.shift();
    Store.put('nb.fired', fired);
    const mm = NB.Stamp(n).slice(0, 16);
    if (mm !== lastMinute || dirty) { lastMinute = mm; if ($('#sheetLayer').hidden && !typing() && !sorting) render(); }
  }
  ['pointerdown', 'keydown'].forEach(e => addEventListener(e, () => { lastTouch = Date.now(); }, { passive: true }));
  // 알림 밖을 누르면 알림(되돌리기)을 바로 닫는다
  addEventListener('pointerdown', ev => { const t = $('#toast'); if (!t.hidden && !t.contains(ev.target)) { t.hidden = true; clearTimeout(toast.timer); undo = null; } }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); flushPad(); if (closeSheet.flush) closeSheet.flush(); Store.saveNow(); Store.sync(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 60000 && D().vault && !Store.locked()) Store.lock().then(render);
    Store.sync(); tick();
  });
  addEventListener('online', () => Store.sync());
  addEventListener('pagehide', () => { flushPad(); Store.saveNow(); });

  // ---- 시작 ----
  Store.load();
  Planner.init({ render: () => { if ($('#sheetLayer').hidden && !typing()) render(); else dirty = true; }, openSheet, closeSheet, toast }, main);
  render();
  if (Store.loggedIn()) { Store.sync(); Store.pushKeep(); }
  setInterval(tick, 15000);
  setInterval(() => { if (!document.hidden) Store.sync(); }, 10000);      // 켜 둔 동안 10초마다 다른 기기에서 바꾼 것 받기
  setTimeout(tick, 1000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
