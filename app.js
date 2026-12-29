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
  const dark = () => matchMedia('(prefers-color-scheme: dark)').matches;
  const gameColor = i => (dark() ? GAME_DARK : GAME_COLORS)[Math.abs(i) % 6];
  const REPEATS = [['none', '반복 안 함'], ['daily', '매일'], ['weekday', '평일마다'], ['weekly', '매주'], ['monthly', '매월'], ['yearly', '매년']];
  const REMINDS = [[-1, '알림 없음'], [0, '시작할 때'], [5, '5분 전'], [10, '10분 전'], [15, '15분 전'], [30, '30분 전'], [60, '1시간 전'], [120, '2시간 전'], [1440, '하루 전']];
  const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토'];
  const md = d => (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + NB.Kday(d) + '요일';

  let page = Store.get('nb.page', 'today');
  let calMonth = NB.dayOf(now()); calMonth.setDate(1);
  let calSel = NB.dayOf(now());
  let ledMonth = new Date(now().getFullYear(), now().getMonth(), 1);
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
  function closeSheet() { $('#sheetLayer').hidden = true; $('#sheet').innerHTML = ''; render(); }
  $('#scrim').onclick = () => { if (closeSheet.guard && closeSheet.guard() === false) return; closeSheet(); };
  const opt = (list, v) => list.map(([k, n]) => '<option value="' + esc(k) + '"' + (String(k) === String(v) ? ' selected' : '') + '>' + esc(n) + '</option>').join('');
  const val = sel => { const e = $('#sheet ' + sel); return e ? e.value.trim() : ''; };
  const err = (m, focus) => { const e = $('#sheet .err'); if (e) e.textContent = m; if (focus) { const f = $('#sheet ' + focus); if (f) f.focus(); } };

  function go(p) {
    page = p; Store.put('nb.page', p); window.scrollTo(0, 0); render();
  }
  document.querySelectorAll('#tabs button').forEach(b => b.onclick = () => go(b.dataset.page));

  function render() {
    if (!Store.loggedIn()) { renderLogin(); return; }
    $('#tabs').hidden = false;
    document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('on', b.dataset.page === page));
    const names = { today: '오늘', homework: '숙제', calendar: '캘린더', ledger: '가계부', memo: '메모' };
    titleEl.textContent = names[page] || '내비서';
    const y = window.scrollY;
    main.innerHTML = ({ today: pToday, homework: pHomework, calendar: pCalendar, ledger: pLedger, memo: pMemo }[page] || pToday)();
    window.scrollTo(0, y);
    showStatus(Store.status);
  }

  // ---- 동기화 표시 ----
  function showStatus(s) {
    const d = $('#syncDot'); d.className = 'dot ' + (s.busy ? 'busy' : s.error ? 'err' : s.at ? 'ok' : '');
  }
  Store.onStatus = s => { showStatus(s); const st = $('#sheet .status'); if (st) st.innerHTML = statusHtml(); };
  Store.onChange = merged => { if (merged) undo = null; if ($('#sheetLayer').hidden) render(); };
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
      '<div class="card"><div class="status">' + statusHtml() + '</div><div class="row"><div class="txt"><div class="t">' + esc(Store.conf.email) + '</div><div class="s">PC 내비서와 같은 기록</div></div><button class="btn outline" id="syncNow">지금 맞추기</button></div></div>' +
      (D().vault ? '<div class="card"><div class="row"><div class="txt"><div class="t">가계부 비밀번호</div><div class="s">' + (Store.locked() ? '잠겨 있습니다' : '열려 있습니다. 5분 동안 안 쓰면 잠깁니다') + '</div></div>' + (Store.locked() ? '' : '<button class="btn outline" id="lockNow">잠그기</button>') + '</div></div>' : '') +
      '<div class="card"><div class="row"><div class="txt"><div class="t">일정 알림</div><div class="s">' + notifText() + '</div></div>' + (('Notification' in window) && Notification.permission === 'default' ? '<button class="btn outline" id="notif">켜기</button>' : '') + '</div></div>' +
      '<p class="note">비밀번호를 걸고 바꾸는 것, 고정비와 예산, 분류 고치기는 PC 내비서에서 해 주세요.</p>' +
      '<div class="foot"><button class="btn danger" id="logout">로그아웃</button><span style="flex:1"></span><button class="btn primary" id="close">닫기</button></div>');
    s.querySelector('#close').onclick = closeSheet;
    s.querySelector('#syncNow').onclick = () => Store.sync();
    const ln = s.querySelector('#lockNow'); if (ln) ln.onclick = async () => { await Store.lock(); closeSheet(); toast('잠갔습니다'); };
    const nb = s.querySelector('#notif'); if (nb) nb.onclick = async () => { try { await Notification.requestPermission(); } catch (e) { } closeSheet(); };
    s.querySelector('#logout').onclick = () => {
      const c = openSheet('<h2>로그아웃할까요?</h2><p class="note">이 폰에 담긴 기록을 지웁니다. 온라인과 PC 기록은 그대로 있어서 다시 로그인하면 돌아옵니다. 아직 못 올린 변경이 있으면 사라질 수 있습니다.</p><div class="foot"><button class="btn outline" id="no">취소</button><button class="btn primary" id="yes" style="background:var(--red)">로그아웃</button></div>');
      c.querySelector('#no').onclick = closeSheet;
      c.querySelector('#yes').onclick = () => { Store.logout(); closeSheet(); };
    };
  };
  function notifText() {
    if (!('Notification' in window)) return '홈 화면에 추가한 뒤 열면 켤 수 있습니다. 앱이 열려 있을 때 알려 드립니다';
    if (Notification.permission === 'granted') return '켜져 있습니다. 앱이 열려 있을 때 알려 드립니다';
    if (Notification.permission === 'denied') return '꺼져 있습니다. 아이폰 설정 > 알림에서 켜 주세요';
    return '앱이 열려 있을 때 알려 드립니다';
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
      (it.kind !== 'hw' ? '<button class="more-btn" data-edit="' + esc(it.key) + '" aria-label="고치기">⋯</button>' : '') + '</div>';
  }
  function pToday() {
    const n = now(), items = NB.TodayItems(D(), n), left = items.filter(i => !i.done), done = items.filter(i => i.done), h = NB.Holiday(n);
    let s = '<div class="head"><b>' + md(n) + '</b>' + (h ? ' <span class="holi">' + esc(h) + '</span>' : '') + ' · 남은 일 ' + left.length + '개</div>';
    s += '<div class="add"><input class="in" id="newTodo" placeholder="할 일 추가" enterkeyhint="done" maxlength="200"><button class="btn primary" id="addTodo">추가</button></div>';
    s += '<div class="card">' + (left.length ? left.map(i => itemRow(i, n)).join('') : '<div class="empty">오늘 할 일을 다 했습니다</div>') + '</div>';
    if (done.length) s += '<div class="sec">끝낸 것 ' + done.length + '</div><div class="card">' + done.map(i => itemRow(i, n)).join('') + '</div>';
    s += '<button class="fab" id="addEv">+ 일정</button>';
    return s;
  }
  function toggleItem(key) {
    const n = now(), today = NB.D(n), it = NB.TodayItems(D(), n).find(i => i.key === key); if (!it) return;
    if (it.kind === 'event') { const i = it.ev.doneDates.indexOf(today); if (i >= 0) it.ev.doneDates.splice(i, 1); else it.ev.doneDates.push(today); }
    else if (it.kind === 'hw') NB.Bump(it.game, it.task, n);
    else it.todo.doneAt = it.todo.doneAt ? '' : NB.Stamp(n);
    changed();
  }
  function addTodo(title, date) {
    title = (title || '').trim(); if (!title) return false;
    D().todos.push(NB.Todo({ id: NB.NewId(), title: title.slice(0, 200), date: date || NB.D(now()) })); changed(); return true;
  }

  // ---- 할 일 시트 ----
  function todoSheet(t) {
    const s = openSheet('<h2>할 일</h2><div class="field"><label>제목</label><input class="in" id="tt" maxlength="200" value="' + esc(t.title) + '"></div>' +
      '<div class="field"><label>날짜 (이날부터 오늘 목록에 나옵니다)</label><input class="in" id="td" type="date" value="' + esc(t.date) + '"></div><div class="err"></div>' +
      '<div class="foot"><button class="btn danger" id="del">지우기</button><button class="btn primary" id="ok">저장</button></div>');
    s.querySelector('#ok').onclick = () => { const v = val('#tt'); if (!v) return err('제목을 적어 주세요', '#tt'); t.title = v; t.date = val('#td') || t.date; closeSheet(); changed(); };
    s.querySelector('#del').onclick = () => { closeSheet(); remove('할 일을 지웠습니다', () => { D().todos = D().todos.filter(x => x !== t); }); };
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
      '<div class="field"><label>메모</label><textarea class="in" id="em" rows="3" maxlength="2000">' + esc(e.memo) + '</textarea></div><div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="cancel">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    s.querySelector('#ok').onclick = () => {
      const t = val('#et'), d = val('#ed'); if (!t) return err('제목을 적어 주세요', '#et'); if (!NB.TryDate(d)) return err('날짜를 골라 주세요', '#ed');
      const h = val('#eh');
      Object.assign(e, { title: t, date: d, time: /^\d{2}:\d{2}$/.test(h) ? h : '', repeat: val('#er') || 'none', remind: parseInt(val('#ea'), 10), memo: $('#sheet #em').value });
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
      const d = NB.addDays(start, i), k = NB.D(d), evs = NB.On(D(), d).length, tds = D().todos.filter(t => !t.doneAt && t.date === k).length;
      const cls = ['day', d.getMonth() !== m ? 'other' : '', d.getDay() === 0 ? 'sun' : d.getDay() === 6 ? 'sat' : '', NB.Holiday(d) ? 'holi' : '', k === today ? 'today' : '', k === sel ? 'sel' : ''].filter(Boolean).join(' ');
      s += '<button class="' + cls + '" data-day="' + k + '"><span class="n">' + d.getDate() + '</span><span class="dots">' + '<i></i>'.repeat(Math.min(3, evs)) + (tds ? '<i class="t"></i>' : '') + '</span></button>';
    }
    s += '</div></div>';
    const h = NB.Holiday(calSel), evs = NB.On(D(), calSel), tds = D().todos.filter(t => t.date === sel);
    s += '<div class="sec">' + md(calSel) + (h ? ' <span class="holi">' + esc(h) + '</span>' : '') + '</div><div class="card">';
    if (!evs.length && !tds.length) s += '<div class="empty">일정이 없습니다</div>';
    for (const e of evs) s += '<div class="row' + (e.doneDates.includes(sel) ? ' done' : '') + '" data-ev="' + esc(e.id) + '"><div class="txt"><div class="t">' + esc(e.title) + '</div><div class="s">' + NB.Clock12(e.time) + (e.repeat !== 'none' ? ' · ' + REPEATS.find(r => r[0] === e.repeat)[1] : '') + (e.memo ? ' · ' + esc(e.memo.split('\n')[0]) : '') + '</div></div></div>';
    for (const t of tds) s += '<div class="row' + (t.doneAt ? ' done' : '') + '" data-todo="' + esc(t.id) + '"><span class="check' + (t.doneAt ? ' on' : '') + '"></span><div class="txt"><div class="t">' + esc(t.title) + '</div><div class="s">할 일</div></div></div>';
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
    let s = '<div class="month"><button class="icon" id="prevL" aria-label="지난달">‹</button><b>' + ledMonth.getFullYear() + '년 ' + (ledMonth.getMonth() + 1) + '월</b><button class="icon" id="nextL" aria-label="다음 달">›</button></div>';
    s += '<div class="card sum"><div class="s" style="color:var(--sub);font-size:14px">쓴 돈</div><div class="big">' + NB.Won(out) + '</div>';
    if (b.budget > 0) {
      const p = Math.min(100, out / b.budget * 100), rest = b.budget - out;
      s += '<div class="meter"><i class="' + (rest < 0 ? 'over' : '') + '" style="width:' + p.toFixed(1) + '%"></i></div><div class="line"><span>예산 ' + NB.Won(b.budget) + '</span><span>' + (rest >= 0 ? NB.Won(rest) + ' 남음' : NB.Won(-rest) + ' 넘음') + '</span></div>';
    }
    s += '<div class="line"><span>들어온 돈</span><span class="money in">' + NB.Won(inc) + '</span></div>';
    const prev = NB.PrevSpent(b, ledMonth, n);
    if (prev >= 0) { const diff = out - prev; s += '<div class="line"><span>' + (cur ? '지난달 같은 날보다' : '지난달보다') + '</span><span>' + (diff === 0 ? '같음' : NB.Won(Math.abs(diff)) + (diff > 0 ? ' 더 씀' : ' 덜 씀')) + '</span></div>'; }
    if (cur) { const fl = NB.FixedLeft(b, n); if (fl > 0) s += '<div class="line"><span>이번 달 남은 고정 지출</span><span>' + NB.Won(fl) + '</span></div>'; }
    s += '</div>';
    const cats = NB.ByCat(txs, false);
    if (cats.length) {
      const top = cats[0].amount;
      s += '<div class="sec">분류별 지출</div><div class="card" style="padding:6px 0">' + cats.map(c => { const cb = b.catBudget[c.name] || 0; return '<div class="catrow"><span class="nm">' + esc(c.name || '기타') + '</span><span class="meter"><i class="' + (cb && c.amount > cb ? 'over' : '') + '" style="width:' + (c.amount / top * 100).toFixed(1) + '%"></i></span><span class="v">' + NB.Won(c.amount) + '</span></div>'; }).join('') + '</div>';
    }
    s += '<div class="sec">기록 ' + txs.length + '건</div>';
    if (!txs.length) s += '<div class="card"><div class="empty">이 달 기록이 없습니다</div></div>';
    const days = [...new Set(txs.map(t => t.date))].sort().reverse();
    for (const d of days) {
      const dd = NB.TryDate(d), list = txs.filter(t => t.date === d);
      s += '<div class="sec" style="margin-top:14px">' + (dd ? (dd.getMonth() + 1) + '월 ' + dd.getDate() + '일 ' + NB.Kday(dd) : esc(d)) + '<span class="more" style="color:var(--sub)">' + NB.Won(NB.Total(list, false)) + '</span></div><div class="card">';
      s += list.map(t => '<div class="row" data-tx="' + esc(t.id) + '"><div class="txt"><div class="t">' + esc(t.memo || t.cat || (t.income ? '수입' : '지출')) + '</div><div class="s">' + esc(t.cat) + (t.fixedId ? ' · 고정' : '') + '</div></div><span class="r money' + (t.income ? ' in' : '') + '">' + (t.income ? '+' : '') + NB.Won(t.amount) + '</span></div>').join('') + '</div>';
    }
    return s + '<button class="fab" id="addTx">+ 기록</button>';
  }
  function txSheet(t) {
    const b = D().book, isNew = !t; t = t || NB.Tx({ date: NB.D(NB.Ym(ledMonth) === NB.Ym(now()) ? now() : ledMonth) });
    let income = t.income, cat = t.cat;
    const chips = () => (income ? b.inCats : b.outCats).map(c => '<button data-cat="' + esc(c) + '" class="' + (c === cat ? 'on' : '') + '">' + esc(c) + '</button>').join('');
    const s = openSheet('<h2>' + (isNew ? '새 기록' : '기록') + '</h2><div class="field"><div class="seg" id="io"><button data-i="0" class="' + (income ? '' : 'on') + '">지출</button><button data-i="1" class="' + (income ? 'on' : '') + '">수입</button></div></div>' +
      '<div class="field"><label>금액</label><input class="in amount" id="xa" inputmode="numeric" placeholder="9000 또는 1만 5천" value="' + (t.amount ? t.amount.toLocaleString('en-US') : '') + '"></div>' +
      '<div class="field"><label>분류</label><div class="chips" id="xc">' + chips() + '</div></div>' +
      '<div class="two"><div class="field"><label>날짜</label><input class="in" id="xd" type="date" value="' + esc(t.date) + '"></div><div class="field"><label>내용</label><input class="in" id="xm" maxlength="100" value="' + esc(t.memo) + '"></div></div><div class="err"></div>' +
      '<div class="foot">' + (isNew ? '<button class="btn outline" id="cancel">취소</button>' : '<button class="btn danger" id="del">지우기</button>') + '<button class="btn primary" id="ok">저장</button></div>');
    const bindChips = () => s.querySelectorAll('#xc button').forEach(x => x.onclick = () => { cat = x.dataset.cat; s.querySelectorAll('#xc button').forEach(y => y.classList.toggle('on', y === x)); });
    bindChips();
    s.querySelectorAll('#io button').forEach(x => x.onclick = () => {
      income = x.dataset.i === '1'; s.querySelectorAll('#io button').forEach(y => y.classList.toggle('on', y === x));
      if (!(income ? b.inCats : b.outCats).includes(cat)) cat = ''; s.querySelector('#xc').innerHTML = chips(); bindChips();
    });
    s.querySelector('#ok').onclick = () => {
      const a = NB.ParseMoney(val('#xa')), d = val('#xd');
      if (a == null) return err('금액을 9000 이나 1만 5천처럼 적어 주세요', '#xa');
      if (!NB.TryDate(d)) return err('날짜를 골라 주세요', '#xd');
      Object.assign(t, { income, amount: a, cat: cat || '기타', date: d, memo: val('#xm') });
      if (isNew) { t.id = NB.NewId(); b.txs.push(t); }
      closeSheet(); changed(); toast((income ? '수입 ' : '지출 ') + NB.Won(a) + ' 기록했습니다');
    };
    const c = s.querySelector('#cancel'); if (c) c.onclick = closeSheet;
    const del = s.querySelector('#del'); if (del) del.onclick = () => { closeSheet(); remove('기록을 지웠습니다', () => { b.txs = b.txs.filter(x => x !== t); }); };
    if (isNew) setTimeout(() => s.querySelector('#xa').focus(), 250);
  }

  // ---- 메모 ----
  function pMemo() {
    if (Store.memoLocked()) return lockPage('메모');
    const all = D().memos.filter(m => m.text.trim() !== ''), list = NB.FindMemos(all, memoQ);
    let s = '<div class="add"><input class="in" id="memoQ" type="search" placeholder="메모 찾기" value="' + esc(memoQ) + '"></div><div class="card">';
    if (!list.length) s += '<div class="empty">' + (memoQ ? '찾는 메모가 없습니다' : '메모가 없습니다') + '</div>';
    s += list.map(m => '<div class="row" data-memo="' + esc(m.id) + '"><div class="txt"><div class="t">' + (m.pinned ? '<span class="pin">고정</span>' : '') + esc(NB.MemoTitle(m)) + '</div><div class="s">' + esc((m.updated || '').slice(5, 16)) + '  ' + esc(NB.Snippet(m, memoQ)) + '</div></div></div>').join('');
    return s + '</div><button class="fab" id="addMemo">+ 메모</button>';
  }
  function memoSheet(m) {
    const isNew = !m; m = m || NB.Memo({ id: NB.NewId() });
    const s = openSheet('<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px"><button class="btn ghost" id="done" style="padding-left:0">완료</button><span style="flex:1"></span><button class="btn outline" id="pin">' + (m.pinned ? '고정 풀기' : '고정') + '</button>' + (isNew ? '' : '<button class="btn danger" id="del">지우기</button>') + '</div><textarea class="memo-edit" id="mt" placeholder="메모를 적어 주세요">' + esc(m.text) + '</textarea>', true);
    const ta = s.querySelector('#mt'); let timer = 0, added = !isNew;
    const flush = () => {
      clearTimeout(timer); if (ta.value === m.text) return;
      m.text = ta.value; m.updated = NB.Stamp(now());
      if (!added && m.text.trim() !== '') { D().memos.push(m); added = true; }
      Store.changed();
    };
    ta.oninput = () => { clearTimeout(timer); timer = setTimeout(flush, 700); };
    closeSheet.guard = () => { flush(); closeSheet.guard = null; };
    s.querySelector('#done').onclick = () => {
      flush(); closeSheet.guard = null;
      if (added && m.text.trim() === '') { D().memos = D().memos.filter(x => x !== m); Store.changed(); }      // 비운 메모는 지운다
      closeSheet();
    };
    s.querySelector('#pin').onclick = () => { flush(); m.pinned = !m.pinned; if (!added) { D().memos.push(m); added = true; } m.updated = m.updated || NB.Stamp(now()); Store.changed(); s.querySelector('#pin').textContent = m.pinned ? '고정 풀기' : '고정'; };
    const del = s.querySelector('#del'); if (del) del.onclick = () => { closeSheet.guard = null; closeSheet(); remove('메모를 지웠습니다', () => { D().memos = D().memos.filter(x => x !== m); }); };
    if (isNew) setTimeout(() => ta.focus(), 250);
  }

  // ---- 누르기 (한곳에서 받는다) ----
  main.addEventListener('click', ev => {
    const el = ev.target.closest('button, .row, [data-day]'); if (!el) return;
    const ds = el.dataset;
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
    if (ds.memo) { const m = D().memos.find(x => x.id === ds.memo); if (m) memoSheet(m); return; }
    switch (el.id) {
      case 'addTodo': { const i = $('#newTodo'); if (addTodo(i.value)) { toast('할 일을 넣었습니다'); setTimeout(() => $('#newTodo') && $('#newTodo').focus(), 0); } return; }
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
  main.addEventListener('keydown', ev => { if (ev.target.id === 'newTodo' && ev.key === 'Enter') { if (addTodo(ev.target.value)) { toast('할 일을 넣었습니다'); setTimeout(() => $('#newTodo') && $('#newTodo').focus(), 0); } } });
  main.addEventListener('input', ev => {
    if (ev.target.id === 'memoQ') { memoQ = ev.target.value; const pos = ev.target.selectionStart; render(); const q = $('#memoQ'); q.focus(); q.setSelectionRange(pos, pos); }
  });
  // 잠긴 화면은 그릴 때마다 단추를 다시 잇는다
  new MutationObserver(() => { if ($('#unlock') && !$('#unlock').bound) { $('#unlock').bound = true; bindLock(); } }).observe(main, { childList: true });

  // ---- 알림, 자동 잠금, 주기적 동기화 ----
  async function ring(title, sub) {
    toast('🔔 ' + title + ' · ' + sub);
    try {
      if ('Notification' in window && Notification.permission === 'granted') {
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
    if (mm !== lastMinute) { lastMinute = mm; if ($('#sheetLayer').hidden && !(document.activeElement && /INPUT|TEXTAREA/.test(document.activeElement.tagName))) render(); }
  }
  ['pointerdown', 'keydown'].forEach(e => addEventListener(e, () => { lastTouch = Date.now(); }, { passive: true }));
  // 알림 밖을 누르면 알림(되돌리기)을 바로 닫는다
  addEventListener('pointerdown', ev => { const t = $('#toast'); if (!t.hidden && !t.contains(ev.target)) { t.hidden = true; clearTimeout(toast.timer); undo = null; } }, { passive: true });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { hiddenAt = Date.now(); Store.saveNow(); Store.sync(); return; }
    if (hiddenAt && Date.now() - hiddenAt > 60000 && D().vault && !Store.locked()) Store.lock().then(render);
    Store.sync(); tick();
  });
  addEventListener('online', () => Store.sync());
  addEventListener('pagehide', () => { Store.saveNow(); });

  // ---- 시작 ----
  Store.load();
  render();
  if (Store.loggedIn()) Store.sync();
  setInterval(tick, 15000);
  setInterval(() => { if (!document.hidden) Store.sync(); }, 10000);      // 켜 둔 동안 10초마다 다른 기기에서 바꾼 것 받기
  setTimeout(tick, 1000);
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => { });
})();
