'use strict';
/* FreeWorld TFT 웹 — data.json(MetaTFT 집계, 매일 갱신)과 스프라이트 아이콘으로 조합·콜라보·아이템·증강 정보를 보여 줍니다. */

// ---------- 유틸 ----------
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const f2 = v => (v == null || isNaN(v)) ? '-' : Number(v).toFixed(2);
const pct = v => (v == null || isNaN(v)) ? '-' : (v * 100).toFixed(1) + '%';
const pct0 = v => (v == null || isNaN(v)) ? '-' : Math.round(v * 100) + '%';
const fmtN = n => Number(n || 0).toLocaleString('ko-KR');
const avgCls = a => a < 4.25 ? 'good' : a < 4.5 ? 'okay' : a < 4.75 ? 'mid' : 'bad';
const levelling = l => !l ? '' : l.startsWith('lvl ') ? l.slice(4) + '레벨 리롤' : l === 'Fast 8' ? '빠른 8레벨' : l === 'Fast 9' ? '빠른 9레벨' : l === 'Standard' ? '표준 레벨업' : l;
const diffLabel = d => d === 'Easy' ? '쉬움' : d === 'Hard' ? '어려움' : '보통';
const diffCls = d => d === 'Easy' ? 'good' : d === 'Hard' ? 'bad' : 'mid';
const rarName = r => ({ silver: '실버', gold: '골드', prismatic: '프리즘' })[r] || r || '';
const tagName = t => ({ combat: '전투', econ: '경제', items: '아이템', scaling: '성장', misc: '기타', trait: '특성' })[t] || t;
const COST = { 1: '#8A8F98', 2: '#16A87E', 3: '#2F7FD0', 4: '#B43FD0', 5: '#F0A92E' };
const costColor = c => COST[c] || '#6B707A';
const numKeys = o => Object.keys(o || {}).map(Number).sort((a, b) => a - b);

const CHO = 'ㄱㄲㄴㄷㄸㄹㅁㅂㅃㅅㅆㅇㅈㅉㅊㅋㅌㅍㅎ';
function cho(s) { let r = ''; for (const ch of s) { const c = ch.charCodeAt(0); if (c >= 0xAC00 && c <= 0xD7A3) r += CHO[Math.floor((c - 0xAC00) / 588)]; else if (ch !== ' ') r += ch; } return r; }
function isCho(s) { return s.length > 0 && [...s].every(ch => { const c = ch.charCodeAt(0); return c >= 0x3131 && c <= 0x314E; }); }
function nameMatch(name, q) {
  if (!q) return true;
  const nq = q.replace(/\s/g, '').toLowerCase(); if (!nq) return true;
  const nn = String(name).replace(/\s/g, '').toLowerCase();
  if (nn.includes(nq)) return true;
  return isCho(nq) && cho(String(name)).includes(nq);
}

// ---------- 상태 ----------
const S = {
  tab: 'comps', screen: 'list', q: '', chips: [], filt: 'all', situ: false, sort: 'avg', pins: [], recent: [],
  compId: null, dtab: 'options', level: 'early', boardPick: -1, embPick: null, customLv: null,
  collabIdx: -1, collabLv: -1, itemCat: 'all', itemQ: '', augRar: 'all', augRound: 'all', augTag: 'all', augQ: '',
  theme: 'auto', scale: 1, settings: false, listScroll: 0, sugOpen: false,
};
const PERSIST = ['chips', 'filt', 'situ', 'sort', 'pins', 'recent', 'theme', 'scale', 'itemCat', 'augRar', 'augRound', 'augTag'];
function savePrefs() { try { const o = {}; for (const k of PERSIST) o[k] = S[k]; localStorage.setItem('fwtft-web', JSON.stringify(o)); } catch (e) { /* 저장 불가 환경 */ } }
function loadPrefs() { try { const o = JSON.parse(localStorage.getItem('fwtft-web') || '{}'); for (const k of PERSIST) if (k in o) S[k] = o[k]; } catch (e) { /* 무시 */ } }

let D = null, SP = null, hostTheme = null;

// ---------- 데이터 ----------
async function loadData() {
  const [d, s] = await Promise.all([fetch('data.json').then(r => r.json()), fetch('sprites.json').then(r => r.json())]);
  D = d; SP = s;
  D.byId = {};
  for (const c of D.comps) {
    c._u = new Set(c.units); for (const k of Object.keys(c.builds || {})) c._u.add(k);
    c._i = new Set(c.emblems || []);
    for (const bs of Object.values(c.builds || {})) for (const b of bs) for (const i of b.i) c._i.add(i);
    for (const p of c.topItems || []) c._i.add(p.i);
    c._t = new Set((c.traits || []).map(t => t[0]));
    c._text = [c.name, ...c.units.map(u => D.units[u]?.n || ''), ...(c.traits || []).map(t => D.traits[t[0]]?.n || '')].join(' ');
    c._final = {}; for (const f of c.finalLevels || []) c._final[f.lv] = f;
    D.byId[c.id] = c;
  }
  for (const cb of D.collab) cb.name = cb.u.map(u => D.units[u]?.n || u).join(' · ');
  D.dict = buildDict();
}
function buildDict() {
  const seen = new Set(), out = [];
  const add = (k, api, name) => { if (!name || seen.has(k + name)) return; seen.add(k + name); out.push({ k, api, name, cho: cho(name) }); };
  for (const [api, u] of Object.entries(D.units)) if (u.c > 0) add('유닛', api, u.n);
  for (const [api, t] of Object.entries(D.traits)) add('특성', api, t.n);
  for (const [api, i] of Object.entries(D.items)) add('아이템', api, i.n);
  return out;
}
const nameOf = (type, key) => ({ u: D.units, i: D.items, t: D.traits, a: D.augs }[type]?.[key]?.n) || key || '';

// ---------- 아이콘 ----------
function ic(type, key, cls = '') {
  const i = SP.map[type]?.[key];
  const nm = nameOf(type, key);
  if (i === undefined) return `<span class="ic none ${cls}" title="${esc(nm)}">${esc(nm.slice(0, 2))}</span>`;
  const cols = SP.cols, rows = SP.rows[type] || 1;
  const x = cols > 1 ? (i % cols) / (cols - 1) * 100 : 0, y = rows > 1 ? Math.floor(i / cols) / (rows - 1) * 100 : 0;
  return `<span class="ic ${type} ${cls}" style="background-position:${x.toFixed(4)}% ${y.toFixed(4)}%" title="${esc(nm)}"></span>`;
}
function unitEl(api, o = {}) {
  const u = D.units[api]; const cost = u ? u.c : 0;
  let h = `<div class="unit" style="--us:${o.size || 36}px" title="${esc(u?.n || api)}">`;
  if (o.starSlot || o.stars) h += `<div class="stars">${o.stars ? '★★★' : ''}</div>`;
  h += ic('u', api, `c${cost}${o.hl ? ' hl' : ''}${o.collab ? ' collab' : ''}`);
  if (o.badge) h += `<span class="bdg">${ic('t', o.badge)}</span>`;
  if (o.items && o.items.length) h += `<div class="items">${o.items.map(i => ic('i', i)).join('')}</div>`;
  if (o.label != null) h += `<div class="lbl">${esc(o.label)}</div>`;
  if (o.sub != null) h += `<div class="sub ${o.subCls || ''}">${esc(o.sub)}</div>`;
  return h + '</div>';
}
/** 유닛 줄. stars: Set, items: api→item[] 또는 true(최고 빌드), hl: Set */
function unitsRow(list, o = {}) {
  const stars = o.stars || new Set();
  const anyStars = list.some(u => stars.has(u));
  // 목록: 아이템 2개 이상을 드는 유닛만 표시 (게임의 3% 이상), 1개짜리 보조 아이템은 생략
  const items = u => { if (o.items !== true) return o.items?.[u] || null; const b = o.comp?.builds?.[u]?.[0]; const bn = Math.max(1, o.comp?.bn || o.comp?.n || 1); return b && b.i.length >= 2 && b.n >= bn * 0.03 ? b.i : null; };
  return `<div class="units ${o.line ? 'line' : ''}">${list.map(u => unitEl(u, {
    size: o.size || 36, stars: stars.has(u), starSlot: anyStars, items: items(u), hl: o.hl?.has(u), collab: o.collab?.has(u),
    badge: o.badges?.[u], label: o.labels?.[u], sub: o.subs?.[u], subCls: o.subCls?.[u],
  })).join('')}</div>`;
}
function boardEl(units, pos, stars) {
  const at = {};
  for (const u of units) { const cells = pos?.[u]; if (!cells) continue; for (const c of cells) if (at[c] === undefined) { at[c] = u; break; } }
  let h = '<div class="board" role="img" aria-label="배치 보드">';
  for (let y = 0; y < 28; y++) {
    const b = Math.floor(y / 7), col = y % 7, cell = 28 - (b * 7 + 6 - col), u = at[cell];
    const left = (col + (b % 2) * 0.5) / 7.5 * 100, top = b * 0.75 / 3.25 * 100;
    const cost = u ? D.units[u]?.c : 0;
    h += `<div class="hex" style="left:${left.toFixed(3)}%;top:${top.toFixed(3)}%;${u ? `background:${costColor(cost)}` : ''}">${u ? `<div class="hin">${ic('u', u)}</div>` + (stars?.has(u) ? '<div class="st">★★★</div>' : '') : ''}</div>`;
  }
  return h + '</div>';
}
function optTraits(o) {
  const lst = [];
  for (const v of o.t || []) {
    const ti = Math.floor(v / 10), lv = v % 10, api = D.tL[ti], t = api && D.traits[api];
    if (!t || lv < 1 || lv > t.bp.length || t.bp[lv - 1] <= 1) continue;
    lst.push({ api, st: t.st[lv - 1], bp: t.bp[lv - 1] });
  }
  lst.sort((a, b) => b.st - a.st || b.bp - a.bp);
  return lst.map(x => `${x.bp} ${D.traits[x.api].n}`).join(', ');
}
const starSet = c => new Set(c.stars || []);
const chipUnits = () => new Set(S.chips.filter(c => c.k === '유닛').map(c => c.api));

// ---------- 렌더 ----------
function render() {
  const app = $('#app');
  applyTheme();
  const modes = [['comps', '조합'], ['collab', '콜라보'], ['items', '아이템'], ['augs', '증강']];
  app.innerHTML = `
    <header class="topbar">
      <div class="brand"><h1>FreeWorld TFT</h1><span class="meta">패치 ${esc(D.meta.patch)} · ${esc(D.meta.date)} 갱신 · ${esc(D.meta.rank)} · 최근 ${D.meta.days}일</span></div>
      <button class="cbtn" data-act="theme" title="테마 전환" aria-label="테마 전환">${isDark() ? '☀' : '☾'}</button>
      <button class="cbtn" data-act="settings" title="설정" aria-label="설정">⚙</button>
    </header>
    <nav class="modes" role="tablist">${modes.map(([k, n]) => `<button role="tab" aria-selected="${S.tab === k}" data-act="tab" data-tab="${k}">${n}</button>`).join('')}</nav>
    <main id="main">${viewHtml()}</main>
    ${S.settings ? settingsHtml() : ''}`;
}
function viewHtml() {
  if (S.tab === 'comps') return S.screen === 'detail' && D.byId[S.compId] ? detailHtml(D.byId[S.compId]) : compsHtml();
  if (S.tab === 'collab') return S.screen === 'collab' && D.collab[S.collabIdx] ? collabDetailHtml(D.collab[S.collabIdx]) : collabListHtml();
  if (S.tab === 'items') return itemsHtml();
  return augsHtml();
}

// ----- 조합 목록 -----
function compsHtml() {
  const filts = [['all', '전체'], ['reroll', '리롤'], ['fast', '빠른 레벨업'], ['pinned', '📌 고정됨']];
  const sorts = [['avg', '평균 등수'], ['top4', '순방 확률'], ['win', '승률'], ['pick', '선택률']];
  return `
    <div class="search">
      <input id="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="${S.chips.length ? '조건 추가' : '유닛·특성·아이템 검색 (초성 OK)'}" value="${esc(S.q)}" aria-label="검색">
      ${S.q ? '<button class="clear" data-act="clearq">지우기</button>' : ''}
      <div id="sugs"></div>
    </div>
    ${S.chips.length ? `<div class="chips wrap" style="margin-bottom:6px">${S.chips.map((c, i) => `<button class="chip cond" data-act="rmchip" data-i="${i}">${c.k === '사용자 지정' ? '“' + esc(c.name) + '”' : esc(c.name)}<span class="x">✕</span></button>`).join('')}<button class="chip" data-act="clearchips">모두 지우기</button></div>` : recentHtml()}
    <div class="toolbar">
      <div class="chips grow">${filts.map(([k, n]) => `<button class="chip" aria-pressed="${S.filt === k}" data-act="filt" data-v="${k}">${n}</button>`).join('')}<span class="sep"></span><button class="chip" aria-pressed="${S.situ}" data-act="situ">${S.situ ? '☑' : '☐'} 상황별 조합</button></div>
      <select id="sort" aria-label="정렬">${sorts.map(([k, n]) => `<option value="${k}" ${S.sort === k ? 'selected' : ''}>정렬: ${n}</option>`).join('')}</select>
    </div>
    <div id="list">${listHtml()}</div>`;
}
function recentHtml() {
  if (!S.recent.length) return '';
  return `<div class="recent">최근 ${S.recent.map((r, i) => `<button data-act="recent" data-i="${i}">${esc(r.name)}</button>`).join('')}</div>`;
}
function chipOk(c, ch) {
  switch (ch.k) {
    case '유닛': return c._u.has(ch.api);
    case '특성': return c._t.has(ch.api);
    case '아이템': return c._i.has(ch.api);
    default: return nameMatch(c._text, ch.api);
  }
}
function shownComps() {
  let list = D.comps.filter(c => {
    if (!S.situ && c.situ) return false;
    if (S.filt === 'reroll' && !c.lvl.startsWith('lvl')) return false;
    if (S.filt === 'fast' && !(c.lvl.startsWith('Fast') || c.lvl === 'Standard')) return false;
    if (S.filt === 'pinned' && !S.pins.includes(c.id)) return false;
    return S.chips.every(ch => chipOk(c, ch));
  });
  const key = S.sort;
  list.sort((a, b) => {
    const pa = S.pins.includes(a.id), pb = S.pins.includes(b.id);
    if (pa !== pb) return pa ? -1 : 1;
    return key === 'avg' ? a.avg - b.avg : b[key] - a[key];
  });
  return list;
}
function listHtml() {
  const list = shownComps();
  const info = S.chips.length ? `조건 ${S.chips.length}개를 모두 포함하는 조합 ${list.length}개` : `${list.length}개 조합 · ${esc(D.meta.rank)} · 최근 ${D.meta.days}일 · 📌 아이콘으로 상단 고정`;
  if (!list.length) return `<div class="info">${info}</div><div class="empty">조건에 맞는 조합이 없습니다.<br>조건을 줄이거나 ‘상황별 조합’을 켜 보세요.</div>`;
  const hl = chipUnits();
  return `<div class="info">${info}</div>` + list.map(c => compCard(c, hl)).join('');
}
function compCard(c, hl) {
  const pinned = S.pins.includes(c.id);
  return `<div class="comp wide" role="button" tabindex="0" data-act="open" data-id="${c.id}">
    <span class="badge t-${c.tier}">${c.tier}</span>
    <div class="head-text"><div class="name">${esc(c.name)}</div>
      <div class="tags">${pinned ? '<span class="tag ac">📌 고정</span>' : ''}<span class="tag ac">${esc(levelling(c.lvl))}</span><span class="tag ${diffCls(c.diff)}">${diffLabel(c.diff)}</span>${c.situ ? '<span class="tag">상황별</span>' : ''}</div></div>
    ${unitsRow(c.units, { stars: starSet(c), items: true, comp: c, hl, line: true, size: 40 })}
    <div class="right"><div class="avg ${avgCls(c.avg)}">${f2(c.avg)}</div><div class="stat">순방 ${pct0(c.top4)} · 1등 ${pct(c.win)}</div></div>
    <button class="pin ${pinned ? 'on' : ''}" data-act="pin" data-id="${c.id}" title="${pinned ? '고정 해제' : '상단에 고정'}" aria-label="고정">📌</button>
  </div>`;
}
function suggest(q) {
  const box = $('#sugs'); if (!box) return;
  const nq = q.trim();
  if (!nq) { box.innerHTML = ''; return; }
  const rank = { '유닛': 0, '특성': 1, '아이템': 2 };
  const res = D.dict.filter(e => nameMatch(e.name, nq)).sort((a, b) => rank[a.k] - rank[b.k] || a.name.localeCompare(b.name, 'ko')).slice(0, 12);
  res.push({ k: '사용자 지정', api: nq, name: nq });
  box.innerHTML = `<div class="sugs">${res.map(e => `<button class="sug" data-act="pick" data-k="${e.k}" data-api="${esc(e.api)}" data-name="${esc(e.name)}"><span class="k">${e.k}</span>${e.k === '유닛' ? ic('u', e.api, 'c' + (D.units[e.api]?.c || 0)) : e.k === '특성' ? ic('t', e.api) : e.k === '아이템' ? ic('i', e.api) : ''}<span class="n">${e.k === '사용자 지정' ? '“' + esc(e.name) + '” 글자 포함' : esc(e.name)}</span></button>`).join('')}</div>`;
}
function addChip(ch) {
  if (S.chips.some(c => c.k === ch.k && c.api === ch.api)) return;
  S.chips.push(ch);
  S.recent = [ch, ...S.recent.filter(r => !(r.k === ch.k && r.api === ch.api))].slice(0, 6);
  S.q = ''; savePrefs(); render();
}

// ----- 조합 상세 -----
function openComp(id) {
  if (id !== S.compId) { S.level = 'early'; S.dtab = 'options'; S.boardPick = -1; S.embPick = null; S.customLv = null; }
  S.compId = id; S.listScroll = window.scrollY; S.screen = 'detail'; S.tab = 'comps';
  render(); window.scrollTo(0, 0);
}
function back() { S.screen = 'list'; render(); window.scrollTo(0, S.listScroll || 0); }
function detailHtml(c) {
  const tabs = [['options', '선택지 & 빠른 시작'], ['items', '유닛 & 아이템'], ['traits', '특성 & 통계'], ['pro', '프로 증강 & 팁'], ['counters', '카운터']];
  const pinned = S.pins.includes(c.id);
  const body = { items: tabItems, traits: tabTraits, pro: tabPro, counters: tabCounters }[S.dtab] || tabOptions;
  return `
    <div class="dhead">
      <button class="cbtn" data-act="back" aria-label="뒤로">‹</button>
      <span class="badge t-${c.tier}">${c.tier}</span>
      <div class="grow"><div class="title">${esc(c.name)}</div>
        <div class="tags"><span class="tag ac">${esc(levelling(c.lvl))}</span><span class="tag ${diffCls(c.diff)}">${diffLabel(c.diff)}</span>${c.situ ? '<span class="tag">상황별</span>' : ''}${c.heroAug && D.augs[c.heroAug] ? `<span class="tag">영웅 증강 · ${esc(D.augs[c.heroAug].n)}</span>` : ''}</div></div>
      <button class="pin ${pinned ? 'on' : ''}" data-act="pin" data-id="${c.id}" aria-label="고정">📌</button>
      ${c.code ? `<button class="code" data-act="copy" data-code="${esc(c.code)}">팀코드 복사</button>` : ''}
    </div>
    <div class="strip">
      <div><div class="v ${avgCls(c.avg)}">${f2(c.avg)}</div><div class="l">평균 등수</div></div>
      <div><div class="v">${f2(c.pick)}</div><div class="l">선택률</div></div>
      <div><div class="v">${pct(c.win)}</div><div class="l">승률</div></div>
      <div><div class="v">${pct(c.top4)}</div><div class="l">순방 확률</div></div>
    </div>
    <div class="tabs" role="tablist">${tabs.map(([k, n]) => `<button role="tab" aria-selected="${S.dtab === k}" data-act="dtab" data-v="${k}">${n}</button>`).join('')}</div>
    ${body(c)}`;
}
function optionRow(title, unitsHtml, big, small, on, bigCls, act) {
  return `<button class="opt ${on ? 'on' : ''}" ${act}><div class="grow">${title ? `<div class="ttl">${esc(title)}</div>` : ''}${unitsHtml}</div><div class="right"><div class="big ${bigCls || ''}">${big}</div><div class="sm">${small}</div></div></button>`;
}
function tabOptions(c) {
  const stars = starSet(c);
  const lvls = numKeys(c.options);
  const tabs = [['early', '초반', null], ...lvls.map(L => [String(L), `레벨 ${L}`, c._final[L] ? pct0(c._final[L].pct) : null]), ['custom', '✦ 사용자 지정', null]];
  let boardUnits = c.units, left = '';
  if (S.level === 'early') {
    const ks = numKeys(c.early);
    if (!ks.length) left = '<div class="note">초반 데이터가 없습니다.</div>';
    ks.forEach((k, idx) => {
      const best = c.early[k]?.[0]; if (!best) return;
      const on = S.boardPick === idx;
      if (on) boardUnits = best.u;
      left += optionRow(`레벨 ${k}`, unitsRow(best.u, { stars, size: 30 }), pct(best.win), '라운드 승률', on, '', `data-act="boardPick" data-i="${idx}"`);
    });
    if (ks.length) left += '<div class="note">레벨별로 가장 많이 쓰인 초반 구성입니다. 누르면 보드에 배치가 표시됩니다.</div>';
  } else if (S.level === 'custom') {
    const r = customView(c, stars, boardUnits); left = r.html; boardUnits = r.boardUnits;
  } else {
    const L = Number(S.level);
    let os = (c.options[L] || []).filter(o => o.n >= 10); if (!os.length) os = c.options[L] || [];
    if (!os.length) left = '<div class="note">이 레벨의 데이터가 없습니다.</div>';
    os.slice(0, 8).forEach((o, i) => {
      const on = S.boardPick === i || (S.boardPick < 0 && i === 0);
      if (on) boardUnits = o.u.map(ix => D.uL[ix] || '');
      left += optionRow(optTraits(o), unitsRow(o.u.map(ix => D.uL[ix] || ''), { stars, size: 30 }), f2(o.avg), `${fmtN(o.n)}판`, on, avgCls(o.avg), `data-act="boardPick" data-i="${i}"`);
    });
  }
  // 오른쪽(좁으면 위): 배치 · 프로 증강 · 레벨업 · 초밥집
  const proAugs = [];
  for (const p of c.pro || []) for (const t of p.tiers || []) for (const a of t.a || []) if (D.augs[a] && !proAugs.includes(a)) proAugs.push(a);
  const side = `<div class="side">
    <div class="card"><h4>배치</h4>${boardEl(boardUnits, c.pos, stars)}</div>
    ${proAugs.length ? `<div class="card"><h4>추천 증강 (프로)</h4><div class="flow">${proAugs.slice(0, 8).map(a => augChip(a)).join('')}</div></div>` : ''}
    ${c.levelUp?.length ? `<div class="card"><h4>레벨업: ${esc(levelling(c.lvl))}</h4><div class="lvrow">${c.levelUp.map(l => `<div><div class="l">레벨 ${l.lv}</div><div class="at">${esc(l.at)}</div><div class="rr">${c.rerolls?.[l.lv] != null ? '↻' + (c.rerolls[l.lv] >= 10 ? Math.round(c.rerolls[l.lv]) : c.rerolls[l.lv].toFixed(1)) : ' '}</div></div>`).join('')}</div><div class="note">↻ = 그 레벨에서 평균 리롤 횟수</div></div>` : ''}
    ${c.carousel?.length ? `<div class="card"><h4>초밥집 우선순위</h4><div class="units">${c.carousel.map(p => `<div class="unit" style="--us:30px">${ic('i', p.i)}<div class="lbl">×${Math.max(1, Math.round(p.p))}</div></div>`).join('')}</div></div>` : ''}
  </div>`;
  return `<div class="lvtabs" role="tablist">${tabs.map(([k, big, sm]) => `<button role="tab" aria-selected="${S.level === k}" data-act="level" data-v="${k}"><span class="big">${big}</span>${sm ? `<span class="sm">${sm}</span>` : ''}</button>`).join('')}</div>
    <div class="optgrid"><div class="card" style="padding:6px">${left}</div>${side}</div>`;
}
function customView(c, stars, boardUnits) {
  const embl = (c.embl || []).filter(e => e.t && D.traits[e.t]);
  const lvls = numKeys(c.options);
  if (S.customLv == null || !c.options[S.customLv]) S.customLv = lvls.includes(8) ? 8 : (lvls[lvls.length - 1] ?? null);
  let h = '<div class="hint" style="padding:4px 4px 0">상징(+1 특성)을 고르면 그 상징을 낀 변형만 보입니다.</div>';
  h += `<div class="chips" style="padding:4px">${embl.map(e => `<button class="emb ${S.embPick === e.t ? 'on' : ''}" data-act="emb" data-v="${esc(e.t)}">${ic('t', e.t)}<span class="n">${esc(D.traits[e.t].n)}</span><span class="a ${avgCls(e.avg)}">${f2(e.avg)}</span><span class="p">${pct(e.p)}</span></button>`).join('') || '<span class="note">이 조합에 상징 데이터가 없습니다.</span>'}</div>`;
  h += `<div class="lvsel" style="padding:4px 4px 8px">${lvls.map(L => `<button class="${S.customLv === L ? 'on' : ''}" data-act="customLv" data-v="${L}">레벨 ${L}</button>`).join('')}</div>`;
  const os = c.options[S.customLv] || [];
  const pick = S.embPick;
  let res = os.filter(o => o.n >= 10 && (!pick || (o.e || []).some(ix => (D.tL[ix] || '').toLowerCase() === pick.toLowerCase())));
  res.sort((a, b) => a.avg - b.avg);
  const holders = pick ? (embl.find(e => e.t === pick)?.u || []).map(s => s.u) : [];
  if (!res.length) h += `<div class="note">${pick ? '이 레벨에서 이 상징을 쓴 변형이 충분하지 않습니다. 다른 레벨을 골라 보세요.' : '이 레벨의 데이터가 없습니다.'}</div>`;
  res.slice(0, 8).forEach((o, i) => {
    const on = S.boardPick === i || (S.boardPick < 0 && i === 0);
    const us = o.u.map(ix => D.uL[ix] || '');
    if (on) boardUnits = us;
    const badges = {}; if (pick) { const holder = holders.find(hu => us.includes(hu)); if (holder) badges[holder] = pick; }
    h += optionRow(optTraits(o), unitsRow(us, { stars, size: 30, badges }), f2(o.avg), `${fmtN(o.n)}판`, on, avgCls(o.avg), `data-act="boardPick" data-i="${i}"`);
  });
  return { html: h, boardUnits };
}
function augChip(a) {
  const au = D.augs[a]; if (!au) return '';
  return `<span class="aug r-${au.r}">${ic('a', a, 'r-' + au.r)}<span>${esc(au.n)}</span></span>`;
}
function tabItems(c) {
  const stars = starSet(c);
  const keys = [...c.units, ...Object.keys(c.builds || {}).filter(k => !c.units.includes(k))].filter(k => c.builds?.[k]?.length);
  const bn = Math.max(1, c.bn || c.n);
  let h = `<div class="card"><h3>유닛별 아이템</h3><div class="hint">숫자 = 평균 등수 · 사용 비율</div>`;
  for (const u of keys) {
    const bs = c.builds[u].slice(0, 3);
    h += `<div class="build">${unitEl(u, { size: 36, stars: stars.has(u) })}<div class="grow" style="display:flex;flex-wrap:wrap;gap:4px 14px">${bs.map(b => `<div class="row" style="gap:6px"><div class="its">${b.i.map(i => ic('i', i, '')).join('')}</div><div class="col" style="line-height:1.1"><span class="b ${avgCls(b.avg)}">${f2(b.avg)}</span><span class="xs faint">${pct0(b.n / bn)}</span></div></div>`).join('')}</div></div>`;
  }
  h += '</div>';
  if (c.topItems?.length) h += `<div class="card"><h3>핵심 아이템</h3><div class="hint">위: 게임당 개수 · 아래: 평균 등수</div><div class="units">${c.topItems.map(p => `<div class="unit" style="--us:34px">${ic('i', p.i)}<div class="lbl">×${p.p.toFixed(1)}</div><div class="sub ${avgCls(p.avg)}">${f2(p.avg)}</div></div>`).join('')}</div></div>`;
  if (c.carousel?.length) h += `<div class="card"><h3>초밥집 우선순위</h3><div class="hint">×개수 = 필요한 재료 수</div><div class="units">${c.carousel.map(p => `<div class="unit" style="--us:32px">${ic('i', p.i)}<div class="lbl">×${Math.max(1, Math.round(p.p))}</div></div>`).join('')}</div></div>`;
  if (c.alts?.length) h += `<div class="card"><h3>대체 기물</h3><div class="hint">위: 채용률 · 아래: 평균 등수</div>${unitsRow(c.alts.map(a => a.u), { size: 34, labels: Object.fromEntries(c.alts.map(a => [a.u, pct0(a.p)])), subs: Object.fromEntries(c.alts.map(a => [a.u, f2(a.avg)])), subCls: Object.fromEntries(c.alts.map(a => [a.u, avgCls(a.avg)])) })}</div>`;
  return h;
}
function tabTraits(c) {
  let h = `<div class="card"><h3>특성 단계별 평균 등수</h3><div class="hint">괄호 = 비율</div>`;
  for (const ts of c.traitStats || []) {
    const t = D.traits[ts.t]; if (!t) continue;
    const total = ts.lv.reduce((s, l) => s + l.n, 0) || 1;
    h += `<div class="trow">${ic('t', ts.t)}<div class="tn">${esc(t.n)}</div><div class="lv">${ts.lv.map(l => `<span class="${avgCls(l.avg)}">${l.l === 0 ? '미활성' : l.l <= t.bp.length ? t.bp[l.l - 1] + '명' : l.l + '단계'} ${f2(l.avg)} <span class="faint">(${Math.round(100 * l.n / total)}%)</span></span>`).join('')}</div></div>`;
  }
  h += '</div>';
  if (c.unitStats?.length) h += `<div class="card"><h3>유닛 등장률 · 평균 등수</h3>${unitsRow(c.unitStats.map(s => s.u), { size: 32, labels: Object.fromEntries(c.unitStats.map(s => [s.u, pct0(s.p)])), subs: Object.fromEntries(c.unitStats.map(s => [s.u, f2(s.avg)])), subCls: Object.fromEntries(c.unitStats.map(s => [s.u, avgCls(s.avg)])) })}</div>`;
  if (c.finalLevels?.length) h += `<div class="card"><h3>최종 레벨 분포</h3><div class="flow">${c.finalLevels.map(f => `<div class="cell"><div class="b small">Lv${f.lv}  ${pct0(f.pct)}</div><div class="xs ${avgCls(f.avg)}">평균 ${f2(f.avg)}</div></div>`).join('')}</div></div>`;
  return h;
}
function tabPro(c) {
  if (!c.pro?.length) return '<div class="card"><h3>프로 증강 & 팁</h3><div class="note">이 조합에 연결된 프로 추천이 없습니다.</div></div>';
  return c.pro.map(p => `<div class="card"><h3>${esc(p.title || '프로 추천')}</h3>${p.by ? `<div class="hint">by ${esc(p.by)}</div>` : ''}
    <div class="small b muted" style="margin:4px 0">프로 추천 증강</div>
    ${(p.tiers || []).length ? (p.tiers || []).map(t => `<div class="tierrow" style="margin-bottom:6px"><span class="badge sm t-${esc(t.l)}">${esc(t.l)}</span><div class="flow">${(t.a || []).map(a => augChip(a)).join('') || '<span class="note">없음</span>'}</div></div>`).join('') : '<div class="note">추천 증강 없음</div>'}
    <div class="small b muted" style="margin:8px 0 0">프로 팁</div>
    <pre class="notes">${p.notes ? esc(p.notes) : '<span class="faint">팁 없음</span>'}</pre></div>`).join('');
}
function tabCounters(c) {
  let h = `<div class="card"><h3>이 덱을 힘들게 하는 조합</h3><div class="hint">같은 로비에 있으면 이 덱의 평균 등수가 나빠집니다. 누르면 이동합니다.</div>`;
  const rows = (c.counters || []).map(k => ({ cc: D.byId[k.id], d: k.d })).filter(r => r.cc);
  if (!rows.length) h += '<div class="note">카운터 데이터가 없습니다.</div>';
  for (const r of rows) h += `<button class="ctr" data-act="open" data-id="${r.cc.id}"><span class="badge sm t-${r.cc.tier}">${r.cc.tier}</span><div class="grow"><div class="b small">${esc(r.cc.name)}</div>${unitsRow(r.cc.units.slice(0, 9), { size: 24, line: true })}</div><div class="b ${r.d > 0 ? 'bad' : 'good'}">${r.d >= 0 ? '+' : ''}${f2(r.d)}등</div></button>`;
  return h + '</div>';
}

// ----- 콜라보 -----
function collabListHtml() {
  let h = '<div class="info">게임마다 콜라보 유닛 묶음 하나가 정해집니다. 내 게임의 콜라보 유닛을 찾아 누르세요.</div>';
  D.collab.forEach((cb, i) => {
    h += `<button class="collab" data-act="collab" data-i="${i}"><div class="row" style="align-items:flex-start"><span class="badge t-${cb.tier}">${cb.tier}</span><div class="grow"><div class="b">콜라보 ${i + 1}</div><div class="xs muted">활성 시 등장 ${pct(cb.f)} · ${fmtN(cb.n)}판</div></div><div class="right"><div class="b ${avgCls(cb.avg)}" style="font-size:1.15rem">${f2(cb.avg)}</div>${cb.bp?.[0] ? `<div class="xs muted">순방 ${pct0(cb.bp[0].top4)}</div>` : ''}</div></div>
      <div style="margin-top:8px">${unitsRow(cb.u, { size: 40, line: true })}</div></button>`;
  });
  return h;
}
function collabDetailHtml(cb) {
  const i = S.collabIdx, t4 = cb.bp?.[0]?.top4;
  const cset = new Set(cb.u);
  const lv = cb.lv || [];
  if (S.collabLv < 0 || !lv.some(l => l.l === S.collabLv)) S.collabLv = lv.length ? lv[Math.min(1, lv.length - 1)].l : -1;
  const sel = lv.find(l => l.l === S.collabLv);
  return `
    <div class="dhead"><button class="cbtn" data-act="back" aria-label="뒤로">‹</button><span class="badge t-${cb.tier}">${cb.tier}</span><div class="grow"><div class="title">콜라보 ${i + 1}</div><div class="xs muted">${esc(cb.name)}</div></div></div>
    <div class="strip" style="grid-template-columns:repeat(3,1fr)"><div><div class="v ${avgCls(cb.avg)}">${f2(cb.avg)}</div><div class="l">평균 등수</div></div><div><div class="v">${t4 != null ? pct0(t4) : '-'}</div><div class="l">순방 확률</div></div><div><div class="v">${pct(cb.f)}</div><div class="l">활성 비율</div></div></div>
    <div class="card"><h3>콜라보 유닛</h3><div class="hint">이 묶음의 유닛이 콜라보 특성을 얻음</div>${unitsRow(cb.u, { size: 40, collab: cset })}</div>
    <div class="card"><h3>몇 명 모아야 할까</h3>${(cb.bp || []).map(b => `<div class="bp"><span class="b grow">${b.m}명 이상</span><span class="muted small">평균</span><span class="b ${avgCls(b.avg)}">${f2(b.avg)}</span><span class="muted small">순방 ${pct0(b.top4)}</span><span class="faint small">${pct(b.f)}</span></div>`).join('') || '<div class="note">데이터 없음</div>'}</div>
    ${lv.length ? `<div class="card"><h3>레벨별 대표 구성</h3><div class="hint">숫자 = 그 레벨에서 쓰는 비율</div><div class="chips" style="margin-bottom:8px">${lv.map(l => `<button class="pickcard ${l.l === S.collabLv ? 'on' : ''}" data-act="collabLv" data-v="${l.l}"><span class="b small">Lv ${l.l}</span><span class="a">평균 ${f2(l.avg)}</span></button>`).join('')}</div>
      ${sel ? unitsRow(sel.b.map(x => x.u), { size: 36, collab: cset, labels: Object.fromEntries(sel.b.map(x => [x.u, pct0(x.f)])) }) + `<div class="note">파란 테두리 = 콜라보 유닛 · ${fmtN(sel.n)}판 기준</div>` : ''}</div>` : ''}
    ${cb.play?.length ? `<div class="card"><h3>함께 많이 쓰는 유닛</h3><div class="hint">위: 채용률 · 아래: 평균 등수</div>${unitsRow(cb.play.map(p => p.u), { size: 34, collab: new Set(cb.play.filter(p => p.c === 1).map(p => p.u)), labels: Object.fromEntries(cb.play.map(p => [p.u, pct0(p.f)])), subs: Object.fromEntries(cb.play.map(p => [p.u, f2(p.avg)])), subCls: Object.fromEntries(cb.play.map(p => [p.u, avgCls(p.avg)])) })}</div>` : ''}`;
}

// ----- 아이템 티어 -----
function itemsHtml() {
  const cats = [['all', '전체'], ['craft', '완성'], ['radiant', '찬란'], ['artifact', '유물'], ['emblem', '상징'], ['support', '서포트'], ['component', '재료'], ['etc', '기타']];
  return `<div class="search"><input id="itemQ" type="search" autocomplete="off" placeholder="아이템 이름 검색 (초성 OK)" value="${esc(S.itemQ)}" aria-label="아이템 검색"></div>
    <div class="chips" style="margin-bottom:6px">${cats.map(([k, n]) => `<button class="chip" aria-pressed="${S.itemCat === k}" data-act="itemCat" data-v="${k}">${n}</button>`).join('')}</div>
    <div class="info">평균 등수 순 · 등급은 종류별 순위 (상위 15% S) · ${esc(D.meta.rank)} 최근 ${D.meta.days}일</div>
    <div id="tierbody">${itemsBody()}</div>`;
}
function itemsBody() {
  const list = D.itemTier.filter(t => (S.itemCat === 'all' || t.c === S.itemCat) && D.items[t.i] && nameMatch(D.items[t.i].n, S.itemQ)).sort((a, b) => a.avg - b.avg);
  if (!list.length) return '<div class="empty">조건에 맞는 아이템이 없습니다.</div>';
  return `<div class="card">${list.map((t, i) => `<div class="irow"><span class="rank">${i + 1}</span>${ic('i', t.i)}<div class="grow"><div class="nm">${esc(D.items[t.i].n)}</div><div class="s2">순방 ${pct0(t.top4)} · 1등 ${pct0(t.win)} · 사용 ${pct(t.f)}</div></div><div class="units">${(t.u || []).slice(0, 4).map(u => ic('u', u, 'c' + (D.units[u]?.c || 0))).join('')}</div><div class="right"><div class="b ${avgCls(t.avg)}" style="font-size:1.05rem">${f2(t.avg)}</div><span class="badge sm t-${t.t}">${t.t}</span></div></div>`).join('')}</div>`;
}

// ----- 증강 티어 -----
function augsHtml() {
  const rar = [['all', '전체 등급'], ['silver', '실버'], ['gold', '골드'], ['prismatic', '프리즘']];
  const rnd = [['all', '전체 라운드'], ['2-1', '2-1'], ['3-2', '3-2'], ['4-2', '4-2']];
  const tg = [['all', '전체 유형'], ['combat', '전투'], ['econ', '경제'], ['items', '아이템'], ['scaling', '성장'], ['trait', '특성']];
  const chips = (arr, key, act) => arr.map(([k, n]) => `<button class="chip" aria-pressed="${S[key] === k}" data-act="${act}" data-v="${k}">${n}</button>`).join('');
  return `<div class="search"><input id="augQ" type="search" autocomplete="off" placeholder="증강 이름 검색 (초성 OK)" value="${esc(S.augQ)}" aria-label="증강 검색"></div>
    <div class="chips" style="margin-bottom:6px">${chips(rar, 'augRar', 'augRar')}<span class="sep"></span>${chips(rnd, 'augRound', 'augRound')}</div>
    <div class="chips" style="margin-bottom:6px">${chips(tg, 'augTag', 'augTag')}</div>
    <div class="info">MetaTFT 전문가 선정 티어 · 테두리 색: 파랑 실버 / 금색 골드 / 보라 프리즘</div>
    <div id="tierbody">${augsBody()}</div>`;
}
function augsBody() {
  const by = { S: [], A: [], B: [], C: [], D: [] }; let n = 0;
  for (const a of D.augTier) {
    if (S.augRar !== 'all' && a.r !== S.augRar) continue;
    if (S.augRound !== 'all' && !(a.rd || []).includes(S.augRound)) continue;
    if (S.augTag !== 'all' && !(a.g || []).includes(S.augTag)) continue;
    const da = D.augs[a.a]; if (!da || !nameMatch(da.n, S.augQ)) continue;
    if (by[a.t]) { by[a.t].push(a); n++; }
  }
  if (!n) return '<div class="empty">조건에 맞는 증강이 없습니다.</div>';
  return Object.entries(by).filter(([, l]) => l.length).map(([t, l]) => `<div class="card tierrow"><span class="badge t-${t}">${t}</span><div class="flow grow">${l.map(a => `<span class="aug r-${a.r}">${ic('a', a.a, 'r-' + a.r)}<span>${esc(D.augs[a.a].n)}</span>${a.g?.length ? `<span class="tg">${tagName(a.g[0])}${a.rd?.length ? ' · ' + a.rd.join('/') : ''}</span>` : ''}</span>`).join('')}</div></div>`).join('');
}

// ----- 설정 -----
function settingsHtml() {
  const seg = (key, arr) => `<div class="seg">${arr.map(([v, n]) => `<button class="${String(S[key]) === String(v) ? 'on' : ''}" data-act="set" data-k="${key}" data-v="${v}">${n}</button>`).join('')}</div>`;
  return `<div class="sheet-bg" data-act="settings"></div><div class="sheet" role="dialog" aria-label="설정">
    <h2>설정</h2>
    <div class="set"><span>테마</span>${seg('theme', [['auto', '시스템'], ['dark', '다크'], ['light', '화이트']])}</div>
    <div class="set"><span>글자 크기</span>${seg('scale', [['0.9', '작게'], ['1', '보통'], ['1.15', '크게']])}</div>
    <div class="set"><span>고정한 조합 ${S.pins.length}개</span><button class="chip" data-act="clearpins">모두 해제</button></div>
    <div class="set col" style="align-items:flex-start;gap:4px"><span class="b">데이터</span><span class="small muted">세트 ${esc(D.meta.set)} · 패치 ${esc(D.meta.patch)} · ${esc(D.meta.date)} 갱신 · ${esc(D.meta.rank)} 최근 ${D.meta.days}일 · ${fmtN(D.meta.games)}판</span>
      <span class="xs faint">출처: MetaTFT 집계를 <a href="https://github.com/freeworldtft/freeworld-tft" target="_blank" rel="noopener">FreeWorld TFT</a>(안드로이드 오버레이 앱)의 data 브랜치에서 가져와 재구성. 개인 용도이며 Riot Games·MetaTFT와 무관합니다.</span></div>
    <div class="set"><span class="small muted">iPhone Duo·iPad에서는 이 페이지를 Safari로 열고 롤토체스와 분할 화면(Split View·Slide Over)으로 나란히 두면 됩니다.</span></div>
    <div style="text-align:right;margin-top:8px"><button class="chip on" data-act="settings">닫기</button></div></div>`;
}
function isDark() {
  const t = document.documentElement.getAttribute('data-theme');
  if (t) return t === 'dark';
  return window.matchMedia('(prefers-color-scheme: dark)').matches;
}
function applyTheme() {
  const root = document.documentElement;
  if (S.theme === 'auto') { if (hostTheme) root.setAttribute('data-theme', hostTheme); else root.removeAttribute('data-theme'); }
  else root.setAttribute('data-theme', S.theme);
  root.style.setProperty('--scale', String(S.scale || 1));
}
let toastT = 0;
function toast(msg) {
  let el = $('#toast'); if (!el) { el = document.createElement('div'); el.id = 'toast'; el.className = 'toast'; document.body.appendChild(el); }
  el.textContent = msg; el.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(() => { el.style.display = 'none'; }, 2200);
}
function copyCode(code) {
  const done = () => toast('팀 코드를 복사했습니다. 게임 팀 플래너에 붙여넣으세요.');
  const fail = () => { toast('복사가 막혀 있습니다. 코드: ' + code); };
  if (navigator.clipboard?.writeText) navigator.clipboard.writeText(code).then(done).catch(() => legacyCopy(code) ? done() : fail());
  else legacyCopy(code) ? done() : fail();
}
function legacyCopy(text) {
  try { const ta = document.createElement('textarea'); ta.value = text; ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch (e) { return false; }
}

// ---------- 이벤트 ----------
function setTab(tab) {
  S.tab = tab; S.screen = 'list';
  if (location.hash !== '#' + tab) { try { history.replaceState(null, '', '#' + tab); } catch (e) { location.hash = tab; } }
  render(); window.scrollTo(0, 0);
}
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!e.target.closest('.search') && $('#sugs')) $('#sugs').innerHTML = '';
  if (!el) return;
  const act = el.dataset.act, v = el.dataset.v;
  switch (act) {
    case 'tab': setTab(el.dataset.tab); break;
    case 'theme': S.theme = isDark() ? 'light' : 'dark'; savePrefs(); render(); break;
    case 'settings': S.settings = !S.settings; render(); break;
    case 'set': S[el.dataset.k] = el.dataset.k === 'scale' ? Number(v) : v; savePrefs(); render(); break;
    case 'clearpins': S.pins = []; savePrefs(); render(); break;
    case 'open': e.stopPropagation(); openComp(el.dataset.id); break;
    case 'pin': { e.stopPropagation(); const id = el.dataset.id; const on = !S.pins.includes(id); S.pins = on ? [...S.pins, id] : S.pins.filter(p => p !== id); savePrefs(); toast(on ? '상단에 고정했습니다' : '고정을 풀었습니다'); render(); break; }
    case 'back': back(); break;
    case 'copy': copyCode(el.dataset.code); break;
    case 'dtab': S.dtab = v; S.boardPick = -1; render(); break;
    case 'level': S.level = v; S.boardPick = -1; render(); break;
    case 'boardPick': S.boardPick = Number(el.dataset.i); render(); break;
    case 'emb': S.embPick = S.embPick === v ? null : v; S.boardPick = -1; render(); break;
    case 'customLv': S.customLv = Number(v); S.boardPick = -1; render(); break;
    case 'filt': S.filt = v; savePrefs(); render(); break;
    case 'situ': S.situ = !S.situ; savePrefs(); render(); break;
    case 'rmchip': S.chips.splice(Number(el.dataset.i), 1); savePrefs(); render(); break;
    case 'clearchips': S.chips = []; savePrefs(); render(); break;
    case 'clearq': S.q = ''; render(); $('#q')?.focus(); break;
    case 'pick': addChip({ k: el.dataset.k, api: el.dataset.api, name: el.dataset.name }); break;
    case 'recent': addChip(S.recent[Number(el.dataset.i)]); break;
    case 'collab': S.collabIdx = Number(el.dataset.i); S.collabLv = -1; S.listScroll = window.scrollY; S.screen = 'collab'; render(); window.scrollTo(0, 0); break;
    case 'collabLv': S.collabLv = Number(v); render(); break;
    case 'itemCat': S.itemCat = v; savePrefs(); render(); break;
    case 'augRar': S.augRar = v; savePrefs(); render(); break;
    case 'augRound': S.augRound = v; savePrefs(); render(); break;
    case 'augTag': S.augTag = v; savePrefs(); render(); break;
  }
});
document.addEventListener('keydown', e => {
  if (e.key === 'Enter' && e.target.id === 'q') { const q = e.target.value.trim(); if (!q) return; const hit = D.dict.find(d => d.name.replace(/\s/g, '') === q.replace(/\s/g, '')); addChip(hit ? { k: hit.k, api: hit.api, name: hit.name } : { k: '사용자 지정', api: q, name: q }); }
  if (e.key === 'Enter' && (e.target.matches('.comp') || e.target.matches('.collab'))) e.target.click();
  if (e.key === 'Escape') { if ($('#sugs')) $('#sugs').innerHTML = ''; if (S.settings) { S.settings = false; render(); } }
});
document.addEventListener('input', e => {
  if (e.target.id === 'q') { S.q = e.target.value; suggest(S.q); }
  if (e.target.id === 'itemQ') { S.itemQ = e.target.value; $('#tierbody').innerHTML = itemsBody(); }
  if (e.target.id === 'augQ') { S.augQ = e.target.value; $('#tierbody').innerHTML = augsBody(); }
});
document.addEventListener('change', e => { if (e.target.id === 'sort') { S.sort = e.target.value; savePrefs(); $('#list').innerHTML = listHtml(); } });
window.addEventListener('hashchange', () => { const t = location.hash.slice(1); if (['comps', 'collab', 'items', 'augs'].includes(t) && t !== S.tab) { S.tab = t; S.screen = 'list'; render(); } });
window.matchMedia('(prefers-color-scheme: dark)').addEventListener?.('change', () => { if (S.theme === 'auto') render(); });

// ---------- 시작 ----------
async function start(saved) {
  hostTheme = document.documentElement.getAttribute('data-theme');
  loadPrefs();
  if (saved && typeof saved === 'object') Object.assign(S, saved);
  S.settings = false;
  const t = location.hash.slice(1); if (['comps', 'collab', 'items', 'augs'].includes(t)) S.tab = t;
  try { await loadData(); } catch (e) { $('#app').innerHTML = `<div class="loading">데이터를 불러오지 못했습니다.<br><span class="xs">${esc(e.message)}</span><br><br><button class="chip on" onclick="location.reload()">다시 시도</button></div>`; return; }
  window.claude?.hot?.snapshot?.(() => { const o = {}; for (const k of Object.keys(S)) if (k !== 'settings') o[k] = S[k]; return o; });
  render();
}
if (window.claude?.hot?.ready) window.claude.hot.ready(start); else start(window.claude?.hot?.data ?? {});
