// 내비서 웹앱 - 화면과 무관한 부분 (PC 내비서의 Core.cs, Vault.cs, Ledger.cs, Memo.cs 와 같은 규칙)
'use strict';
const NB = (() => {
  // ---- 날짜 ----
  const pad = n => String(n).padStart(2, '0');
  const D = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
  const Stamp = d => D(d) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds());
  const Ym = d => d.getFullYear() + '-' + pad(d.getMonth() + 1);
  const NewId = () => Array.from(crypto.getRandomValues(new Uint8Array(6)), b => b.toString(16).padStart(2, '0')).join('');
  const dayOf = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => { const r = new Date(d); r.setDate(r.getDate() + n); return r; };
  const daysIn = (y, m0) => new Date(y, m0 + 1, 0).getDate();
  function TryDate(s) {
    const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}):(\d{2}):(\d{2}))?$/.exec(s || '');
    if (!m) return null;
    const d = new Date(+m[1], +m[2] - 1, +m[3], +(m[4] || 0), +(m[5] || 0), +(m[6] || 0));
    return d.getMonth() === +m[2] - 1 && d.getDate() === +m[3] ? d : null;
  }
  // "HH:mm" -> 분
  function Mins(hhmm) { const m = /^(\d{2}):(\d{2})$/.exec(hhmm || ''); return m ? +m[1] * 60 + +m[2] : 0; }
  const at = (day, hhmm) => { const r = dayOf(day); r.setMinutes(Mins(hhmm)); return r; };
  function Clock12(hhmm) {
    if (!hhmm) return '종일';
    const t = Mins(hhmm), h = Math.floor(t / 60), m = t % 60, h12 = h % 12 || 12;
    return (h < 12 ? '오전 ' : '오후 ') + h12 + ':' + pad(m);
  }
  function Left(ms) {
    const min = ms / 60000;
    if (min >= 1440) return Math.floor(min / 1440) + '일 ' + Math.floor(min % 1440 / 60) + '시간';
    if (min >= 60) return Math.floor(min / 60) + '시간 ' + Math.floor(min % 60) + '분';
    return Math.max(1, Math.ceil(min)) + '분';
  }
  const Kday = d => '일월화수목금토'[d.getDay()];

  // ---- 자료 모양 (PC 의 클래스와 같은 이름, 같은 순서) ----
  const str = v => (v == null ? '' : String(v));
  const num = (v, d) => (typeof v === 'number' && isFinite(v) ? v : d);
  const bool = (v, d) => (typeof v === 'boolean' ? v : d);
  const strs = v => (Array.isArray(v) ? v.map(str) : []);
  const list = (v, f) => (Array.isArray(v) ? v.filter(x => x && typeof x === 'object').map(f) : []);
  const OUT_CATS = ['식비', '카페·간식', '교통', '생활용품', '쇼핑', '주거·통신', '의료', '게임·취미', '경조사', '기타'];
  const IN_CATS = ['월급', '부수입', '용돈', '환급', '기타'];
  const Todo = (o = {}) => ({ id: str(o.id), title: str(o.title), date: str(o.date), doneAt: str(o.doneAt) });
  const Ev = (o = {}) => ({ id: str(o.id), title: str(o.title), date: str(o.date), time: str(o.time), memo: str(o.memo), repeat: str(o.repeat || 'none'), remind: num(o.remind, -1), doneDates: strs(o.doneDates), skipDates: strs(o.skipDates), dday: bool(o.dday, false), share: bool(o.share, false) });
  const HwTask = (o = {}) => ({ id: str(o.id), title: str(o.title), stamp: str(o.stamp), weekly: bool(o.weekly, false), showToday: bool(o.showToday, true), target: num(o.target, 1), count: num(o.count, 0) });
  const Game = (o = {}) => ({ id: str(o.id), name: str(o.name), dailyTime: str(o.dailyTime || '05:00'), weeklyTime: str(o.weeklyTime || '05:00'), weeklyDay: num(o.weeklyDay, 1), color: num(o.color, 0), tasks: list(o.tasks, HwTask) });
  const Settings = (o = {}) => ({ hwAlarm: str(o.hwAlarm), trayTold: bool(o.trayTold, false), x: num(o.x, -1), y: num(o.y, -1), w: num(o.w, 1140), h: num(o.h, 780) });
  const Tx = (o = {}) => ({ id: str(o.id), date: str(o.date), cat: str(o.cat), memo: str(o.memo), fixedId: str(o.fixedId), income: bool(o.income, false), amount: num(o.amount, 0) });
  const Fixed = (o = {}) => ({ id: str(o.id), title: str(o.title), cat: str(o.cat), income: bool(o.income, false), amount: num(o.amount, 0), day: num(o.day, 1), last: str(o.last) });
  function Book(o) {
    o = o || {}; const cb = {};
    if (o.catBudget && typeof o.catBudget === 'object') for (const k of Object.keys(o.catBudget)) cb[k] = num(o.catBudget[k], 0);
    return { txs: list(o.txs, Tx), fixeds: list(o.fixeds, Fixed), outCats: Array.isArray(o.outCats) ? strs(o.outCats) : OUT_CATS.slice(), inCats: Array.isArray(o.inCats) ? strs(o.inCats) : IN_CATS.slice(), budget: num(o.budget, 0), catBudget: cb, payday: num(o.payday, 0) };
  }
  const Memo = (o = {}) => ({ id: str(o.id), text: str(o.text), updated: str(o.updated), pinned: bool(o.pinned, false) });
  const Vault = o => (o && typeof o === 'object' ? { iter: num(o.iter, 200000), salt: str(o.salt), wrap: str(o.wrap), rsalt: str(o.rsalt), rwrap: str(o.rwrap), body: str(o.body), memo: bool(o.memo, false) } : null);
  function Data(o) {
    o = o || {};
    return { ver: num(o.ver, 1), todos: list(o.todos, Todo), events: list(o.events, Ev), games: list(o.games, Game), order: strs(o.order), fired: strs(o.fired), settings: Settings(o.settings || {}), book: Book(o.book), memos: list(o.memos, Memo), vault: Vault(o.vault) };
  }
  function Parse(text) {
    const o = JSON.parse(text);
    if (!o || !Array.isArray(o.todos) || !Array.isArray(o.events) || !Array.isArray(o.games)) throw new Error('내용이 비어 있음');
    return Data(o);
  }
  // dday·share 는 켰을 때만 적는다. 이 칸을 모르는 옛 버전과 서로 되풀이해 올리지 않게 (PC FileText 와 같다)
  const J = o => JSON.stringify(o === undefined ? null : o).replace(/,"(?:dday|share)":false|,"payday":0(?=[,}])/g, '');
  const clone = o => JSON.parse(JSON.stringify(o));

  // ---- 숙제 초기화 ----
  function PeriodStart(g, weekly, now) {
    if (!weekly) { const t = at(now, g.dailyTime); return now < t ? addDays(t, -1) : t; }
    const back = (now.getDay() - g.weeklyDay + 7) % 7;
    const w = at(addDays(dayOf(now), -back), g.weeklyTime);
    return now < w ? addDays(w, -7) : w;
  }
  const NextReset = (g, weekly, now) => addDays(PeriodStart(g, weekly, now), weekly ? 7 : 1);
  function Count(g, t, now) { const s = TryDate(t.stamp); return s && s >= PeriodStart(g, t.weekly, now) ? t.count : 0; }
  const HwDone = (g, t, now) => Count(g, t, now) >= Math.max(1, t.target);
  function Bump(g, t, now) { const c = Count(g, t, now), max = Math.max(1, t.target); t.count = c >= max ? max - 1 : c + 1; t.stamp = Stamp(now); }

  // ---- 반복 일정 ----
  function Occurs(e, d) {
    const s = TryDate(e.date); d = dayOf(d);
    if (!s || d < s) return false;
    if (e.skipDates.includes(D(d))) return false;
    switch (e.repeat) {
      case 'daily': return true;
      case 'weekday': return d.getDay() !== 0 && d.getDay() !== 6;
      case 'weekly': return d.getDay() === s.getDay();
      case 'monthly': return d.getDate() === Math.min(s.getDate(), daysIn(d.getFullYear(), d.getMonth()));
      case 'yearly': return d.getMonth() === s.getMonth() && d.getDate() === Math.min(s.getDate(), daysIn(d.getFullYear(), d.getMonth()));
      default: return D(d) === D(s);
    }
  }
  const ord = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
  const On = (data, d) => data.events.filter(e => Occurs(e, d)).sort((a, b) => ord(a.time || '', b.time || ''));

  // ---- D-day: 오늘부터 다음 날짜까지 며칠. 지났거나 표시하지 않은 것은 -1 ----
  function DdayLeft(e, now) {
    const s = TryDate(e.date), t = dayOf(now); if (!e.dday || !s) return -1;
    const from = s > t ? dayOf(s) : t;
    if (e.repeat === 'none' && s < t) return -1;
    for (let i = 0; i <= 1100; i++) { const d = addDays(from, i); if (Occurs(e, d)) return Math.round((d - t) / 86400000); }
    return -1;
  }
  const Ddays = (events, now) => events.map(e => ({ ev: e, n: DdayLeft(e, now) })).filter(x => x.n >= 0).sort((a, b) => a.n - b.n);
  const DdayText = n => (n === 0 ? 'D-DAY' : 'D-' + n);

  // ---- 오늘 목록 ----
  function TodayItems(data, now) {
    const today = D(now), all = [];
    for (const e of On(data, now)) all.push({ key: 'e:' + e.id, kind: 'event', title: e.title, time: e.time, ev: e, done: e.doneDates.includes(today) });
    for (const g of data.games) for (const t of g.tasks.filter(x => x.showToday)) {
      const c = Count(g, t, now);
      all.push({ key: 'h:' + t.id, kind: 'hw', title: t.title, game: g, task: t, count: c, done: c >= Math.max(1, t.target), doneAt: t.stamp });
    }
    for (const t of data.todos) {
      const done = !!t.doneAt, show = done ? t.doneAt.startsWith(today) : t.date <= today;
      if (show) all.push({ key: 't:' + t.id, kind: 'todo', title: t.title, todo: t, done, doneAt: t.doneAt });
    }
    return Arrange(all, data.order);
  }
  function Arrange(all, order) {
    const known = all.filter(i => order.includes(i.key)).sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key));
    for (const it of all.filter(i => !order.includes(i.key))) {
      let pos = known.length;
      if (it.kind === 'event') {
        let prev = -1; known.forEach((k, i) => { if (k.kind === 'event' && ord(k.time, it.time) <= 0) prev = i; });
        pos = prev + 1;
      } else if (it.kind === 'hw') {
        let same = -1; known.forEach((k, i) => { if (k.kind === 'hw' && k.game === it.game) same = i; });
        if (same >= 0) pos = same + 1;
      }
      known.splice(pos, 0, it);
    }
    return known;
  }

  // 안 끝난 목록에서 key 를 to 번째로 옮긴다. 끝낸 것들의 자리도 지킨다 (PC 의 Move 와 같다)
  function Move(data, now, key, to) {
    const full = TodayItems(data, now), vis = full.filter(i => !i.done && i.key !== key).map(i => i.key), keys = full.map(i => i.key), k = keys.indexOf(key);
    if (k < 0) return;
    keys.splice(k, 1); to = Math.max(0, Math.min(to, vis.length));
    keys.splice(vis.length === 0 ? keys.length : to > 0 ? keys.indexOf(vis[to - 1]) + 1 : keys.indexOf(vis[0]), 0, key);
    data.order = keys.concat(data.order.filter(x => !keys.includes(x)));
  }

  // ---- 알림 (폰은 열려 있을 때만. 울린 것은 폰에만 적어 두어 PC 알림을 막지 않는다) ----
  function DueAlarms(data, now, fired) {
    const r = [];
    for (let i = 0; i <= 1; i++) {
      const day = addDays(dayOf(now), i);
      for (const e of On(data, day)) {
        if (e.remind < 0 || !e.time || e.doneDates.includes(D(day))) continue;
        const start = at(day, e.time), ring = new Date(start.getTime() - e.remind * 60000);
        const key = D(day) + '|e:' + e.id + '|' + e.time + '|' + e.remind;
        if (now >= ring && now < new Date(start.getTime() + 30 * 60000) && !fired.includes(key)) r.push({ key, title: e.title, sub: When(start, now) });
      }
    }
    return r;
  }
  function When(start, now) {
    let t = Clock12(pad(start.getHours()) + ':' + pad(start.getMinutes()));
    const m = Math.ceil((start - now) / 60000);
    if (dayOf(start) > dayOf(now)) t = '내일 ' + t;
    if (m > 0) return t + ', ' + Left(m * 60000) + ' 뒤';
    return m > -1 ? t + ', 지금' : t + '에 시작했습니다';
  }

  // ---- 공휴일 (대체공휴일, 임시공휴일은 넣지 않음) ----
  const holi = {};
  let lunarFmt = null;
  function lunarMD(d) {
    if (!lunarFmt) lunarFmt = new Intl.DateTimeFormat('en-u-ca-dangi', { month: 'numeric', day: 'numeric', timeZone: 'UTC' });
    const p = lunarFmt.formatToParts(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
    return { m: (p.find(x => x.type === 'month') || {}).value, d: +((p.find(x => x.type === 'day') || {}).value) };
  }
  function lunar(y, m, day, from, to) {          // 양력 [from, to] 달 안에서 음력 m월 day일 찾기
    for (let d = new Date(y, from, 1); d.getMonth() <= to && d.getFullYear() === y; d = addDays(d, 1)) {
      const l = lunarMD(d); if (l.m === String(m) && l.d === day) return d;
    }
    return null;
  }
  function Holiday(d) {
    const y = d.getFullYear();
    if (!holi[y]) {
      const r = {}, add = (x, n) => { if (!x) return; const k = D(x); r[k] = r[k] ? r[k] + ', ' + n : n; };
      add(new Date(y, 0, 1), '신정'); add(new Date(y, 2, 1), '삼일절'); add(new Date(y, 4, 5), '어린이날');
      add(new Date(y, 5, 6), '현충일'); add(new Date(y, 7, 15), '광복절'); add(new Date(y, 9, 3), '개천절');
      add(new Date(y, 9, 9), '한글날'); add(new Date(y, 11, 25), '성탄절');
      try {
        if (y <= 2050) {
          const s = lunar(y, 1, 1, 0, 2), c = lunar(y, 8, 15, 7, 9);
          if (s) { add(addDays(s, -1), '설 연휴'); add(s, '설날'); add(addDays(s, 1), '설 연휴'); }
          add(lunar(y, 4, 8, 3, 5), '부처님오신날');
          if (c) { add(addDays(c, -1), '추석 연휴'); add(c, '추석'); add(addDays(c, 1), '추석 연휴'); }
        }
      } catch (e) { /* 음력 달력을 모르는 브라우저 */ }
      holi[y] = r;
    }
    return holi[y][D(d)] || '';
  }

  // ---- 가계부 ----
  const Won = n => Number(n).toLocaleString('en-US') + '원';
  function ParseMoney(s) {
    s = (s || '').replace(/[, 원]/g, '');
    const m = /^(?:(\d{1,3}(?:\.\d+)?)억)?(?:(\d{1,5}(?:\.\d+)?)만)?(?:(\d{1,3}(?:\.\d+)?)천)?(\d{1,11})?$/.exec(s);
    if (s === '' || !m) return null;
    const unit = [100000000, 10000, 1000, 1]; let v = 0;
    for (let i = 0; i < 4; i++) if (m[i + 1] !== undefined) v += Math.round(parseFloat(m[i + 1]) * unit[i] * 1000) / 1000;
    if (v <= 0 || v !== Math.floor(v) || v > 99999999999) return null;
    return v;
  }
  const Due = (f, y, m0) => new Date(y, m0, Math.max(1, Math.min(f.day, daysIn(y, m0))));
  function RunFixed(b, now) {
    let n = 0; const cur = new Date(now.getFullYear(), now.getMonth(), 1);
    for (const f of b.fixeds) {
      const lm = /^(\d{4})-(\d{2})$/.exec(f.last || '');
      let m = lm ? new Date(+lm[1], +lm[2], 1) : new Date(cur);
      for (; m <= cur; m = new Date(m.getFullYear(), m.getMonth() + 1, 1)) {
        const due = Due(f, m.getFullYear(), m.getMonth());
        if (due > dayOf(now)) break;
        const id = 'f' + f.id + m.getFullYear() + pad(m.getMonth() + 1);
        if (b.txs.every(x => x.id !== id)) b.txs.push(Tx({ id, date: D(due), income: f.income, amount: f.amount, cat: f.cat, memo: f.title, fixedId: f.id }));
        f.last = Ym(m); n++;
      }
    }
    return n;
  }
  const FixedLeft = (b, now) => { const ym = Ym(now); return b.fixeds.filter(f => !f.income && f.last < ym).reduce((s, f) => s + f.amount, 0); };
  const In = (b, prefix) => b.txs.filter(t => t.date.startsWith(prefix));
  const Total = (txs, income) => txs.filter(t => t.income === income).reduce((s, t) => s + t.amount, 0);
  // ---- 월급날 기준: 월급날부터 다음 월급 전날까지 (PC Ledger.cs 와 같다) ----
  // 정해 두지 않았으면 고정 수입이나 마지막 월급 기록의 날짜
  function PayDay(b) {
    if (b.payday >= 1 && b.payday <= 31) return b.payday;
    const f = b.fixeds.find(x => x.income && x.cat === '월급'); if (f) return f.day;
    let d = ''; for (const t of b.txs) if (t.income && t.cat === '월급' && t.date > d) d = t.date;
    return +d.slice(8, 10) || 25;
  }
  const payAt = (b, m) => Due({ day: PayDay(b) }, m.getFullYear(), m.getMonth()), addMon = (m, n) => new Date(m.getFullYear(), m.getMonth() + n, 1);
  const PayMonth = (b, now) => { const m = new Date(now.getFullYear(), now.getMonth(), 1); return dayOf(now) >= payAt(b, m) ? m : addMon(m, -1); };
  const PaySpan = (b, m) => ({ from: payAt(b, m), to: addDays(payAt(b, addMon(m, 1)), -1) });
  const Between = (b, from, to) => { const a = D(from), z = D(to); return b.txs.filter(t => t.date >= a && t.date <= z); };
  // 그 기간에 아직 기록되지 않은 고정비
  function Planned(b, from, to) {
    const r = [];
    for (let m = new Date(from.getFullYear(), from.getMonth(), 1); m <= to; m = addMon(m, 1))
      for (const f of b.fixeds) {
        const d = Due(f, m.getFullYear(), m.getMonth()), ym = Ym(m);
        if (d >= from && d <= to && f.last < ym && b.txs.every(t => t.id !== 'f' + f.id + ym.replace('-', ''))) r.push({ id: f.id, date: D(d), income: f.income, amount: f.amount, cat: f.cat, memo: f.title });
      }
    return r.sort((x, y) => ord(x.date, y.date));
  }
  // 오늘까지 쓴 돈과 앞으로 나갈 돈. 날짜가 아직 안 된 기록도 나갈 예정으로 센다
  function PayState(b, from, to, now) {
    const z = D(now), all = Between(b, from, to), done = all.filter(t => t.date <= z), plan = Planned(b, from, to).concat(all.filter(t => t.date > z)).sort((x, y) => ord(x.date, y.date));
    const gone = Total(done, false), will = Total(plan, false), inNow = Total(done, true), inLater = Total(plan, true), have = inNow - gone, cur = z >= D(from) && z <= D(to);
    let days = 0; if (cur) while (D(addDays(dayOf(now), days)) <= D(to)) days++;
    return { done, plan, gone, will, inc: inNow + inLater, have, left: have + inLater - will, cur, days };
  }
  function ByCat(txs, income) {
    const m = new Map();
    for (const t of txs) if (t.income === income) m.set(t.cat, (m.get(t.cat) || 0) + t.amount);
    return [...m].map(([name, amount]) => ({ name, amount })).sort((a, b) => b.amount - a.amount || ord(a.name, b.name));
  }
  function PrevSpent(b, month, now) {
    const p = new Date(month.getFullYear(), month.getMonth() - 1, 1);
    const l = In(b, Ym(p)).filter(t => !t.income);
    if (l.length === 0) return -1;
    if (Ym(month) !== Ym(now)) return l.reduce((s, t) => s + t.amount, 0);
    const until = D(new Date(p.getFullYear(), p.getMonth(), Math.min(now.getDate(), daysIn(p.getFullYear(), p.getMonth()))));
    return l.filter(t => t.date <= until).reduce((s, t) => s + t.amount, 0);
  }

  // ---- 메모 ----
  const Lines = s => (s || '').replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').map(x => x.trim()).filter(x => x !== '');
  const MemoTitle = m => Lines(m.text)[0] || '빈 메모';
  const Words = q => (q || '').split(/[ \t　]+/).filter(x => x);
  const Has = (s, w) => s.toLowerCase().includes(w.toLowerCase());
  function FindMemos(all, q) {
    const w = Words(q);
    return all.filter(m => w.every(x => Has(m.text || '', x))).sort((a, b) => (b.pinned - a.pinned) || ord(b.updated, a.updated));
  }
  function Snippet(m, q) {
    const rest = Lines(m.text).slice(1);
    for (const w of Words(q)) { const hit = rest.find(l => Has(l, w)); if (hit) return hit; }
    return rest[0] || '';
  }

  // 줄마다 할 일 하나. 앞의 -, *, 1., [ ] 같은 표시는 뗀다
  const TodoLines = s => Lines(s).map(l => l.replace(/^(?:(?:[-*•·]|\d{1,2}[.)])\s+)?(?:\[[ xX]?\]\s*)?/, '').trim()).filter(l => l !== '' && !/^[-=_*]+$/.test(l)).map(l => l.slice(0, 200));

  // ---- 암호 (PC 와 똑같이: PBKDF2-SHA256 → 무작위 열쇠, AES-256-CBC + HMAC-SHA256) ----
  const S = crypto.subtle, te = new TextEncoder(), td = new TextDecoder();
  const b64 = u => { let s = ''; for (let i = 0; i < u.length; i += 0x8000) s += String.fromCharCode.apply(null, u.subarray(i, i + 0x8000)); return btoa(s); };
  const unb64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const cat = (a, b) => { const r = new Uint8Array(a.length + b.length); r.set(a); r.set(b, a.length); return r; };
  async function hmac(key, data) { const k = await S.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']); return new Uint8Array(await S.sign('HMAC', k, data)); }
  const sub = (key, use) => hmac(key, te.encode(use));
  async function Seal(key, plain) {
    const ek = await S.importKey('raw', await sub(key, 'enc'), 'AES-CBC', false, ['encrypt']);
    const iv = crypto.getRandomValues(new Uint8Array(16));
    const all = cat(iv, new Uint8Array(await S.encrypt({ name: 'AES-CBC', iv }, ek, plain)));
    return b64(cat(all, await hmac(await sub(key, 'mac'), all)));
  }
  async function Open(key, text) {
    let b; try { b = unb64(text || ''); } catch (e) { return null; }
    if (b.length < 64) return null;
    const all = b.subarray(0, b.length - 32), m = await hmac(await sub(key, 'mac'), all); let diff = 0;
    for (let i = 0; i < 32; i++) diff |= m[i] ^ b[all.length + i];
    if (diff !== 0) return null;
    try {
      const dk = await S.importKey('raw', await sub(key, 'enc'), 'AES-CBC', false, ['decrypt']);
      return new Uint8Array(await S.decrypt({ name: 'AES-CBC', iv: all.subarray(0, 16) }, dk, all.subarray(16)));
    } catch (e) { return null; }
  }
  async function Derive(pw, salt, iter) {
    const k = await S.importKey('raw', te.encode(pw.normalize('NFC')), 'PBKDF2', false, ['deriveBits']);
    return new Uint8Array(await S.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: unb64(salt), iterations: iter }, k, 256));
  }
  const NormCode = c => (c || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  const ByPw = async (v, pw) => Open(await Derive(pw, v.salt, v.iter), v.wrap);
  const ByCode = async (v, code) => Open(await Derive(NormCode(code), v.rsalt, 200000), v.rwrap);
  const SecretText = d => J({ book: d.book, memos: d.vault.memo ? d.memos : null });
  // 잠긴 내용을 열어 d 에 넣는다. 틀린 열쇠면 false
  async function OpenBody(d, key) {
    const b = await Open(key, d.vault.body); if (!b) return false;
    const s = JSON.parse(td.decode(b));
    d.book = Book(s.book); if (d.vault.memo) d.memos = list(s.memos, Memo);
    return true;
  }

  // ---- 두 기기 기록 합치기 (PC 의 Merge 와 같은 규칙) b = 지난번 맞춘 것, m = 내 것, t = 받은 것 ----
  const Pick = (b, m, t) => (J(m) === J(b) ? t : m);
  function Rows(b, m, t) {
    const jb = J(b); if (J(m) === jb) return t; if (J(t) === jb) return m;
    const B = new Map(), M = new Map();
    for (const x of b) if (!B.has(x.id)) B.set(x.id, J(x));
    for (const x of m) if (!M.has(x.id)) M.set(x.id, x);
    const had = new Set(t.map(x => x.id)), r = [];
    for (const x of t) {
      const k = x.id, inB = B.has(k);
      if (M.has(k)) r.push(inB && J(M.get(k)) === B.get(k) ? x : M.get(k));
      else if (!inB) r.push(x);
    }
    for (const x of m) if (!had.has(x.id) && !(B.has(x.id) && J(x) === B.get(x.id))) r.push(x);
    return r;
  }
  function Books(b, m, t) {
    return { txs: Rows(b.txs, m.txs, t.txs), fixeds: Rows(b.fixeds, m.fixeds, t.fixeds), outCats: Pick(b.outCats, m.outCats, t.outCats), inCats: Pick(b.inCats, m.inCats, t.inCats), budget: Pick(b.budget, m.budget, t.budget), catBudget: Pick(b.catBudget, m.catBudget, t.catBudget), payday: Pick(b.payday, m.payday, t.payday) };
  }
  function Merge(b, m, t) {
    const fired = m.fired.slice(); for (const k of t.fired) if (!fired.includes(k)) fired.push(k);
    return clone({
      ver: Math.max(m.ver, t.ver), todos: Rows(b.todos, m.todos, t.todos), events: Rows(b.events, m.events, t.events), games: Rows(b.games, m.games, t.games),
      order: Pick(b.order, m.order, t.order), fired, settings: Pick(b.settings, m.settings, t.settings), book: Books(b.book, m.book, t.book),
      memos: Rows(b.memos, m.memos, t.memos), vault: Pick(b.vault, m.vault, t.vault)
    });
  }

  return {
    pad, D, Stamp, Ym, NewId, dayOf, addDays, daysIn, TryDate, Mins, at, Clock12, Left, Kday,
    Todo, Ev, HwTask, Game, Tx, Fixed, Book, Memo, Vault, Data, Parse, J, clone,
    PeriodStart, NextReset, Count, HwDone, Bump, Occurs, On, Ddays, DdayText, TodayItems, Move, DueAlarms, Holiday,
    Won, ParseMoney, RunFixed, FixedLeft, In, Total, ByCat, PrevSpent, PayDay, PayMonth, PaySpan, Between, Planned, PayState,
    Lines, MemoTitle, FindMemos, Snippet, TodoLines,
    Seal, Open, ByPw, ByCode, SecretText, OpenBody, te, td, b64, unb64, Merge
  };
})();
