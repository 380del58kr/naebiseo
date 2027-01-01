// 내비서 웹앱 - 플래너: 습관, 물·잠·영양제, 저금통, 사람 챙기기, 올해 목표·인생 바퀴
// 기록은 내비서 본 기록과 따로 'naebiseo_planner' 표에 둔다 (PC 내비서가 모르는 칸이라 지우지 않게)
'use strict';
const Planner = (() => {
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const iso = d => NB.D(d);
  const parse = s => { const [a, b, c] = String(s).split('-').map(Number); return new Date(a, b - 1, c); };
  const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
  const monday = d => addDays(d, -((d.getDay() + 6) % 7));
  const WD = ['월', '화', '수', '목', '금', '토', '일'];
  const AREAS = ['건강', '돈', '일', '배움', '사람', '취미', '생활', '마음'];
  const won = n => Number(n).toLocaleString('ko-KR') + '원';
  const uid = () => NB.NewId();
  const today = () => iso(new Date());

  // ---- 기록 ----
  function defaults() {
    return {
      v: 1, name: '',
      habits: ['아침 산책', '물 8잔', '책 10쪽', '스트레칭'],
      supps: ['비타민 D', '오메가3', '유산균'],
      money: { label: '모으는 돈', goal: 1000000, log: [] },
      people: [],
      goals: ['여행 가기', '운동 꾸준히 하기', '책 12권 읽기', '저축 목표 채우기', '새 취미 배우기', '건강검진 받기', '가족과 여행', '자격증 따기', '방 정리하기', '나에게 선물하기'].map(t => ({ t, done: false })),
      wheel: [0, 0, 0, 0, 0, 0, 0, 0],
      days: {}
    };
  }
  // 저장된 값이나 받은 값은 모양을 맞춰서만 받는다
  function clean(o) {
    const d = defaults();
    if (!o || typeof o !== 'object' || o.v !== 1) return null;
    const str = (x, f, n) => typeof x === 'string' ? x.slice(0, n || 60) : f;
    const num = (x, f, a, b) => Number.isFinite(x) ? Math.min(b, Math.max(a, x)) : f;
    const arr = x => Array.isArray(x) ? x.filter(v => v && typeof v === 'object') : [];
    const date = (x, f) => /^\d{4}-\d\d-\d\d$/.test(x) ? x : f;
    const id = x => typeof x === 'string' && /^[\w-]{1,40}$/.test(x) ? x : uid();
    const m = o.money || {};
    const out = {
      v: 1, name: str(o.name, '', 16),
      habits: d.habits.map((h, i) => str((o.habits || [])[i], h, 24)),
      supps: d.supps.map((h, i) => str((o.supps || [])[i], h, 20)),
      money: {
        label: str(m.label, d.money.label, 24), goal: num(m.goal, d.money.goal, 10000, 1e11),
        log: arr(m.log).map(x => ({ id: id(x.id), d: date(x.d, today()), a: num(x.a, 0, -1e10, 1e10) }))
      },
      people: arr(o.people).slice(0, 12).map(p => ({ id: id(p.id), name: str(p.name, '이름', 16), promise: str(p.promise, '', 30), heart: date(p.heart, '') })),
      goals: d.goals.map((g, i) => { const x = (o.goals || [])[i] || {}; return { t: str(x.t, g.t, 24), done: !!x.done }; }),
      wheel: d.wheel.map((_, i) => num((o.wheel || [])[i], 0, 0, 10) | 0),
      days: {}
    };
    Object.keys(o.days || {}).sort().forEach(k => {
      const v = o.days[k]; if (!date(k, '') || !v || typeof v !== 'object') return;
      out.days[k] = { h: [0, 1, 2, 3].map(i => !!(v.h || [])[i]), w: num(v.w, 0, 0, 20) | 0, s: v.s == null ? null : num(v.s, 0, 0, 12), p: [0, 1, 2].map(i => !!(v.p || [])[i]) };
    });
    return out;
  }

  // 세 갈래 합치기: b = 지난번 맞춘 것, m = 내 것, t = 받은 것. id 가 있는 목록은 줄마다 합친다
  function merge(b, m, t) {
    const J = NB.J, isO = x => x && typeof x === 'object' && !Array.isArray(x);
    if (J(m) === J(b)) return NB.clone(t);
    if (J(t) === J(b)) return NB.clone(m);
    if (isO(m) && isO(t)) {
      const bb = isO(b) ? b : {}, r = {};
      for (const k of new Set(Object.keys(m).concat(Object.keys(t)))) {
        const inM = k in m, inT = k in t, inB = k in bb;
        if (inM && inT) r[k] = merge(bb[k], m[k], t[k]);
        else if (inM) { if (!(inB && J(m[k]) === J(bb[k]))) r[k] = NB.clone(m[k]); }
        else if (!(inB && J(t[k]) === J(bb[k]))) r[k] = NB.clone(t[k]);
      }
      return r;
    }
    const ids = a => Array.isArray(a) && a.every(x => isO(x) && typeof x.id === 'string');
    if (ids(m) && ids(t)) {
      const B = new Map((ids(b) ? b : []).map(x => [x.id, x])), M = new Map(m.map(x => [x.id, x])), had = new Set(t.map(x => x.id)), r = [];
      for (const x of t) { if (M.has(x.id)) r.push(merge(B.get(x.id), M.get(x.id), x)); else if (!B.has(x.id)) r.push(NB.clone(x)); }
      for (const x of m) if (!had.has(x.id) && !(B.has(x.id) && J(x) === J(B.get(x.id)))) r.push(NB.clone(x));
      return r;
    }
    return NB.clone(m);       // 양쪽이 같은 곳을 다르게 고쳤으면 이 기기 것
  }

  let P = clean(Store.get('nb.planner', null)) || defaults();
  let meta = Store.get('nb.plMeta', { rev: 0, base: '' });
  let busy = false, again = false, timer = 0;
  const status = { error: '', noTable: false };
  let H = { render() { }, openSheet() { }, closeSheet() { }, toast() { } };

  const blank = () => ({ h: [false, false, false, false], w: 0, s: null, p: [false, false, false] });
  const peek = k => P.days[k] || blank();
  const day = () => P.days[today()] || (P.days[today()] = blank());

  function save() {
    Store.put('nb.planner', P);
    clearTimeout(timer); timer = setTimeout(sync, 1200);
  }
  function changed() { save(); H.render(); }

  // ---- 온라인 ----
  async function sync() {
    clearTimeout(timer); timer = 0;
    if (!Store.loggedIn()) return;
    if (busy) { again = true; return; }
    busy = true;
    try {
      const tk = await Store.token();
      const rows = await Store.api('/rest/v1/naebiseo_planner?select=body,rev', undefined, tk);
      const row = rows && rows[0];
      if (row && row.rev !== meta.rev) {
        let t = null; try { t = clean(JSON.parse(row.body)); } catch (e) { }
        if (t) {
          let b = null; try { b = meta.base ? clean(JSON.parse(meta.base)) : null; } catch (e) { }
          P = clean(merge(b || defaults(), P, t)) || t;
          Store.put('nb.planner', P); H.render(true);
        }
        meta = { rev: row.rev, base: row.body }; Store.put('nb.plMeta', meta);
      } else if (!row && meta.rev) { meta = { rev: 0, base: '' }; Store.put('nb.plMeta', meta); }
      const text = NB.J(P);
      if (!(meta.rev > 0 && text === meta.base)) {
        const n = await Store.api('/rest/v1/rpc/save_planner', { p_body: text, p_rev: meta.rev }, tk);
        if (n > 0) { meta = { rev: n, base: text }; Store.put('nb.plMeta', meta); } else again = true;
      }
      status.error = ''; status.noTable = false;
    } catch (e) {
      const msg = e.message || String(e);
      status.noTable = /naebiseo_planner|save_planner|PGRST20[25]|404/.test(msg);
      status.error = msg;
    }
    busy = false;
    if (again) { again = false; timer = setTimeout(sync, 500); }
  }
  // 본 기록을 맞출 때 같이 맞춘다. 로그아웃하면 이 폰의 플래너 기록도 지운다
  const sync0 = Store.sync, logout0 = Store.logout;
  Store.sync = async function () { await sync0.apply(Store, arguments); await sync(); };
  Store.logout = function () { logout0.apply(Store, arguments); P = defaults(); meta = { rev: 0, base: '' }; ['nb.planner', 'nb.plMeta'].forEach(k => localStorage.removeItem(k)); };

  // ---- 계산 ----
  function streak(i) { let d = parse(today()), n = 0; if (!peek(today()).h[i]) d = addDays(d, -1); while (peek(iso(d)).h[i]) { n++; d = addDays(d, -1); } return n; }
  const savedSum = () => P.money.log.reduce((a, x) => a + x.a, 0);
  function nextDate(text) {
    const t = parse(today()), y = t.getFullYear(); let m;
    if (/매일|날마다/.test(text)) return t;
    if ((m = text.match(/(\d{1,2})\s*월\s*(\d{1,2})\s*일/))) { let d = new Date(y, m[1] - 1, +m[2]); if (d < t) d = new Date(y + 1, m[1] - 1, +m[2]); return d; }
    if ((m = text.match(/([월화수목금토일])요일/))) return addDays(t, ('일월화수목금토'.indexOf(m[1]) - t.getDay() + 7) % 7);
    if ((m = text.match(/(?:매달|매월|달마다)\s*(\d{1,2})\s*일/))) { let d = new Date(y, t.getMonth(), +m[1]); if (d < t) d = new Date(y, t.getMonth() + 1, +m[1]); return d; }
    return null;
  }
  const lit = p => { if (!p.heart) return false; const n = (parse(today()) - parse(p.heart)) / 864e5; return n >= 0 && n < 7; };

  // ---- 모양 ----
  const skin = () => document.documentElement.dataset.skin === 'classic' ? 'classic' : 'cute';
  function setSkin(s) { document.documentElement.dataset.skin = s; Store.put('nb.skin', s); H.render(); }
  let sub = Store.get('nb.plSub', 'health');
  const SUBS = [['health', '건강'], ['money', '저금통'], ['people', '사람'], ['goals', '목표']];
  const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20S3 14.5 3 8.5C3 5.5 5 4 7.5 4c2 0 3.5 1.2 4.5 3 1-1.8 2.5-3 4.5-3C19 4 21 5.5 21 8.5 21 14.5 12 20 12 20z"/></svg>';
  const pen = (act, label) => '<button class="pl-pen" data-pl="' + act + '" aria-label="' + esc(label) + ' 고치기">고치기</button>';

  function stage(scene, greet) {
    if (skin() !== 'cute') return '';
    return '<div class="pl-stage" data-scene="' + scene + '">' + (greet ? '<div class="pl-greet">' + greet + '</div>' : '') + '</div>';
  }
  function greeting() {
    const h = new Date().getHours(), d = new Date();
    const hi = h < 5 ? '늦은 밤이에요' : h < 11 ? '좋은 아침이에요' : h < 17 ? '좋은 오후예요' : h < 21 ? '좋은 저녁이에요' : '잘 자요';
    return esc(hi) + (P.name ? ',<br>' + esc(P.name) + '님' : '') + '<small>' + (d.getMonth() + 1) + '월 ' + d.getDate() + '일 ' + '일월화수목금토'[d.getDay()] + '요일 <button class="pl-pen" data-pl="name">' + (P.name ? '이름 고치기' : '이름 적기') + '</button></small>';
  }
  function habitsHtml() {
    const d = peek(today()), n = d.h.filter(Boolean).length;
    return '<div class="pl-sec"><b>오늘 습관</b><span class="pl-sub">' + n + ' / 4</span></div><div class="pl-habits">' +
      P.habits.map((h, i) => {
        const on = d.h[i], s = streak(i);
        return '<div class="pl-habit hb' + i + (on ? ' on' : '') + '"><button class="pl-hit" data-pl="habit|' + i + '" aria-pressed="' + on + '"><span class="pl-chk"></span><span class="pl-ht"><b>' + esc(h) + '</b><span class="pl-sub">' + (s ? s + '일째 이어지는 중' : '오늘부터 시작') + '</span></span></button>' + pen('habitName|' + i, h) + '</div>';
      }).join('') + '</div>';
  }
  // 오늘 화면 맨 위: 귀여운 모양이면 하늘섬과 인사, 그리고 습관
  function todayTop() { return stage('today', greeting()) + habitsHtml(); }

  function pHealth() {
    const d = peek(today());
    let s = habitsHtml();
    s += '<div class="pl-grid">';
    s += '<div class="card pl-card"><div class="pl-h"><b>물</b><span class="pl-sub">목표 8잔</span></div><div class="pl-big">' + d.w + '잔</div><div class="pl-drops">' + Array.from({ length: 8 }, (_, i) => '<i class="' + (i < d.w ? 'on' : '') + '"></i>').join('') + '</div>' +
      '<div class="pl-row"><button class="btn primary" data-pl="water|1" style="flex:1">한 잔 마시기</button><button class="btn outline" data-pl="water|-1">빼기</button></div></div>';
    s += '<div class="card pl-card"><div class="pl-h"><b>잠</b><span class="pl-sub">눈금을 끌어요</span></div><svg id="plDial" class="pl-dial" viewBox="0 0 220 128" tabindex="0" role="slider" aria-label="잠 시간" aria-valuemin="0" aria-valuemax="12" aria-valuenow="' + (d.s || 0) + '">' + dialSvg(d.s) + '</svg></div>';
    s += '<div class="card pl-card"><div class="pl-h"><b>영양제</b><span class="pl-sub">이름을 눌러 고쳐요</span></div>' + P.supps.map((n, i) => '<div class="pl-supp"><button class="pl-chk' + (d.p[i] ? ' on' : '') + '" data-pl="supp|' + i + '" aria-label="' + esc(n) + ' 먹음" aria-pressed="' + d.p[i] + '"></button><input class="in" data-plname="' + i + '" value="' + esc(n) + '" maxlength="20" aria-label="영양제 ' + (i + 1) + ' 이름"></div>').join('') + '</div>';
    s += '<div class="card pl-card"><div class="pl-h"><b>이번 주</b><span class="pl-sub">진한 막대 물 · 옅은 막대 잠</span></div><svg class="pl-chart" viewBox="0 0 280 130">' + chartSvg() + '</svg></div>';
    return s + '</div>';
  }
  function dialSvg(s) {
    const v = s || 0, a = Math.PI * (1 - v / 12), x = 110 + 90 * Math.cos(a), y = 108 - 90 * Math.sin(a);
    let t = ''; for (let i = 0; i <= 12; i++) { const b = Math.PI * (1 - i / 12); t += '<line x1="' + (110 + 74 * Math.cos(b)) + '" y1="' + (108 - 74 * Math.sin(b)) + '" x2="' + (110 + (i % 3 ? 78 : 81) * Math.cos(b)) + '" y2="' + (108 - (i % 3 ? 78 : 81) * Math.sin(b)) + '" stroke="var(--sub)" stroke-width="2"/>'; }
    return '<path d="M20 108A90 90 0 01200 108" fill="none" stroke="var(--pl-soft)" stroke-width="16" stroke-linecap="round"/>' + (v ? '<path d="M20 108A90 90 0 01' + x + ' ' + y + '" fill="none" stroke="var(--accent)" stroke-width="16" stroke-linecap="round"/>' : '') + t +
      '<circle cx="' + x + '" cy="' + y + '" r="12" fill="var(--surface)" stroke="var(--accent)" stroke-width="5"/><text x="110" y="100" text-anchor="middle" font-size="32" font-weight="800" fill="var(--ink)">' + (s == null ? '–' : v) + '<tspan font-size="16">시간</tspan></text><text x="20" y="127" text-anchor="middle" font-size="11" fill="var(--sub)">0</text><text x="200" y="127" text-anchor="middle" font-size="11" fill="var(--sub)">12</text>';
  }
  function chartSvg() {
    const s = monday(parse(today())); let h = '';
    for (let i = 0; i < 7; i++) {
      const k = iso(addDays(s, i)), d = peek(k), x = i * 40 + 4, w = Math.min(d.w, 10) * 9.5, z = (d.s || 0) * 8;
      h += '<rect x="' + (x + 3) + '" y="' + (108 - w) + '" width="14" height="' + w + '" rx="4" fill="var(--accent)"/><rect x="' + (x + 19) + '" y="' + (108 - z) + '" width="14" height="' + z + '" rx="4" fill="var(--accent)" opacity=".38"/><rect x="' + (x + 2) + '" y="108" width="32" height="2" fill="var(--line)"/><text x="' + (x + 18) + '" y="125" text-anchor="middle" font-size="12" font-weight="700" fill="' + (k === today() ? 'var(--accent)' : 'var(--sub)') + '">' + WD[i] + '</text>';
      if (d.w) h += '<text x="' + (x + 10) + '" y="' + (104 - w) + '" text-anchor="middle" font-size="10" fill="var(--ink)">' + d.w + '</text>';
      if (d.s) h += '<text x="' + (x + 26) + '" y="' + (104 - z) + '" text-anchor="middle" font-size="10" fill="var(--ink)">' + d.s + '</text>';
    }
    return h;
  }
  function pMoney() {
    const s = savedSum(), g = P.money.goal, p = Math.max(0, Math.floor(s / g * 100)), last = P.money.log[P.money.log.length - 1];
    return '<div class="pl-grid"><div class="card pl-card"><div class="pl-h"><b>' + esc(P.money.label) + '</b>' + pen('moneyGoal', '모으는 돈') + '</div><div class="pl-big">' + won(s) + '</div><div class="pl-bar"><i style="width:' + Math.min(100, p) + '%"></i></div>' +
      '<div class="pl-row" style="justify-content:space-between"><b class="pl-pct">' + p + '%</b><span class="pl-sub">' + (s >= g ? '목표를 채웠어요' : '목표 ' + won(g) + ' · ' + won(g - s) + ' 남음') + '</span></div></div>' +
      '<div class="card pl-card"><div class="pl-h"><b>저금통에 넣기</b><span class="pl-sub">가계부와는 따로 셉니다</span></div><div class="pl-money">' + [[10000, '만 원'], [50000, '5만 원'], [100000, '10만 원']].map(([a, n]) => '<button class="btn primary" data-pl="put|' + a + '">' + n + '</button>').join('') + '</div>' +
      '<div class="pl-row"><input class="in" id="plPut" inputmode="numeric" placeholder="직접 금액" aria-label="넣을 금액" maxlength="14"><button class="btn outline" data-pl="putIn">넣기</button></div>' +
      '<button class="btn outline" data-pl="undoPut" style="width:100%;margin-top:8px"' + (last ? '' : ' disabled') + '>' + (last ? '방금 넣은 ' + won(last.a) + ' 빼기' : '넣은 돈이 없어요') + '</button></div></div>';
  }
  function pPeople() {
    const t = parse(today());
    return '<div class="pl-grid">' + P.people.map(p => {
      const n = nextDate(p.promise), left = n ? Math.round((n - t) / 864e5) : null, on = lit(p);
      return '<div class="card pl-card pl-person"><div class="pl-h"><b>' + esc(p.name) + '</b><button class="pl-pen" data-pl="person|' + p.id + '">고치기</button></div><div class="pl-sub">' + esc(p.promise || '약속을 적어 주세요') + '</div>' +
        '<div class="pl-row"><div style="flex:1"><div class="pl-big">' + (left == null ? '–' : left ? 'D-' + left : '오늘') + '</div><div class="pl-sub">' + (n ? (n.getMonth() + 1) + '월 ' + n.getDate() + '일' : '"3월 8일"이나 "일요일마다"처럼 적으면 세어 드려요') + '</div></div>' +
        '<button class="pl-heart' + (on ? ' on' : '') + '" data-pl="love|' + p.id + '" aria-label="' + esc(p.name) + ' 챙겼어요" aria-pressed="' + on + '">' + HEART + '</button></div></div>';
    }).join('') + (P.people.length < 12 ? '<button class="pl-add" data-pl="person|">+ 챙길 사람 더하기</button>' : '') + '</div>';
  }
  function pGoals() {
    const n = P.goals.filter(g => g.done).length, y = new Date().getFullYear();
    return '<div class="pl-grid"><div class="card pl-card"><div class="pl-h"><b>' + y + ' 꼭 할 일 10</b><span class="pl-sub">' + n + ' / 10</span></div><div class="pl-goals">' +
      P.goals.map((g, i) => '<div class="pl-goal' + (g.done ? ' on' : '') + '"><button class="pl-hit" data-pl="goal|' + i + '" aria-pressed="' + g.done + '"><span class="pl-chk"></span><b>' + esc(g.t) + '</b></button>' + pen('goalName|' + i, g.t) + '</div>').join('') + '</div></div>' +
      '<div class="card pl-card"><div class="pl-h"><b>인생 바퀴</b><span class="pl-sub">끌거나 눌러서 0~10점</span></div><svg id="plWheel" class="pl-wheel" viewBox="-170 -150 340 300">' + wheelSvg() + '</svg><div class="pl-empty">' + wheelText() + '</div></div></div>';
  }
  function wheelSvg() {
    const R = 112, pt = (r, a) => (r * Math.sin(a)) + ' ' + (-r * Math.cos(a)); let h = '';
    P.wheel.forEach((v, i) => {
      const a = i * Math.PI / 4 + .02, b = (i + 1) * Math.PI / 4 - .02, m = (a + b) / 2, r = R * v / 10;
      h += '<path d="M0 0L' + pt(R, a) + 'A' + R + ' ' + R + ' 0 0 1 ' + pt(R, b) + 'Z" fill="var(--pl-soft)"/>';
      if (v) h += '<path d="M0 0L' + pt(r, a) + 'A' + r + ' ' + r + ' 0 0 1 ' + pt(r, b) + 'Z" fill="var(--accent)" opacity="' + (.55 + i % 2 * .25) + '"/>';
      h += '<text x="' + (138 * Math.sin(m)) + '" y="' + (-134 * Math.cos(m) + 5) + '" text-anchor="middle" fill="var(--ink)" font-weight="700" font-size="13">' + AREAS[i] + ' ' + v + '</text>';
    });
    for (const k of [2, 4, 6, 8, 10]) h += '<circle r="' + (R * k / 10) + '" fill="none" stroke="var(--line)"/>';
    return h;
  }
  function wheelText() {
    const min = Math.min(...P.wheel);
    return Math.max(...P.wheel) === 0 ? '조각을 눌러 지금 점수를 매겨 보세요' : min === 10 ? '여덟 곳이 모두 꽉 찼어요' : "지금 가장 비어 있는 곳은 '" + AREAS[P.wheel.indexOf(min)] + "' (" + min + '점)';
  }

  // 플래너 화면
  function page() {
    const scene = { health: 'health', money: 'money', people: 'people', goals: 'goals' }[sub] || 'health';
    let s = stage(scene, '');
    s += '<div class="seg pl-seg" role="tablist">' + SUBS.map(([k, n]) => '<button data-pl="sub|' + k + '" class="' + (k === sub ? 'on' : '') + '" role="tab" aria-selected="' + (k === sub) + '">' + n + '</button>').join('') + '</div>';
    if (status.noTable && Store.loggedIn()) s += '<p class="note pl-note">플래너 기록은 지금 이 폰에만 저장됩니다. 다른 기기와 맞추려면 Supabase 에서 planner.sql 을 한 번 실행해 주세요.</p>';
    s += ({ health: pHealth, money: pMoney, people: pPeople, goals: pGoals }[sub] || pHealth)();
    return '<div class="pl-page">' + s + '</div>';
  }

  // ---- 고치는 창 ----
  function askText(title, value, max, done) {
    const s = H.openSheet('<h2>' + esc(title) + '</h2><div class="field"><input class="in" id="plT" maxlength="' + max + '" value="' + esc(value) + '"></div><div class="err"></div><div class="foot"><button class="btn outline" id="plNo">닫기</button><button class="btn primary" id="plOk">저장</button></div>');
    const f = s.querySelector('#plT'), ok = () => { const v = f.value.trim(); if (!v && max !== 16) { f.focus(); return; } done(v); H.closeSheet(); save(); };
    s.querySelector('#plNo').onclick = H.closeSheet; s.querySelector('#plOk').onclick = ok;
    f.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) ok(); }; setTimeout(() => f.focus(), 50);
  }
  function goalSheet() {
    const s = H.openSheet('<h2>모으는 돈</h2><div class="field"><label for="plL">어디에 쓸 돈</label><input class="in" id="plL" maxlength="24" value="' + esc(P.money.label) + '"></div><div class="field"><label for="plG">목표 금액 (원)</label><input class="in" id="plG" inputmode="numeric" value="' + P.money.goal + '"></div><div class="err"></div><div class="foot"><button class="btn outline" id="plNo">닫기</button><button class="btn primary" id="plOk">저장</button></div>');
    s.querySelector('#plNo').onclick = H.closeSheet;
    s.querySelector('#plOk').onclick = () => {
      const g = parseInt(s.querySelector('#plG').value.replace(/[^\d]/g, ''), 10);
      if (!(g >= 10000)) { s.querySelector('.err').textContent = '목표는 만 원 이상으로 적어 주세요'; return; }
      P.money.goal = g; P.money.label = s.querySelector('#plL').value.trim() || P.money.label; H.closeSheet(); save();
    };
  }
  function personSheet(p) {
    const s = H.openSheet('<h2>' + (p ? '고치기' : '챙길 사람 더하기') + '</h2><div class="field"><label for="plN">이름</label><input class="in" id="plN" maxlength="16" value="' + esc(p ? p.name : '') + '"></div><div class="field"><label for="plR">생일이나 약속</label><input class="in" id="plR" maxlength="30" value="' + esc(p ? p.promise : '') + '" placeholder="3월 8일 생신 / 일요일마다 전화 / 매달 15일"></div><div class="err"></div><div class="foot">' + (p ? '<button class="btn danger" id="plDel">지우기</button><span style="flex:1"></span>' : '') + '<button class="btn outline" id="plNo">닫기</button><button class="btn primary" id="plOk">저장</button></div>');
    s.querySelector('#plNo').onclick = H.closeSheet;
    if (p) s.querySelector('#plDel').onclick = () => { P.people = P.people.filter(x => x.id !== p.id); H.closeSheet(); save(); H.toast(p.name + ' 님을 지웠습니다'); };
    s.querySelector('#plOk').onclick = () => {
      const name = s.querySelector('#plN').value.trim(), promise = s.querySelector('#plR').value.trim();
      if (!name) { s.querySelector('.err').textContent = '이름을 적어 주세요'; s.querySelector('#plN').focus(); return; }
      if (p) { p.name = name; p.promise = promise; } else P.people.push({ id: uid(), name, promise, heart: '' });
      H.closeSheet(); save();
    };
    setTimeout(() => s.querySelector('#plN').focus(), 50);
  }
  function put(a) {
    if (!(a > 0)) { H.toast('금액을 숫자로 적어 주세요'); return; }
    P.money.log.push({ id: uid(), d: today(), a }); changed(); if (window.Cute3D) Cute3D.drop(a / 10000);
    if (savedSum() >= P.money.goal && savedSum() - a < P.money.goal) H.toast('목표를 채웠어요!');
  }

  // ---- 누르기 ----
  function act(el) {
    const [k, v] = el.dataset.pl.split('|');
    const d = day();
    switch (k) {
      case 'sub': sub = v; Store.put('nb.plSub', v); return H.render();
      case 'habit': d.h[+v] = !d.h[+v]; changed(); if (d.h.every(Boolean)) H.toast('오늘 습관을 모두 지켰어요'); return;
      case 'habitName': return askText('습관 이름', P.habits[+v], 24, t => { P.habits[+v] = t; });
      case 'name': return askText('부를 이름 (비워 두면 이름 없이)', P.name, 16, t => { P.name = t; });
      case 'water': { const w = Math.max(0, Math.min(20, d.w + +v)); if (w === d.w) return; d.w = w; changed(); if (w === 8 && +v > 0) H.toast('오늘 물 8잔을 다 채웠어요'); return; }
      case 'supp': d.p[+v] = !d.p[+v]; return changed();
      case 'goal': { const g = P.goals[+v]; g.done = !g.done; changed(); if (P.goals.every(x => x.done)) H.toast('열 개를 다 해냈어요!'); return; }
      case 'goalName': return askText('꼭 할 일', P.goals[+v].t, 24, t => { P.goals[+v].t = t; });
      case 'moneyGoal': return goalSheet();
      case 'put': return put(+v);
      case 'putIn': { const i = document.getElementById('plPut'); return put(parseInt((i && i.value || '').replace(/[^\d]/g, ''), 10)); }
      case 'undoPut': { const x = P.money.log.pop(); if (x) { changed(); H.toast(won(x.a) + '을 뺐습니다'); } return; }
      case 'person': return personSheet(v ? P.people.find(x => x.id === v) : null);
      case 'love': { const p = P.people.find(x => x.id === v); if (!p) return; const on = !lit(p); p.heart = on ? today() : ''; changed(); if (on && window.Cute3D) Cute3D.puff(P.people.indexOf(p)); return; }
    }
  }

  // 그린 뒤 끌기 조작(잠 눈금, 인생 바퀴)을 잇는다
  function bind(root) {
    const dial = root.querySelector('#plDial');
    if (dial) {
      let on = false;
      const setS = v => { day().s = Math.max(0, Math.min(12, v)); dial.innerHTML = dialSvg(day().s); dial.setAttribute('aria-valuenow', day().s); const c = root.querySelector('.pl-chart'); if (c) c.innerHTML = chartSvg(); Store.put('nb.planner', P); };
      const at = e => { const p = dial.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(dial.getScreenCTM().inverse()); let a = Math.atan2(108 - q.y, q.x - 110); if (a < 0) a = q.x < 110 ? Math.PI : 0; setS(Math.round((1 - a / Math.PI) * 24) / 2); };
      dial.addEventListener('pointerdown', e => { on = true; try { dial.setPointerCapture(e.pointerId); } catch (x) { } at(e); e.preventDefault(); });
      dial.addEventListener('pointermove', e => { if (on) at(e); });
      ['pointerup', 'pointercancel'].forEach(n => dial.addEventListener(n, () => { if (on) { on = false; save(); } }));
      dial.addEventListener('keydown', e => { const k = { ArrowLeft: -.5, ArrowDown: -.5, ArrowRight: .5, ArrowUp: .5 }[e.key]; if (k) { e.preventDefault(); setS((peek(today()).s || 0) + k); save(); } });
    }
    const wh = root.querySelector('#plWheel');
    if (wh) {
      let w = null;
      const at = e => {
        const p = wh.createSVGPoint(); p.x = e.clientX; p.y = e.clientY; const q = p.matrixTransform(wh.getScreenCTM().inverse());
        if (w === -1) { let a = Math.atan2(q.x, -q.y); if (a < 0) a += Math.PI * 2; w = Math.floor(a / (Math.PI / 4)) % 8; }
        const v = Math.max(0, Math.min(10, Math.round(Math.hypot(q.x, q.y) / 11.2)));
        if (P.wheel[w] !== v) { P.wheel[w] = v; wh.innerHTML = wheelSvg(); const t = root.querySelector('.pl-empty'); if (t) t.textContent = wheelText(); Store.put('nb.planner', P); }
      };
      wh.addEventListener('pointerdown', e => { w = -1; try { wh.setPointerCapture(e.pointerId); } catch (x) { } at(e); e.preventDefault(); });
      wh.addEventListener('pointermove', e => { if (w !== null) at(e); });
      ['pointerup', 'pointercancel'].forEach(n => wh.addEventListener(n, () => { if (w !== null) { w = null; save(); } }));
    }
    const pi = root.querySelector('#plPut'); if (pi) pi.onkeydown = e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); put(parseInt(pi.value.replace(/[^\d]/g, ''), 10)); } };
  }

  function init(helpers, main) {
    H = Object.assign(H, helpers);
    main.addEventListener('click', ev => { const el = ev.target.closest('[data-pl]'); if (!el || !main.contains(el)) return; ev.stopPropagation(); act(el); }, true);
    main.addEventListener('input', ev => { const i = ev.target.dataset && ev.target.dataset.plname; if (i != null) { P.supps[+i] = ev.target.value.slice(0, 20); save(); } });
    // 날짜가 바뀌면 다시 그린다
    let d0 = today(); setInterval(() => { if (today() !== d0) { d0 = today(); H.render(); } }, 20000);
  }

  return {
    init, page, todayTop, bind, sync, status, skin, setSkin, merge, clean,
    state: () => P, peek, today, savedSum, lit
  };
})();
