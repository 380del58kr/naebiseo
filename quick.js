// 내비서 웹앱 - 한 줄 빠른 입력 알아듣기 (PC 의 Quick.cs 와 같은 규칙. 고칠 때는 둘 다 고친다)
'use strict';
const Quick = (() => {
  const END = '(?:에|까지|부터|쯤|쯤에)?(?=\\s|$)', MER = '(오전|오후|아침|점심|낮|저녁|밤|새벽)', YO = '([월화수목금토일])(?:요일|욜)';
  const WEEK = '일월화수목금토';
  const N = v => (v ? parseInt(v, 10) : 0);
  const tidy = s => s.replace(/\s+/g, ' ').trim().replace(/^,+|,+$/g, '').trim();
  const date = (y, m, d) => new Date(y, m - 1, d);
  const add = NB.addDays, dim = (y, m) => NB.daysIn(y, m - 1);
  const hm = (h, m) => NB.pad(h) + ':' + NB.pad(m);
  // 앞이 빈칸인 자리에서만 찾아 그 부분을 빈칸으로 바꾼다. o.s = 남은 글
  function take(o, pattern) {
    const m = new RegExp('(\\s|^)' + pattern + END).exec(o.s);
    if (!m) return null;
    o.s = o.s.slice(0, m.index) + m[1] + ' ' + o.s.slice(m.index + m[0].length);
    return [m[0].slice(m[1].length)].concat(m.slice(2).map(x => x || ''));
  }
  const upcoming = (from, yo) => add(from, (WEEK.indexOf(yo) - from.getDay() + 7) % 7);
  function dayNext(today, day) {
    for (let m = date(today.getFullYear(), today.getMonth() + 1, 1); ; m = new Date(m.getFullYear(), m.getMonth() + 1, 1))
      if (day <= NB.daysIn(m.getFullYear(), m.getMonth()) && add(m, day - 1) >= today) return add(m, day - 1);
  }
  function dayPast(today, day) {
    for (let m = date(today.getFullYear(), today.getMonth() + 1, 1); ; m = new Date(m.getFullYear(), m.getMonth() - 1, 1))
      if (day <= NB.daysIn(m.getFullYear(), m.getMonth()) && add(m, day - 1) <= today) return add(m, day - 1);
  }
  function readDate(o, today) {
    let m; const both = d => { o.next = o.past = d; };
    const names = { '그저께': -2, '그제': -2, '어제': -1, '오늘': 0, '내일': 1, '모레': 2, '글피': 3 };
    if ((m = take(o, '(그저께|그제|어제|오늘|내일|모레|글피)'))) return both(add(today, names[m[1]]));
    if ((m = take(o, '(\\d{1,3})\\s?일\\s?(뒤|후|전)'))) return both(add(today, m[2] === '전' ? -N(m[1]) : N(m[1])));
    if ((m = take(o, '(?:(\\d{1,2})\\s?주|(일주일))\\s?(뒤|후|전)'))) { const d = 7 * (m[2] ? 1 : N(m[1])); return both(add(today, m[3] === '전' ? -d : d)); }
    if ((m = take(o, '(다음\\s?주|담주|이번\\s?주|지난\\s?주|저번\\s?주)\\s?' + YO))) {
      const w = m[1][0], mon = add(today, -((today.getDay() + 6) % 7)), off = w === '다' || w === '담' ? 7 : w === '이' ? 0 : -7;      // 한 주는 월요일부터
      return both(add(mon, off + '월화수목금토일'.indexOf(m[2])));
    }
    if ((m = take(o, '(?:지난|저번)\\s?' + YO))) return both(add(upcoming(today, m[1]), -7));
    if ((m = take(o, YO))) { const u = upcoming(today, m[1]); o.next = u; o.past = +u === +today ? u : add(u, -7); return; }

    const keep = o.s;
    m = take(o, '(?:(\\d{4})년\\s?)?(\\d{1,2})월\\s?(\\d{1,2})일') || take(o, '()(\\d{1,2})/(\\d{1,2})');
    if (m) {
      let y = N(m[1]); const mo = N(m[2]), d = N(m[3]);
      if (mo >= 1 && mo <= 12 && d >= 1 && d <= dim(2028, mo) && (y === 0 || (y >= 2000 && y < 2100 && d <= dim(y, mo)))) {
        if (y > 0) return both(date(y, mo, d));
        for (y = today.getFullYear(); ; y++) if (d <= dim(y, mo) && date(y, mo, d) >= today) { o.next = date(y, mo, d); break; }
        for (y = today.getFullYear(); ; y--) if (d <= dim(y, mo) && date(y, mo, d) <= today) { o.past = date(y, mo, d); break; }
        return;
      }
      o.s = keep;
    }
    m = take(o, '(\\d{1,2})일');
    if (m) {
      const d = N(m[1]);
      if (d >= 1 && d <= 31) { o.next = dayNext(today, d); o.past = dayPast(today, d); if (o.past < add(today, -31)) o.past = null; return; }
      o.s = keep;
    }
  }
  function readTime(o, q, now, today) {
    const keep = o.s;
    const m = take(o, '(?:' + MER + '\\s?)?(\\d{1,2})\\s?시(?:\\s?(\\d{1,2})\\s?분|\\s?(반))?(\\s?[~\\-]\\s?(?:' + MER + '\\s?)?\\d{1,2}\\s?시(?:\\s?\\d{1,2}\\s?분|\\s?반)?)?')
      || take(o, '(?:' + MER + '\\s?)?(\\d{1,2}):(\\d{2})()(\\s?[~\\-]\\s?\\d{1,2}:\\d{2})?');
    if (!m) { if (take(o, '정오')) q.time = '12:00'; return; }
    const mer = m[1]; let h = N(m[2]), day = 0; const mi = m[4] === '반' ? 30 : N(m[3]);
    if (h > 23 || mi > 59) { o.s = keep; return; }
    if (h <= 12 && mer) {
      if (mer === '오전' || mer === '아침' || mer === '새벽') h %= 12;
      else if (mer === '밤') { if (h === 12 || h <= 4) { h %= 12; day = 1; } else h += 12; }      // 밤 12시는 다음 날 0시
      else if (mer === '낮' || mer === '점심') { if (h < 10) h += 12; }
      else if (h < 12) h += 12;
    } else if (!mer && h >= 1 && h <= 11 && m[2][0] !== '0') {
      // 오전·오후를 안 적으면: 1~6시는 오후, 7~11시는 오전. 오늘 그 시각이 지났으면 오후
      if (h <= 6) h += 12;
      else if ((!o.next || +o.next === +today) && q.repeat === 'none' && NB.at(today, hm(h, mi)) < now) h += 12;
    }
    q.time = hm(h, mi);
    if (day > 0 && q.repeat === 'none') o.next = add(o.next || today, day);
    if (m[5] && m[5].trim()) q.memo = m[0].trim();
  }

  // ---- 수입인지, 어느 분류인지 ----
  const IN = ['이자', '용돈받음', '입금', '월급', '급여', '보너스', '상여금', '부수입', '환급', '환급금', '환불', '받음'];
  const isIncome = t => t.split(' ').some(x => IN.includes(x)) || t === '용돈' || /받았|받은 돈|용돈 받|벌었/.test(t);
  const WORDS = [
    ['식비', '점심 저녁 아침 야식 식사 밥 김밥 국밥 치킨 피자 배달 식당 고기 삼겹살 라면 햄버거 회식 장보기 마트 이마트 홈플러스 반찬 도시락 찌개 술 맥주 분식 떡볶이 편의점 배민'],
    ['카페·간식', '커피 카페 스타벅스 스벅 메가커피 라떼 아메리카노 빵 간식 디저트 케이크 아이스크림 과자 음료'],
    ['교통', '택시 버스 지하철 주유 기름값 기차 ktx srt 주차 주차비 톨비 통행료 하이패스 교통카드 비행기'],
    ['생활용품', '휴지 세제 샴푸 치약 다이소 건전지 생필품'],
    ['쇼핑', '옷 신발 가방 바지 셔츠 화장품 쿠팡 무신사 쇼핑'],
    ['주거·통신', '월세 관리비 전기세 전기요금 가스비 수도세 통신비 휴대폰 핸드폰 인터넷 넷플릭스 유튜브 보험'],
    ['의료', '병원 약국 치과 약 약값 안과 피부과 내과 한의원 진료'],
    ['게임·취미', '게임 캐시 현질 스팀 영화 노래방 피시방 pc방 헬스 헬스장 만화 책 공연'],
    ['경조사', '축의금 부의금 조의금 결혼식 선물 생일 용돈 돌잔치 장례식']].map(([c, w]) => [c, w.split(' ')]);
  function guessCat(t, income, b) {
    const cats = income ? b.inCats : b.outCats, low = t.toLowerCase(), w = low.split(' ').filter(x => x);
    // 1. 전에 같은 내용으로 적은 분류  2. 분류 이름이 그대로 들어 있음  3. 낱말표
    for (let i = b.txs.length - 1; i >= 0; i--) { const x = b.txs[i]; if (x.income === income && x.memo !== '' && x.memo.toLowerCase() === low && cats.includes(x.cat)) return x.cat; }
    const hit = cats.find(c => c !== '기타' && w.includes(c.toLowerCase())); if (hit) return hit;
    if (income) {
      if (w.includes('급여') && cats.includes('월급')) return '월급';
      if (low.startsWith('환불') && cats.includes('환급')) return '환급';
      if (low.includes('용돈') && cats.includes('용돈')) return '용돈';
    } else {
      // 뒤쪽 낱말이 중심이므로 뒤에서부터 찾는다 (점심 커피 = 커피). 한 글자 낱말은 딱 그 말일 때만
      for (const x of w.slice().reverse()) {
        let best = null, len = 0;
        for (const [c, ks] of WORDS) if (cats.includes(c)) for (const k of ks) if (k.length > len && (k.length === 1 ? x === k : x.includes(k))) { best = c; len = k.length; }
        if (best) return best;
      }
    }
    return cats.includes('기타') ? '기타' : cats[0] || '기타';
  }

  // force: 사용자가 종류를 직접 고른 경우 (todo event out in)
  function Parse(text, now, book, force) {
    const q = { kind: 'todo', date: null, time: '', title: '', memo: '', repeat: 'none', cat: '', error: '', amount: 0, remind: -1, dated: false };
    const o = { s: ' ' + (text || '') + ' ', next: null, past: null }, today = NB.dayOf(now); let m, rel = false;

    // 30분 뒤, 1시간 뒤
    m = take(o, '(?=\\d)(?:(\\d{1,2})\\s?시간)?\\s?(?:(\\d{1,3})\\s?분)?\\s?(?:뒤|후|있다가|이따가)');
    if (m) { const at = new Date(+now + (N(m[1]) * 60 + N(m[2])) * 60000); o.next = o.past = NB.dayOf(at); q.time = hm(at.getHours(), at.getMinutes()); q.remind = 0; rel = true; }

    // 반복
    if ((m = take(o, '매주\\s?' + YO + '(?:마다)?'))) { q.repeat = 'weekly'; o.next = upcoming(today, m[1]); }
    else if ((m = take(o, '(?:매달|매월)\\s?(\\d{1,2})일(?:마다)?')) && N(m[1]) >= 1 && N(m[1]) <= 31) { q.repeat = 'monthly'; o.next = dayNext(today, N(m[1])); }
    else if (take(o, '매일')) { q.repeat = 'daily'; o.next = today; }
    else if (take(o, '(?:평일마다|평일\\s?매일)')) { q.repeat = 'weekday'; o.next = today; while (o.next.getDay() % 6 === 0) o.next = add(o.next, 1); }

    if (!o.next) readDate(o, today);
    q.dated = !!(o.next || o.past);
    if (!rel) readTime(o, q, now, today);

    // 금액
    const s = o.s; let won = 0, plus = false, best = null;
    const re = /(\s|^)(\+?)((?:\d[\d.,]*억\s?)?(?:\d[\d.,]*만\s?)?(?:\d[\d.,]*천\s?)?(?:\d[\d,]*)?\s?원?)(?=\s|$)/g;
    for (let k; (k = re.exec(s));) {
      if (k[0] === '') re.lastIndex++;
      const v = k[3].trim(), w = v === '' ? null : NB.ParseMoney(v); if (w == null) continue;
      const from = k.index + k[1].length, to = k.index + k[0].length, before = s.slice(0, from).trim(), after = s.slice(to).trim();
      const sure = /[억만천원]|,\d{3}/.test(v) || k[2] === '+';
      // 숫자만 있으면 맨 앞이나 맨 뒤에 있고 100 이상, 10 단위일 때만 돈으로 본다
      const plain = (before === '' || after === '') && w >= 100 && w % 10 === 0 && v[0] !== '0' && !(before === '' && w >= 2020 && w <= 2040);
      if (/^(?:보|명|번|개|회|km|걸음|자|점|위)(?=\s|$)/.test(after)) continue;
      if (!sure && !plain && force !== 'out' && force !== 'in') continue;
      if (!best || sure) { won = w; plus = k[2] === '+'; best = [from, to]; }
      if (sure) break;
    }
    const bare = tidy(best ? s.slice(0, best[0]) + ' ' + s.slice(best[1]) : s), income = plus || isIncome(bare);

    // 종류
    if (force) q.kind = force;
    else if (q.repeat !== 'none' || q.time) q.kind = 'event';
    else if (won > 0 && (o.past || o.next || today) <= today) q.kind = income ? 'in' : 'out';

    if (q.kind === 'out' || q.kind === 'in') {
      Object.assign(q, { date: o.past || o.next || today, amount: won, title: bare, cat: guessCat(bare, q.kind === 'in', book), time: '', repeat: 'none', remind: -1 });
      if (won <= 0) q.error = '금액을 같이 적어 주세요';
    } else {
      const whole = tidy(s); q.date = o.next || today; q.title = whole;
      if (q.kind === 'todo') {
        // 할 일에는 시각과 반복이 없으니 시각은 글에 남긴다
        if (q.time) q.title = tidy(NB.Clock12(q.time) + ' ' + q.title);
        q.time = ''; q.repeat = 'none'; q.remind = -1; q.memo = '';
      } else if (q.time && q.remind < 0) q.remind = 10;
      if (whole === '') q.error = '무엇인지도 적어 주세요';
    }
    q.title = q.title.slice(0, 200);
    return q;
  }

  const NAMES = { daily: '매일', weekday: '평일마다', weekly: '매주', monthly: '매달', yearly: '매년' };
  // "일정, 내일(12월 30일 수) 오후 3:00, 치과"
  function Describe(q, now) {
    const today = NB.dayOf(now), n = Math.round((q.date - today) / 86400000);
    let day = (q.date.getFullYear() === today.getFullYear() ? '' : q.date.getFullYear() + '년 ') + (q.date.getMonth() + 1) + '월 ' + q.date.getDate() + '일 ' + NB.Kday(q.date);
    const near = { 0: '오늘', 1: '내일', 2: '모레', '-1': '어제' }[n]; if (near) day = near + '(' + day + ')';
    if (q.kind === 'todo') return '할 일, ' + day + ', ' + q.title;
    if (q.kind === 'event') return '일정, ' + (q.repeat === 'none' ? '' : NAMES[q.repeat] + ', ') + day + (q.repeat === 'none' ? ' ' : '부터 ') + NB.Clock12(q.time) + ', ' + q.title;
    return (q.kind === 'in' ? '수입, ' : '지출, ') + day + ', ' + q.cat + ', ' + (q.title === '' ? '' : q.title + ' ') + NB.Won(q.amount);
  }
  // 자료에 넣기
  function Put(d, q) {
    const id = NB.NewId(), date = NB.D(q.date);
    if (q.kind === 'todo') d.todos.push(NB.Todo({ id, title: q.title, date }));
    else if (q.kind === 'event') d.events.push(NB.Ev({ id, title: q.title, date, time: q.time, repeat: q.repeat, remind: q.remind, memo: q.memo }));
    else d.book.txs.push(NB.Tx({ id, date, income: q.kind === 'in', amount: q.amount, cat: q.cat, memo: q.title }));
  }
  return { Parse, Describe, Put };
})();
