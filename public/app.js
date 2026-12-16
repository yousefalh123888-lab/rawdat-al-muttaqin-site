(function () {
  'use strict';

  const { surahs, reciters, talaawat, audioCount: totalAudio, fullMushafs: fullCount, radios = [], iconic = [], mixed = [], classic = [], pdfs = [], surahPages = {} } = window.QURAN_DATA;
  const ADHKAR = window.ADHKAR;
  const I18N = window.I18N;
  const surahByNum = new Map(surahs.map(s => [s.n, s]));
  const reciterById = new Map(reciters.map(r => [r.id, r]));

  /* ---------- Storage & i18n ---------- */
  const store = {
    get(key, def) {
      try { const v = localStorage.getItem(key); return v == null ? def : JSON.parse(v); } catch (_) { return def; }
    },
    set(key, val) { try { localStorage.setItem(key, JSON.stringify(val)); } catch (_) {} },
    del(key) { try { localStorage.removeItem(key); } catch (_) {} },
  };

  const LANGS = [
    ['ar', 'العربية'], ['en', 'English'], ['fr', 'Français'], ['es', 'Español'],
    ['tr', 'Türkçe'], ['ur', 'اردو'], ['id', 'Bahasa Indonesia'], ['ms', 'Bahasa Melayu'],
  ];

  let lang = store.get('qura_lang', 'ar');
  if (!I18N[lang]) lang = 'ar';

  function t(key, vars) {
    const dict = I18N[lang] || I18N.ar;
    let s = dict[key] != null ? dict[key] : (I18N.ar[key] != null ? I18N.ar[key] : key);
    if (vars) for (const k in vars) s = s.replace('{' + k + '}', vars[k]);
    return s;
  }

  const AR_DIGITS = '٠١٢٣٤٥٦٧٨٩';
  const arDigits = n => String(n).replace(/\d/g, d => AR_DIGITS[d]);
  const num = n => (lang === 'ar' || lang === 'ur') ? arDigits(n) : String(n);
  const pad3 = n => String(n).padStart(3, '0');
  function parseRanges(s) {
    const out = [];
    if (!s) return out;
    for (const part of String(s).split(',')) {
      if (!part) continue;
      const i = part.indexOf('-');
      if (i > 0) {
        const a = +part.slice(0, i), b = +part.slice(i + 1);
        for (let n = a; n <= b; n++) if (surahByNum.has(n)) out.push(n);
      } else if (surahByNum.has(+part)) out.push(+part);
    }
    return out;
  }
  const recLabel = rec => {
    let lbl = rec.n + (rec.s ? ' - ' + rec.s : '');
    if (rec.s === 'المصحف مع الترجمة' && rec.b && rec.b.includes('mushaf-with-translation')) {
      const seg = rec.b.split('/').filter(Boolean).pop() || '';
      if (seg === 'mushaf-with-translation') return lbl; // default, no language label
      let lang = seg.replace(/^quranenc-/, '').trim();
      if (lang) {
        // keep only the language part, drop organisation suffixes
        lang = lang.split('-')[0];
        lang = lang.charAt(0).toUpperCase() + lang.slice(1);
        // map a few common slugs to nicer names
        const map = { chinese: 'Chinese', dutch: 'Dutch', tagalog: 'Tagalog', portuguese: 'Portuguese', persian: 'Persian', english: 'English', french: 'French', spanish: 'Spanish', turkish: 'Turkish', russian: 'Russian', german: 'German', kurdish: 'Kurdish', korean: 'Korean', hungarian: 'Hungarian', greek: 'Greek', bosnian: 'Bosnian', portuguese: 'Portuguese', urdu: 'Urdu', albanian: 'Albanian', amazigh: 'Amazigh', hindi: 'Hindi' };
        if (map[lang.toLowerCase()]) lang = map[lang.toLowerCase()];
        lbl += ' (' + lang + ')';
      }
    }
    return lbl;
  };
  for (const r of reciters) {
    let anyFull = false;
    for (const rec of r.recs) {
      rec._surahs = parseRanges(rec.l).concat(Object.keys(rec.x || {}).map(Number)).filter(n => surahByNum.has(n)).sort((a, b) => a - b);
      rec._set = new Set(rec._surahs);
      rec._label = recLabel(rec);
      if (rec._surahs.length === 114) anyFull = true;
    }
    r._full = anyFull;
    r._main = r.recs[0];
    r._hay = r.name + ' ' + r.recs.map(rec => rec._label).join(' ');
  }
  const reciterSurahs = r => r._main._surahs;
  function surahFiles(rec, n) {
    const x = rec.x && rec.x[n];
    if (Array.isArray(x)) return x;
    if (typeof x === 'string') return [x];
    return [pad3(n) + '.mp3'];
  }
  const fileUrl = (rec, file) => /^https?:/i.test(file) ? file : rec.b + file;
  function recTracks(rec) {
    if (rec._tracks) return rec._tracks;
    const tracks = [];
    for (const n of rec._surahs) {
      const files = surahFiles(rec, n);
      files.forEach((f, i) => tracks.push({ rec, n, i, total: files.length, url: fileUrl(rec, f) }));
    }
    rec._tracks = tracks;
    return tracks;
  }
  function findTrack(r, ri, n, i) {
    const rec = r && r.recs[ri];
    if (!rec || !rec._set.has(n)) return null;
    const files = surahFiles(rec, n);
    const f = files[i];
    if (!f) return null;
    return { rec, n, i, total: files.length, url: fileUrl(rec, f) };
  }
  function reciterSub(r) {
    return r._main._label + (r.recs.length > 1 ? ' · ' + num(r.recs.length) + ' ' + t('stTalaawat') : '');
  }
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const typeLabel = s => s.type === 'مكية' ? t('meccan') : t('medinan');

  const ICON = {
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M6 5h4v14H6zm8 0h4v14h-4z"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>',
    check: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 4.5-5"/></svg>',
    repeat: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/></svg>',
    repeatOne: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m17 2 4 4-4 4"/><path d="M3 11v-1a4 4 0 0 1 4-4h14"/><path d="m7 22-4-4 4-4"/><path d="M21 13v1a4 4 0 0 1-4 4H3"/><path d="M11 10h1v4"/></svg>',
    user: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/></svg>',
    heart: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s-7.5-4.6-10-9.3C.3 8.2 2.4 4.5 6 4.5c2.1 0 3.7 1.1 4.6 2.7.9-1.6 2.5-2.7 4.6-2.7 3.6 0 5.7 3.7 4 7.2C19.5 16.4 12 21 12 21z"/></svg>',
    radio: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="2"/><path d="M16.2 7.8a6 6 0 0 1 0 8.4M7.8 16.2a6 6 0 0 1 0-8.4M19 5a10 10 0 0 1 0 14M5 19A10 10 0 0 1 5 5"/></svg>',
    list: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M4 6h16M4 12h16M4 18h10"/></svg>',
    wa: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm0 18.2c-1.6 0-3.1-.4-4.4-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2zm4.6-6.1c-.3-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1-.2.3-.6.8-.8 1-.1.2-.3.2-.5.1-1.5-.7-2.5-1.3-3.5-3-.3-.5.3-.5.8-1.5.1-.2 0-.4 0-.5s-.6-1.4-.8-1.9c-.2-.5-.4-.4-.6-.4h-.5c-.2 0-.5.1-.7.3-.2.3-.9.9-.9 2.2s.9 2.5 1.1 2.7c.1.2 1.8 2.8 4.4 3.9 1.6.7 2.3.8 3.1.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.2-.2-.4-.3z"/></svg>',
    link: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10 13a5 5 0 0 0 7.1 0l2-2a5 5 0 0 0-7.1-7.1l-1 1"/><path d="M14 11a5 5 0 0 0-7.1 0l-2 2a5 5 0 0 0 7.1 7.1l1-1"/></svg>',
  };

  const app = document.getElementById('app');
  const audio = document.getElementById('audio');
  const player = document.getElementById('player');
  const pAvatar = document.getElementById('pAvatar');
  const pTitle = document.getElementById('pTitle');
  const pReciter = document.getElementById('pReciter');
  const pCur = document.getElementById('pCur');
  const pDur = document.getElementById('pDur');
  const seek = document.getElementById('seek');
  const btnPlay = document.getElementById('btnPlay');
  const btnPrev = document.getElementById('btnPrev');
  const btnNext = document.getElementById('btnNext');
  const btnRepeat = document.getElementById('btnRepeat');
  const btnSpeed = document.getElementById('btnSpeed');
  const btnDl = document.getElementById('btnDl');
  const btnClose = document.getElementById('btnClose');
  const btnFwd = document.getElementById('btnFwd');
  const btnBack = document.getElementById('btnBack');
  const btnShuffle = document.getElementById('btnShuffle');
  const btnAuto = document.getElementById('btnAuto');
  const btnAdd = document.getElementById('btnAdd');
  const btnFav = document.getElementById('btnFav');
  const btnShare = document.getElementById('btnShare');
  const btnQueue = document.getElementById('btnQueue');
  const btnReport = document.getElementById('btnReport');
  const vol = document.getElementById('vol');
  const queuePanel = document.getElementById('queuePanel');
  const toastEl = document.getElementById('toast');
  const loginModal = document.getElementById('loginModal');
  const accountBtn = document.getElementById('accountBtn');
  const pickerBtn = document.getElementById('pickerBtn');
  const langBtn = document.getElementById('langBtn');

  const state = { playing: null, shuffle: false, autoplay: true }; // playing: { reciter, rec, track }
  const isCurTrack = (r, rec, n, i) => {
    const p = state.playing;
    return !!p && p.reciter.id === r.id && p.rec === rec && p.track.n === n && p.track.i === i;
  };
  let repeatMode = 'off';
  let speed = 1;
  let volume = store.get('qura_vol', 100);
  if (typeof volume !== 'number' || volume < 0 || volume > 100) volume = 100;
  audio.volume = volume / 100;
  const SPEEDS = [0.75, 1, 1.25, 1.5, 2];
  let ramadanTimer = null;
  let adhkarCat = 'morning';
  const dhikrState = {};

  /* ---------- Featured ---------- */
  const FEATURED_NAMES = [
    'ماهر المعيقلي', 'سعد الغامدي', 'مشاري راشد العفاسي',
    'ياسر الدوسري', 'عبدالباسط عبدالصمد', 'محمد صديق المنشاوي', 'محمود خليل الحصري',
    'مصطفى إسماعيل', 'محمود علي البنا', 'إدريس أبكر', 'محمد أيوب',
    'أحمد بن علي العجمي', 'خالد الجليل', 'فارس عباد', 'ناصر القطامي',
    'علي جابر', 'بندر بليلة', 'صلاح بو خاطر', 'عبدالله بصفر',
  ];
  const squash = s => s.replace(/\s+/g, '');
  const norm = s => String(s || '').toLowerCase()
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[إأآ]/g, 'ا')
    .replace(/ة/g, 'ه')
    .replace(/ى/g, 'ي')
    .replace(/\s+/g, ' ').trim();
  const matchHay = (hay, q) => {
    const qn = norm(q);
    if (!qn) return true;
    const hn = norm(hay);
    return qn.split(/\s+/).every(w => hn.includes(w));
  };

  function getFeatured() {
    const picked = [];
    const seen = new Set();
    const full = reciters.filter(r => r._full);
    for (const name of FEATURED_NAMES) {
      const key = squash(name);
      const r = full.find(x => squash(x.name).includes(key) && !seen.has(x.id));
      if (r) { picked.push(r); seen.add(r.id); }
      if (picked.length >= 14) break;
    }
    for (const r of full) {
      if (picked.length >= 14) break;
      if (!seen.has(r.id)) { picked.push(r); seen.add(r.id); }
    }
    return picked;
  }

  /* ---------- Helpers ---------- */
  let toastTimer = null;
  function toast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  function shareBtns(text) {
    const tx = esc(text);
    return `<span class="share-btns"><button class="share-btn wa" type="button" data-wa="${tx}" title="${esc(t('shareVia'))}">${ICON.wa}<span>${esc(t('shareWa'))}</span></button><button class="share-btn cp" type="button" data-copy="${tx}" title="${esc(t('shareCopy'))}">${ICON.link}<span>${esc(t('shareCopy'))}</span></button></span>`;
  }

  function brand() { return (lang === 'ar' || lang === 'ur') ? 'روضة المتقين' : 'Rawdat Al-Muttaqin'; }
  function setTitle(suffix) {
    document.title = suffix ? `${suffix} | ${brand()}` : t('titleHome');
  }

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return num(String(m).padStart(2, '0') + ':' + String(s).padStart(2, '0'));
  }

  function avatarHTML(r, cls) {
    const extra = cls ? ' ' + cls : '';
    if (r.img) {
      return `<span class="avatar${extra}"><img src="${esc(r.img)}" alt="${esc(r.name)}"></span>`;
    }
    return `<span class="avatar${extra}" style="--h:150">۞</span>`;
  }

  /* ---------- User (optional, local) ---------- */
  const getUser = () => store.get('qura_user', null);

  function updateAccountBtn() {
    const user = getUser();
    if (user) {
      accountBtn.innerHTML = `<span class="acct-avatar">${esc(user.name.charAt(0))}</span><span class="acct-name">${esc(user.name)}</span>`;
      accountBtn.title = t('account');
    } else {
      accountBtn.innerHTML = `${ICON.user}<span>${esc(t('login'))}</span>`;
      accountBtn.title = t('login');
    }
  }

  function openLogin() {
    document.getElementById('loginName').value = '';
    document.getElementById('loginEmail').value = '';
    loginModal.hidden = false;
    setTimeout(() => { try { document.getElementById('loginName').focus(); } catch (_) {} }, 60);
  }

  function closeLogin() { loginModal.hidden = true; }

  /* ---------- Favorites ---------- */
  const getFavs = () => store.get('qura_favs', []);

  function isFav(id) { return getFavs().includes(id); }

  function toggleFav(id) {
    const favs = getFavs();
    const i = favs.indexOf(id);
    if (i === -1) favs.push(id); else favs.splice(i, 1);
    store.set('qura_favs', favs);
    return i === -1;
  }

  /* ---------- Header dropdowns ---------- */
  const MENUS = {
    listen: [
      ['mReciters', '/reciters'], ['mRadio', '/radio'], ['mPopular', '/popular'],
      ['mIconic', '/iconic'], ['mClassic', '/classic'], ['mMixed', '/mixed-mushaf'],
      ['mTranslation', '/translation'], ['mReadListen', '/read-listen'], ['mQiraat', '/qiraat'],
      ['mTajweedLessons', '/tajweed-lessons'], ['mQiraatLessons', '/qiraat-lessons'],
    ],
    read: [
      ['mMushafReader', '/mushaf-reader'], ['mMoallam', '/moaallam'], ['mReadListen', '/read-listen'],
      ['mTafsir', '/tafsir'], ['mRuqyah', '/ruqyah'], ['mTajweed', '/tajweed'],
      ['navSurahs', '/surahs'], ['mDownloadMushaf', '/download-mushaf'],
    ],
    hifz: [
      ['mMemorize', '/memorize'], ['mHadr', '/hadr'], ['mKhatmah', '/khatmah'],
    ],
  };

  function buildNavMenus() {
    for (const key of Object.keys(MENUS)) {
      const drop = document.getElementById('menu-' + key);
      if (!drop) continue;
      drop.innerHTML = MENUS[key].map(([k, href]) => `<a href="${href}" data-link>${esc(t(k))}</a>`).join('');
    }
  }

  function hideMenus() {
    document.getElementById('pickerMenu').hidden = true;
    document.getElementById('langMenu').hidden = true;
    document.querySelectorAll('.nav-drop').forEach(d => { d.hidden = true; });
    document.querySelectorAll('.nav-btn').forEach(b => b.classList.remove('open'));
  }

  function buildPickerMenu() {
    const m = document.getElementById('pickerMenu');
    const feat = getFeatured();
    m.innerHTML = `
      <div class="dropdown-search"><input id="pickerSearch" type="search" placeholder="${esc(t('searchReciter'))}" autocomplete="off"></div>
      <div class="dropdown-list" id="pickerList"></div>
      <a class="dropdown-all" href="/reciters" data-link>${esc(t('allReciters'))}</a>`;
    const input = m.querySelector('#pickerSearch');
    const list = m.querySelector('#pickerList');
    function draw(q) {
      const query = (q || '').trim();
      const src = query ? reciters.filter(r => matchHay(r._hay, query)).slice(0, 30) : feat;
      list.innerHTML = src.length
        ? src.map(r => `<a class="pick-item" href="/r/${r.id}" data-link>${avatarHTML(r, 'sm')}<span><strong>${esc(r.name)}</strong><small>${esc(reciterSub(r))}</small></span><span class="badge">${num(reciterSurahs(r).length)}</span></a>`).join('')
        : `<div class="result-empty">${esc(t('noReciter'))}</div>`;
    }
    draw('');
    input.addEventListener('input', e => draw(e.target.value));
  }

  function buildLangMenu() {
    const m = document.getElementById('langMenu');
    m.innerHTML = LANGS.map(([code, label]) =>
      `<button class="lang-item${code === lang ? ' on' : ''}" type="button" data-lang="${code}">${esc(label)}<small>${code.toUpperCase()}</small></button>`
    ).join('');
  }

  function applyLang() {
    document.documentElement.lang = lang;
    document.documentElement.dir = (lang === 'ar' || lang === 'ur') ? 'rtl' : 'ltr';
    document.getElementById('langLabel').textContent = lang.toUpperCase();
    const bn = document.getElementById('brandName');
    if (bn) bn.textContent = brand();
    document.querySelectorAll('[data-i18n]').forEach(el => { el.textContent = t(el.dataset.i18n); });
    buildLangMenu();
    buildNavMenus();
    updateAccountBtn();
    buildPickerMenu();
    updatePlayIcon();
    updateSpeedUI();
    updateRepeatUI();
    updateShuffleUI();
    updateAutoUI();
    if (state.playing) updatePlayer();
  }

  /* ---------- Cards ---------- */
  function pillHTML(r) {
    return `<a class="reciter-pill" href="/r/${r.id}" data-link>
      ${avatarHTML(r)}
      <strong>${esc(r.name)}</strong>
      <small>${esc(reciterSub(r))}</small>
    </a>`;
  }

  function cardHTML(r) {
    const n = reciterSurahs(r).length;
    return `<a class="reciter-card" href="/r/${r.id}" data-link>
      ${avatarHTML(r)}
      <span class="reciter-info">
        <strong>${esc(r.name)}</strong>
        <small>${esc(reciterSub(r))}</small>
      </span>
      <span class="badge">${num(n)} ${esc(t('surahsWord'))}</span>
    </a>`;
  }

  function surahCardHTML(s) {
    return `<a class="surah-card" href="/s/${s.n}" data-link>
      <span class="surah-num">${num(s.n)}</span>
      <span class="surah-card-info">
        <strong>${esc(s.name)}</strong>
        <small>${num(s.ayahs)} ${esc(t('ayahWord'))} · ${esc(typeLabel(s))}</small>
      </span>
    </a>`;
  }

  /* ---------- Ramadan countdown ---------- */
  function ramadanInfo() {
    try {
      const fmt = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { day: 'numeric', month: 'numeric' });
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const m0 = parseInt(fmt.formatToParts(today).find(p => p.type === 'month').value, 10);
      if (m0 === 9) return { inRamadan: true };
      for (let i = 1; i < 400; i++) {
        const d = new Date(today);
        d.setDate(today.getDate() + i);
        const parts = fmt.formatToParts(d);
        const m = parseInt(parts.find(p => p.type === 'month').value, 10);
        const day = parseInt(parts.find(p => p.type === 'day').value, 10);
        if (m === 9 && day === 1) return { start: d.getTime() };
      }
    } catch (_) { /* fall through */ }
    const fallback = new Date(2027, 1, 8);
    fallback.setHours(0, 0, 0, 0);
    if (fallback.getTime() > Date.now()) return { start: fallback.getTime() };
    return {};
  }

  function startRamadan() {
    const el = document.getElementById('ramadan');
    if (!el) return;
    const info = ramadanInfo();
    if (info.inRamadan) {
      el.innerHTML = `<span class="ramadan-title">${esc(t('ramadanKareem'))}</span>`;
      return;
    }
    if (!info.start) { el.hidden = true; return; }
    const tick = () => {
      let diff = info.start - Date.now();
      if (diff < 0) diff = 0;
      const d = Math.floor(diff / 86400000);
      const h = Math.floor(diff / 3600000) % 24;
      const m = Math.floor(diff / 60000) % 60;
      const s = Math.floor(diff / 1000) % 60;
      const map = { d, h, m, s };
      el.querySelectorAll('[data-cd]').forEach(b => {
        b.querySelector('strong').textContent = num(String(map[b.dataset.cd]).padStart(2, '0'));
      });
    };
    tick();
    ramadanTimer = setInterval(tick, 1000);
  }

  /* ---------- Home ---------- */
  function renderHome() {
    setTitle('');
    const featured = getFeatured();
    app.innerHTML = `
      <section class="hero">
        <div class="hero-bg"></div>
        <div class="hero-content">
          <p class="hero-pill">${esc(t('heroPill'))}</p>
          <h1>${esc(brand())}</h1>
          <p class="hero-sub">${esc(t('heroSub'))}</p>
          <div class="ramadan" id="ramadan">
            <span class="ramadan-title">🌙 ${esc(t('ramadanTitle'))}</span>
            <span class="cd" data-cd="d"><strong>--</strong><small>${esc(t('unitDay'))}</small></span>
            <span class="cd" data-cd="h"><strong>--</strong><small>${esc(t('unitHour'))}</small></span>
            <span class="cd" data-cd="m"><strong>--</strong><small>${esc(t('unitMin'))}</small></span>
            <span class="cd" data-cd="s"><strong>--</strong><small>${esc(t('unitSec'))}</small></span>
          </div>
          <div class="hero-search">
            <div class="search">
              ${ICON.search}
              <input id="heroSearch" type="search" placeholder="${esc(t('searchHero'))}" autocomplete="off" aria-label="${esc(t('searchHero'))}">
            </div>
            <div id="heroResults" class="search-results" hidden></div>
          </div>
          <div class="hero-actions">
            <a class="btn btn-gold" href="/reciters" data-link>${esc(t('btnListen'))}</a>
            <a class="btn btn-outline" href="/surahs" data-link>${esc(t('btnBrowse'))}</a>
          </div>
          <div class="stats">
            <div class="stat"><strong>${num(reciters.length)}</strong><span>${esc(t('stReciters'))}</span></div>
            <div class="stat"><strong>${num(talaawat || reciters.length)}</strong><span>${esc(t('stTalaawat'))}</span></div>
            <div class="stat"><strong>${num(totalAudio)}</strong><span>${esc(t('stAudio'))}</span></div>
            <div class="stat"><strong>${num(fullCount)}</strong><span>${esc(t('stMushaf'))}</span></div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="section-head">
          <div>
            <h2>${esc(t('secReciters'))}</h2>
            <p class="section-sub">${esc(t('secRecitersSub'))}</p>
          </div>
          <a class="link-all" href="/reciters" data-link>${esc(t('viewAll'))} ←</a>
        </div>
        <div class="reciter-row">${featured.map(pillHTML).join('')}</div>
      </section>

      <section class="section">
        <div class="section-head">
          <div>
            <h2>${esc(t('secSurahs'))}</h2>
            <p class="section-sub">${esc(t('secSurahsSub'))}</p>
          </div>
          <a class="link-all" href="/surahs" data-link>${esc(t('viewAll'))} ←</a>
        </div>
        <div class="surah-grid">${surahs.slice(0, 12).map(surahCardHTML).join('')}</div>
      </section>

      <section class="section" id="about">
        <div class="about">
          <div>
            <h2>${esc(t('aboutTitle'))}</h2>
            <p>${esc(t('aboutText', { n: num(reciters.length) }))}</p>
          </div>
          <ul class="features">
            <li>${ICON.check} ${esc(t('feat1'))}</li>
            <li>${ICON.check} ${esc(t('feat2'))}</li>
            <li>${ICON.check} ${esc(t('feat3'))}</li>
            <li>${ICON.check} ${esc(t('feat4'))}</li>
          </ul>
        </div>
      </section>`;

    const input = document.getElementById('heroSearch');
    const results = document.getElementById('heroResults');

    function drawResults(q) {
      const query = q.trim();
      if (!query) { results.hidden = true; results.innerHTML = ''; return; }
      const recs = reciters.filter(r => matchHay(r._hay, query)).slice(0, 6);
      const surs = surahs.filter(s => matchHay(s.name, query) || String(s.n) === query.trim()).slice(0, 6);
      let html = '';
      if (recs.length) {
        html += `<div class="results-label">${esc(t('resultsReciters'))}</div>` + recs.map(r =>
          `<a class="result-item" href="/r/${r.id}" data-link>${avatarHTML(r, 'sm')}<span><strong>${esc(r.name)}</strong><small>${esc(reciterSub(r))}</small></span></a>`
        ).join('');
      }
      if (surs.length) {
        html += `<div class="results-label">${esc(t('resultsSurahs'))}</div>` + surs.map(s =>
          `<a class="result-item" href="/s/${s.n}" data-link><span class="surah-num sm">${num(s.n)}</span><span><strong>${esc(t('surahPrefix'))}${esc(s.name)}</strong><small>${num(s.ayahs)} ${esc(t('ayahWord'))} · ${esc(typeLabel(s))}</small></span></a>`
        ).join('');
      }
      if (!html) html = `<div class="result-empty">${esc(t('noResults'))}</div>`;
      results.innerHTML = html;
      results.hidden = false;
    }

    input.addEventListener('input', e => drawResults(e.target.value));
    input.addEventListener('keydown', e => {
      if (e.key === 'Enter') {
        const q = input.value.trim();
        if (q) navigate('/reciters?q=' + encodeURIComponent(q));
      } else if (e.key === 'Escape') results.hidden = true;
    });

    startRamadan();
  }

  /* ---------- Reciters page ---------- */
  function renderReciters(initialQ) {
    setTitle(t('titleReciters'));
    app.innerHTML = `
      <div class="page-head">
        <div>
          <h1>${esc(t('navReciters'))}</h1>
          <p class="section-sub" id="recCount"></p>
        </div>
      </div>
      <div class="toolbar">
        <div class="search small">
          ${ICON.search}
          <input id="recSearch" type="search" placeholder="${esc(t('searchReciter'))}" autocomplete="off" value="${esc(initialQ || '')}">
        </div>
        <button id="fullOnly" class="chip" type="button">${esc(t('fullOnly'))}</button>
      </div>
      <div id="recGrid" class="reciter-grid"></div>`;

    const grid = document.getElementById('recGrid');
    const count = document.getElementById('recCount');
    const input = document.getElementById('recSearch');
    const chip = document.getElementById('fullOnly');
    let fullOnly = false;
    let limit = 48;

    function draw() {
      const q = input.value.trim();
      let list = q ? reciters.filter(r => matchHay(r._hay, q)) : reciters.slice().sort((a, b) => (b.l || 0) - (a.l || 0));
      if (fullOnly) list = list.filter(r => r._full);
      count.textContent = t('reciterCount', { n: num(list.length) });
      if (!list.length) { grid.innerHTML = `<div class="empty">${esc(t('noReciter'))}</div>`; return; }
      grid.innerHTML = list.slice(0, limit).map(cardHTML).join('') +
        (list.length > limit ? `<div class="load-more-wrap"><button class="btn btn-outline btn-sm" id="recMore" type="button">${esc(t('showMore'))} (${num(list.length - limit)})</button></div>` : '');
    }

    grid.addEventListener('click', e => { if (e.target.closest('#recMore')) { limit += 48; draw(); } });
    input.addEventListener('input', () => { limit = 48; draw(); });
    chip.addEventListener('click', () => { fullOnly = !fullOnly; chip.classList.toggle('on', fullOnly); limit = 48; draw(); });
    draw();
  }

  /* ---------- Surahs page ---------- */
  function renderSurahs() {
    setTitle(t('titleSurahs'));
    app.innerHTML = `
      <div class="page-head">
        <div>
          <h1>${esc(t('secSurahs'))}</h1>
          <p class="section-sub" id="surahCount"></p>
        </div>
      </div>
      <div class="toolbar">
        <div class="search small">
          ${ICON.search}
          <input id="surahSearch" type="search" placeholder="${esc(t('searchSurah'))}" autocomplete="off">
        </div>
      </div>
      <div id="surahGrid" class="surah-grid"></div>`;

    const grid = document.getElementById('surahGrid');
    const count = document.getElementById('surahCount');
    const input = document.getElementById('surahSearch');

    function draw() {
      const q = input.value.trim();
      const list = q ? surahs.filter(s => matchHay(s.name, q) || String(s.n) === q.trim()) : surahs;
      count.textContent = t('surahCount', { n: num(list.length) });
      grid.innerHTML = list.length ? list.map(surahCardHTML).join('') : `<div class="empty">${esc(t('noSurah'))}</div>`;
    }

    input.addEventListener('input', draw);
    draw();
  }

  /* ---------- Reciter page ---------- */
  function surahRowHTML(r, ri, rec, tr) {
    const s = surahByNum.get(tr.n);
    const active = isCurTrack(r, rec, tr.n, tr.i);
    const part = tr.total > 1 ? ` (${esc(t('partWord'))} ${num(tr.i + 1)}/${num(tr.total)})` : '';
    return `<div class="surah-row${active ? ' active' : ''}" data-n="${tr.n}">
      <span class="surah-num">${num(tr.n)}</span>
      <span class="surah-info">
        <strong>${esc(s.name)}${part}</strong>
        <small>${num(s.ayahs)} ${esc(t('ayahWord'))} · ${esc(typeLabel(s))}</small>
      </span>
      <span class="surah-actions">
        <button class="icon-btn play-btn" data-play="${tr.n}" data-reciter="${r.id}" data-rec="${ri}" data-part="${tr.i}" title="${esc(t('listenTip'))}" aria-label="${esc(t('listenTip'))}">${ICON.play}</button>
        <button class="icon-btn dl-btn" data-download="${tr.n}" data-reciter="${r.id}" data-rec="${ri}" data-part="${tr.i}" title="${esc(t('downloadTip'))}" aria-label="${esc(t('downloadTip'))}">${ICON.download}</button>
      </span>
    </div>`;
  }

  function renderReciter(r, recIdx) {
    setTitle(r.name);
    const fav = isFav(r.id);
    let ri = Math.min(Math.max(recIdx || 0, 0), r.recs.length - 1);
    app.innerHTML = `
      <a class="back" href="/reciters" data-link>→ ${esc(t('allReciters'))}</a>
      <section class="reciter-head">
        ${avatarHTML(r, 'lg')}
        <div>
          <h1>${esc(r.name)}</h1>
          <p id="recSub">${esc(reciterSub(r))}</p>
        </div>
        <button id="favBtn" class="fav-btn${fav ? ' on' : ''}" type="button">${ICON.heart}<span>${esc(fav ? t('favRemove') : t('favAdd'))}</span></button>
      </section>
      <div class="chips-row rec-tabs" id="recTabs">${r.recs.length > 1 ? r.recs.map((rec, i) =>
        `<button class="chip${i === ri ? ' on' : ''}" type="button" data-rectab="${i}">${esc(rec._label)} <b>${num(rec._surahs.length)}</b></button>`).join('') : ''}</div>
      <div class="search small">
        ${ICON.search}
        <input id="surahSearch" type="search" placeholder="${esc(t('searchSurah'))}" autocomplete="off">
      </div>
      <div id="surahList" class="surah-list"></div>`;

    const listEl = document.getElementById('surahList');
    const input = document.getElementById('surahSearch');
    const tabs = document.getElementById('recTabs');

    function draw() {
      const rec = r.recs[ri];
      const q = input.value.trim();
      const tracks = recTracks(rec).filter(tr => {
        if (!q) return true;
        const s = surahByNum.get(tr.n);
        return s.name.includes(q) || String(tr.n) === q;
      });
      listEl.innerHTML = tracks.length ? tracks.map(tr => surahRowHTML(r, ri, rec, tr)).join('') : `<div class="empty">${esc(t('noSurah'))}</div>`;
    }

    input.addEventListener('input', draw);
    tabs.addEventListener('click', e => {
      const b = e.target.closest('[data-rectab]');
      if (!b) return;
      ri = +b.dataset.rectab;
      tabs.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === b));
      draw();
    });
    draw();
    highlightRows();

    const favBtn = document.getElementById('favBtn');
    favBtn.addEventListener('click', () => {
      const added = toggleFav(r.id);
      favBtn.classList.toggle('on', added);
      favBtn.querySelector('span').textContent = added ? t('favRemove') : t('favAdd');
    });
  }

  /* ---------- Surah page ---------- */
  function reciterRowHTML(r, ri, rec, tr) {
    const part = tr.total > 1 ? ` <em>(${esc(t('partWord'))} ${num(tr.i + 1)}/${num(tr.total)})</em>` : '';
    return `<div class="reciter-row-item">
      ${avatarHTML(r, 'sm')}
      <span class="reciter-info">
        <strong>${esc(r.name)}${part}</strong>
        <small>${esc(rec._label)}</small>
      </span>
      <span class="surah-actions">
        <button class="icon-btn play-btn" data-play="${tr.n}" data-reciter="${r.id}" data-rec="${ri}" data-part="${tr.i}" title="${esc(t('listenTip'))}" aria-label="${esc(t('listenTip'))}">${ICON.play}</button>
        <button class="icon-btn dl-btn" data-download="${tr.n}" data-reciter="${r.id}" data-rec="${ri}" data-part="${tr.i}" title="${esc(t('downloadTip'))}" aria-label="${esc(t('downloadTip'))}">${ICON.download}</button>
      </span>
    </div>`;
  }

  function renderSurah(n) {
    const s = surahByNum.get(n);
    setTitle(t('surahPrefix') + s.name);
    const entries = [];
    const reciterIds = new Set();
    for (const r of reciters) {
      r.recs.forEach((rec, ri) => {
        if (!rec._set.has(n)) return;
        reciterIds.add(r.id);
        const files = surahFiles(rec, n);
        files.forEach((f, i) => entries.push({ r, ri, rec, n, i, total: files.length, url: fileUrl(rec, f) }));
      });
    }
    app.innerHTML = `
      <a class="back" href="/surahs" data-link>→ ${esc(t('allSurahs'))}</a>
      <section class="surah-head">
        <span class="surah-num lg">${num(s.n)}</span>
        <div>
          <h1>${esc(t('surahPrefix'))}${esc(s.name)}</h1>
          <p>${num(s.ayahs)} ${esc(t('ayahWord'))} · ${esc(typeLabel(s))} · ${num(reciterIds.size)} ${esc(t('reciterWord'))} · ${num(entries.length)} ${esc(t('stTalaawat'))}</p>
        </div>
      </section>
      <div class="search small">
        ${ICON.search}
        <input id="recSearch" type="search" placeholder="${esc(t('searchReciter'))}" autocomplete="off">
      </div>
      <div id="recList" class="reciter-list"></div>`;

    const listEl = document.getElementById('recList');
    const input = document.getElementById('recSearch');
    let limit = 40;

    function draw() {
      const q = input.value.trim();
      const list = q ? entries.filter(e => matchHay(e.r._hay, q) || matchHay(e.rec._label, q)) : entries;
      if (!list.length) { listEl.innerHTML = `<div class="empty">${esc(t('noReciter'))}</div>`; return; }
      listEl.innerHTML = list.slice(0, limit).map(e => reciterRowHTML(e.r, e.ri, e.rec, e)).join('') +
        (list.length > limit ? `<div class="load-more-wrap"><button class="btn btn-outline btn-sm" id="recMore" type="button">${esc(t('showMore'))} (${num(list.length - limit)})</button></div>` : '');
    }

    listEl.addEventListener('click', e => { if (e.target.closest('#recMore')) { limit += 60; draw(); } });
    input.addEventListener('input', () => { limit = 40; draw(); });
    draw();
    highlightRows();
  }

  /* ---------- Adhkar page ---------- */
  function drawAdhkar() {
    const listEl = document.getElementById('adhkarList');
    if (!listEl) return;
    const cat = ADHKAR.find(c => c.id === adhkarCat) || ADHKAR[0];
    listEl.innerHTML = cat.items.map((it, i) => {
      const key = cat.id + ':' + i;
      const left = dhikrState[key] != null ? dhikrState[key] : it.c;
      const done = left <= 0;
      return `<article class="dhikr-card${done ? ' done' : ''}">
        <p class="dhikr-text">${esc(it.t)}</p>
        <div class="dhikr-foot">
          <span class="dhikr-rep">${esc(t('dhikrCount', { n: num(it.c) }))}</span>
          <button class="dhikr-btn${done ? ' done' : ''}" type="button" data-dhikr="${key}" ${done ? 'disabled' : ''}>${done ? esc(t('dhikrDone')) : esc(t('dhikrTap')) + ' · ' + num(left)}</button>
          ${shareBtns(it.t)}
        </div>
      </article>`;
    }).join('');
  }

  function renderAdhkar() {
    setTitle(t('titleAdhkar'));
    app.innerHTML = `
      <div class="page-head">
        <div>
          <h1>${esc(t('adhkarTitle'))}</h1>
          <p class="section-sub">${esc(t('adhkarSub'))}</p>
        </div>
        <a class="btn btn-outline btn-sm" href="/tasbih" data-link>${esc(t('goTasbih'))}</a>
      </div>
      <div class="chips-row">
        ${ADHKAR.map(c => `<button class="chip${c.id === adhkarCat ? ' on' : ''}" type="button" data-cat="${c.id}">${esc(t(c.key))}</button>`).join('')}
      </div>
      <div class="adhkar-list" id="adhkarList"></div>`;
    drawAdhkar();
  }

  /* ---------- Tasbih page ---------- */
  const RING_C = 2 * Math.PI * 96;

  function getTasbih() {
    const v = store.get('qura_tasbih', null);
    if (v && typeof v === 'object') {
      return { count: v.count || 0, total: v.total || 0, target: v.target == null ? 33 : v.target };
    }
    return { count: 0, total: 0, target: 33 };
  }

  function updateTasbihUI(tb) {
    const ring = document.getElementById('ringFg');
    if (!ring) return;
    const prog = tb.target ? Math.min(tb.count / tb.target, 1) : 0;
    ring.style.strokeDasharray = String(RING_C);
    ring.style.strokeDashoffset = String(RING_C * (1 - prog));
    document.getElementById('tasbihCount').textContent = num(tb.count);
    document.getElementById('tasbihTotal').textContent = num(tb.total);
  }

  function renderTasbih() {
    setTitle(t('titleTasbih'));
    const tb = getTasbih();
    app.innerHTML = `
      <div class="page-head">
        <div>
          <h1>${esc(t('tasbihTitle'))}</h1>
          <p class="section-sub">${esc(t('tasbihSub'))}</p>
        </div>
      </div>
      <div class="tasbih-card">
        <div class="tasbih-controls">
          <span class="tas-label">${esc(t('targetLabel'))}</span>
          <button class="chip${tb.target === 33 ? ' on' : ''}" type="button" data-target="33">${num(33)}</button>
          <button class="chip${tb.target === 99 ? ' on' : ''}" type="button" data-target="99">${num(99)}</button>
          <button class="chip${tb.target === 100 ? ' on' : ''}" type="button" data-target="100">${num(100)}</button>
          <button class="chip${tb.target === 0 ? ' on' : ''}" type="button" data-target="0">${esc(t('targetNone'))}</button>
          <button class="chip ghost" id="tasbihReset" type="button">${esc(t('resetLabel'))}</button>
        </div>
        <button class="tasbih-ring" id="tasbihRing" type="button" aria-label="${esc(t('tasbihTap'))}">
          <svg viewBox="0 0 220 220"><circle class="ring-bg" cx="110" cy="110" r="96"/><circle class="ring-fg" id="ringFg" cx="110" cy="110" r="96"/></svg>
          <span class="ring-center"><strong id="tasbihCount">${num(tb.count)}</strong><small>${esc(t('tasbihTap'))}</small></span>
        </button>
        <div class="tasbih-total">
          <span>${esc(t('totalLabel'))}: <strong id="tasbihTotal">${num(tb.total)}</strong></span>
          <span>${esc(t('targetLabel'))}: <strong>${tb.target ? num(tb.target) : esc(t('targetNone'))}</strong></span>
        </div>
      </div>`;
    updateTasbihUI(tb);

    const ring = document.getElementById('tasbihRing');
    ring.addEventListener('click', () => {
      const cur = getTasbih();
      cur.count += 1;
      cur.total += 1;
      if (cur.target && cur.count >= cur.target) {
        cur.count = 0;
        toast(t('targetDone'));
      }
      store.set('qura_tasbih', cur);
      updateTasbihUI(cur);
      if (navigator.vibrate) { try { navigator.vibrate(15); } catch (_) {} }
    });

    document.getElementById('tasbihReset').addEventListener('click', () => {
      const cur = getTasbih();
      cur.count = 0;
      cur.total = 0;
      store.set('qura_tasbih', cur);
      updateTasbihUI(cur);
    });

    app.querySelectorAll('[data-target]').forEach(btn => {
      btn.addEventListener('click', () => {
        const cur = getTasbih();
        cur.target = +btn.dataset.target;
        if (cur.target && cur.count >= cur.target) cur.count = 0;
        store.set('qura_tasbih', cur);
        renderTasbih();
      });
    });
  }

  /* ---------- Account page ---------- */
  function renderAccount() {
    setTitle(t('titleAccount'));
    const user = getUser();
    if (!user) {
      app.innerHTML = `
        <div class="page-head"><div><h1>${esc(t('accountTitle'))}</h1></div></div>
        <div class="empty-state">
          <p>${esc(t('loginSub'))}</p>
          <button class="btn btn-gold" id="openLoginBtn" type="button">${esc(t('login'))}</button>
        </div>`;
      document.getElementById('openLoginBtn').addEventListener('click', openLogin);
      return;
    }
    const favs = getFavs().map(id => reciterById.get(id)).filter(Boolean);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('accountTitle'))}</h1></div></div>
      <section class="account-card">
        <span class="avatar lg" style="--h:150">${esc(user.name.charAt(0))}</span>
        <div class="account-info">
          <h2>${esc(t('loggedWelcome', { name: user.name }))}</h2>
          <p>${esc(user.email || '')}</p>
          <p class="section-sub">${esc(t('loggedNote'))}</p>
          <button class="btn btn-outline btn-sm" id="logoutBtn" type="button">${esc(t('logout'))}</button>
        </div>
      </section>
      <section class="section">
        <div class="section-head"><div><h2>${esc(t('favorites'))}</h2></div></div>
        <div class="reciter-grid">${favs.length ? favs.map(cardHTML).join('') : `<div class="empty">${esc(t('favEmpty'))}</div>`}</div>
      </section>`;
    document.getElementById('logoutBtn').addEventListener('click', () => {
      store.del('qura_user');
      updateAccountBtn();
      render('/account');
    });
  }

  function renderAbout() {
    setTitle(t('aboutPageTitle'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('aboutPageTitle'))}</h1><p class="section-sub">${esc(t('aboutPageSub'))}</p></div></div>
      <section class="about"><div><h2>${esc(t('aboutTitle'))}</h2><p>${esc(t('aboutPageText'))}</p></div></section>`;
  }
  function renderContact() {
    setTitle(t('contactPageTitle'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('contactPageTitle'))}</h1><p class="section-sub">${esc(t('contactPageSub'))}</p></div></div>
      <section class="about"><div><h2>${esc(t('contactPageTitle'))}</h2><p>${esc(t('contactPageText'))}</p><p><a href="mailto:yousefalh123888@gmail.com">yousefalh123888@gmail.com</a></p></div></section>`;
  }
  function renderPrivacy() {
    setTitle(t('privacyPageTitle'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('privacyPageTitle'))}</h1><p class="section-sub">${esc(t('privacyPageSub'))}</p></div></div>
      <section class="about"><div><h2>${esc(t('privacyPageTitle'))}</h2><p>${esc(t('privacyPageText'))}</p></div></section>`;
  }

  /* ---------- Player ---------- */
  function trackTitle(tr) {
    if (tr.title) return tr.title + (tr.total > 1 ? ` (${t('partWord')} ${num(tr.i + 1)})` : '');
    const s = surahByNum.get(tr.n);
    return s ? t('surahPrefix') + s.name + (tr.total > 1 ? ` (${t('partWord')} ${num(tr.i + 1)})` : '') : '';
  }

  function updatePlayer() {
    const p = state.playing;
    if (!p) { player.classList.remove('show'); queuePanel.hidden = true; return; }
    const tr = p.track;
    if (tr.img) pAvatar.innerHTML = `<span class="avatar sm"><img src="${esc(tr.img)}" alt="${esc(p.reciter.name)}"></span>`;
    else pAvatar.innerHTML = avatarHTML(p.reciter, 'sm');
    pTitle.textContent = trackTitle(tr);
    pReciter.textContent = tr.sub || (p.reciter.name + ' · ' + p.rec._label);
    player.classList.add('show');
    updatePlayIcon();
    updateFavUI();
    if (!queuePanel.hidden) drawQueue();
  }

  function updateFavUI() {
    const p = state.playing;
    btnFav.classList.toggle('on', !!p && !!p.reciter.id && isFav(p.reciter.id));
  }

  function updatePlayIcon() {
    const paused = audio.paused || !state.playing;
    btnPlay.innerHTML = paused ? ICON.play : ICON.pause;
    btnPlay.title = paused ? 'تشغيل' : 'إيقاف';
    btnPlay.setAttribute('aria-label', paused ? 'تشغيل' : 'إيقاف');
  }

  function updateRepeatUI() {
    btnRepeat.classList.toggle('on', repeatMode !== 'off');
    btnRepeat.innerHTML = (repeatMode === 'one' ? ICON.repeatOne : ICON.repeat) + '<span>' + esc(t('repeatWord')) + '</span>';
  }

  function updateSpeedUI() {
    const b = btnSpeed.querySelector('b');
    if (b) b.textContent = num(String(speed)) + '×';
  }

  function updateShuffleUI() {
    btnShuffle.classList.toggle('on', state.shuffle);
  }

  function updateAutoUI() {
    btnAuto.classList.toggle('on', state.autoplay);
  }

  function highlightRows() {
    document.querySelectorAll('.surah-row').forEach(row => {
      const btn = row.querySelector('[data-reciter]');
      let active = false;
      if (state.playing && btn) {
        const rr = reciterById.get(+btn.dataset.reciter);
        const rec = rr && rr.recs[+btn.dataset.rec];
        active = !!rec && isCurTrack(rr, rec, +row.dataset.n, +(btn.dataset.part || 0));
      }
      row.classList.toggle('active', !!active);
    });
  }

  function setMediaSession(r, rec, tr) {
    if (!('mediaSession' in navigator)) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: trackTitle(tr),
        artist: tr.sub || (r.name + ' · ' + rec._label),
        album: brand(),
      });
      navigator.mediaSession.setActionHandler('play', () => audio.play());
      navigator.mediaSession.setActionHandler('pause', () => audio.pause());
      navigator.mediaSession.setActionHandler('previoustrack', prevSurah);
      navigator.mediaSession.setActionHandler('nexttrack', nextSurah);
      navigator.mediaSession.setActionHandler('seekbackward', () => seekBy(-10));
      navigator.mediaSession.setActionHandler('seekforward', () => seekBy(10));
    } catch (_) { /* ignore */ }
  }

  function seekBy(delta) {
    if (!state.playing) return;
    if (!isFinite(audio.duration)) return;
    audio.currentTime = Math.max(0, Math.min(audio.duration, audio.currentTime + delta));
  }

  function togglePlay(r, rec, tr) {
    if (!r || !rec || !tr) return;
    const p = state.playing;
    if (p && p.reciter.id === r.id && p.rec === rec && p.track.n === tr.n && p.track.i === tr.i) {
      if (audio.paused) audio.play().catch(onPlayError);
      else audio.pause();
      return;
    }
    state.playing = { reciter: r, rec, track: tr };
    audio.src = tr.url;
    audio.playbackRate = speed;
    audio.volume = volume / 100;
    audio.play().catch(onPlayError);
    updatePlayer();
    highlightRows();
    setMediaSession(r, rec, tr);
  }

  function onPlayError() {
    toast(t('toastError'));
    updatePlayIcon();
  }

  function stepSurah(dir) {
    const p = state.playing;
    if (!p) return;
    const list = recTracks(p.rec);
    if (!list.length) return;
    const idx = list.findIndex(t => t.n === p.track.n && t.i === p.track.i);
    let next;
    if (state.shuffle && list.length > 1) {
      let r = Math.floor(Math.random() * (list.length - 1));
      if (idx !== -1 && r >= idx) r++;
      next = list[r];
    } else {
      if (idx === -1) return;
      next = list[(idx + dir + list.length) % list.length];
    }
    togglePlay(p.reciter, p.rec, next);
  }

  function prevSurah() { stepSurah(-1); }
  function nextSurah() { stepSurah(1); }

  /* Custom (non-catalog) playback: radios, iconic clips, mixed mushafs */
  function playCustom(items, idx, meta) {
    const rec = {
      _label: meta.label || '', _surahs: [],
      _tracks: items.map((x, i) => ({ n: x.n || 0, i, total: 1, url: x.url, title: x.title, sub: x.sub, img: x.img, radio: !!x.radio })),
    };
    const r = { id: 0, name: meta.name || '', img: meta.img || null };
    togglePlay(r, rec, rec._tracks[idx]);
  }

  function drawQueue() {
    const p = state.playing;
    if (!p) { queuePanel.innerHTML = ''; return; }
    const list = recTracks(p.rec);
    queuePanel.innerHTML = `<div class="queue-head"><span>${esc(t('queueTitle'))}</span><span>${num(list.length)}</span></div>` +
      (list.length ? list.map((tr, i) => `<button class="queue-item${tr.n === p.track.n && tr.i === p.track.i ? ' on' : ''}" type="button" data-q="${i}">${esc(trackTitle(tr))}<small>${esc(tr.sub || p.reciter.name)}</small></button>`).join('') : `<div class="empty">${esc(t('queueEmpty'))}</div>`);
  }

  /* ---------- Download ---------- */
  async function downloadSurah(r, rec, tr, btn) {
    if (!r || !rec || !tr) return;
    if (tr.radio) { toast(t('liveStream')); return; }
    const s = surahByNum.get(tr.n);
    const name = s ? s.name : (tr.title || '');
    const url = tr.url;
    const part = tr.total > 1 ? ` - ${t('partWord')} ${tr.i + 1}` : '';
    const filename = `${tr.n ? pad3(tr.n) + ' - ' : ''}${name}${part} - ${r.name} - ${rec._label}.mp3`.replace(/[\\/:*?"<>|]/g, ' ');
    if (btn.classList.contains('loading')) return;
    btn.classList.add('loading');
    toast(t('toastDownloading', { name }));
    try {
      const res = await fetch(url);
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      const objUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = objUrl;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(objUrl), 15000);
      toast(t('toastDownloaded', { name }));
    } catch (err) {
      window.open(url, '_blank', 'noopener');
      toast(t('toastNewTab'));
    } finally {
      btn.classList.remove('loading');
    }
  }

  /* ---------- Extra pages (way2quran menus) ---------- */
  const absUrl = u => /^https?:/i.test(u) ? u : 'https://way2quran.com' + (u.charAt(0) === '/' ? '' : '/') + u;

  let quranTextPromise = null;
  function loadQuranText() {
    if (window.QURAN_TEXT) return Promise.resolve(window.QURAN_TEXT);
    if (!quranTextPromise) {
      quranTextPromise = new Promise((resolve, reject) => {
        const s = document.createElement('script');
        s.src = '/quran-text.js';
        s.onload = () => resolve(window.QURAN_TEXT);
        s.onerror = () => { quranTextPromise = null; reject(new Error('load')); };
        document.head.appendChild(s);
      });
    }
    return quranTextPromise;
  }

  function playSurahWith(r, n) {
    if (!r) return;
    const ri = r.recs.findIndex(rc => rc._set.has(n));
    if (ri === -1) { toast(t('noResults')); return; }
    const tr = findTrack(r, ri, n, 0);
    if (tr) togglePlay(r, r.recs[ri], tr);
  }

  function renderRadio() {
    setTitle(t('mRadio'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mRadio'))}</h1><p class="section-sub">${esc(t('radioSub'))}</p></div></div>
      <div class="toolbar"><div class="search small">${ICON.search}<input id="radioSearch" type="search" placeholder="${esc(t('searchRadio'))}" autocomplete="off"></div></div>
      <div id="radioList" class="reciter-list"></div>`;
    const listEl = document.getElementById('radioList');
    const input = document.getElementById('radioSearch');
    function cleanRadioName(x) {
      let n = String(x.n || '').replace(/\*+/g, '').replace(/-+/g, ' ').replace(/\s+/g, ' ').trim();
      if (/^(أذاعة|اذاعة)\s*$/.test(n)) return '';
      if (/قصص الأنبياء|صور من حياة/.test(n)) return '';
      return n || '';
    }
    const cleanRadios = radios.map((x, i) => ({ ...x, _clean: cleanRadioName(x), _idx: i })).filter(x => x._clean);
    // dedupe by cleaned name (keep first)
    const seenNames = new Set();
    const uniqueRadios = cleanRadios.filter(x => { if (seenNames.has(x._clean)) return false; seenNames.add(x._clean); return true; });
    function draw() {
      const q = input.value.trim();
      const list = q ? uniqueRadios.filter(x => matchHay(x._clean, q)) : uniqueRadios;
      listEl.innerHTML = list.length ? list.map(x => `<div class="reciter-row-item"><span class="rank">${ICON.radio || ''}</span><span class="reciter-info"><strong>${esc(x._clean)}</strong><small>${esc(t('liveStream'))}</small></span><span class="surah-actions"><button class="icon-btn play-btn" type="button" data-radio="${x._idx}" title="${esc(t('listenTip'))}">${ICON.play}</button></span></div>`).join('') : `<div class="empty">${esc(t('noResults'))}</div>`;
    }
    listEl.addEventListener('click', e => {
      const b = e.target.closest('[data-radio]');
      if (!b) return;
      const idx = +b.dataset.radio;
      playCustom(radios.map(x => ({ url: x.u, title: x.n, sub: t('liveStream'), radio: true })), idx, { name: t('mRadio'), label: t('liveStream') });
    });
    input.addEventListener('input', draw);
    draw();
  }

  function renderPopular() {
    setTitle(t('mPopular'));
    const list = reciters.slice().sort((a, b) => (b.l || 0) - (a.l || 0)).slice(0, 60);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mPopular'))}</h1><p class="section-sub">${esc(t('popularSub'))}</p></div></div>
      <div class="reciter-list">${list.map((r, i) => `<a class="reciter-row-item" href="/r/${r.id}" data-link><span class="rank">${num(i + 1)}</span>${avatarHTML(r, 'sm')}<span class="reciter-info"><strong>${esc(r.name)}</strong><small>${esc(reciterSub(r))}</small></span><span class="badge">${num(r.l || 0)} ${esc(t('listenWord'))}</span></a>`).join('')}</div>`;
  }

  function renderIconic() {
    setTitle(t('mIconic'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mIconic'))}</h1><p class="section-sub">${esc(t('iconicSub'))}</p></div></div>
      <div id="iconicList" class="reciter-list"></div>`;
    const listEl = document.getElementById('iconicList');
    listEl.innerHTML = iconic.length ? iconic.map((c, i) => `<div class="reciter-row-item"><span class="surah-num">${num(c.sn || i + 1)}</span><span class="reciter-info"><strong>${esc(c.t)}</strong><small>${esc(c.r)} · ${esc(c.ri)} · ${fmtTime(c.d)}</small></span><span class="surah-actions"><button class="icon-btn play-btn" type="button" data-clip="${i}" title="${esc(t('listenTip'))}">${ICON.play}</button></span></div>`).join('') : `<div class="empty">${esc(t('noResults'))}</div>`;
    listEl.addEventListener('click', e => {
      const b = e.target.closest('[data-clip]');
      if (!b) return;
      const idx = +b.dataset.clip;
      playCustom(iconic.map(x => ({ url: x.u, title: x.t, sub: x.r + ' · ' + x.ri, img: x.img ? absUrl(x.img) : '' })), idx, { name: t('mIconic'), label: t('mIconic') });
    });
  }

  function renderClassic() {
    setTitle(t('mClassic'));
    const list = classic.map(id => reciterById.get(id)).filter(Boolean);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mClassic'))}</h1><p class="section-sub">${esc(t('classicSub'))}</p></div></div>
      <div class="reciter-grid">${list.map(cardHTML).join('')}</div>`;
  }

  function renderMixed() {
    setTitle(t('mMixed'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mMixed'))}</h1><p class="section-sub">${esc(t('mixedSub'))}</p></div></div>
      <div class="mixed-grid">${mixed.map(m => `<a class="mixed-card" href="/mixed-mushaf/${esc(m.slug)}" data-link><img src="${esc(absUrl(m.img))}" alt="${esc(m.n)}" loading="lazy"><span class="mixed-info"><strong>${esc(m.n)}</strong><small>${esc(m.d)}</small><em>${num(m.c)} ${esc(t('reciterWord'))} · ${num(m.files.length)} ${esc(t('surahWord'))}</em></span></a>`).join('')}</div>`;
  }

  function renderMixedDetail(slug) {
    const m = mixed.find(x => x.slug === slug);
    if (!m) { renderHome(); return; }
    setTitle(m.n);
    app.innerHTML = `
      <a class="back" href="/mixed-mushaf" data-link>→ ${esc(t('mMixed'))}</a>
      <section class="reciter-head">
        <img class="mixed-cover" src="${esc(absUrl(m.img))}" alt="${esc(m.n)}">
        <div><h1>${esc(m.n)}</h1><p>${esc(m.d)}</p></div>
      </section>
      <div id="mixList" class="surah-list"></div>`;
    const listEl = document.getElementById('mixList');
    listEl.innerHTML = m.files.map(([sn, url], i) => {
      const s = surahByNum.get(sn);
      return `<div class="surah-row"><span class="surah-num">${num(sn)}</span><span class="surah-info"><strong>${esc(s ? s.name : '')}</strong><small>${s ? num(s.ayahs) + ' ' + esc(t('ayahWord')) + ' · ' + esc(typeLabel(s)) : ''}</small></span><span class="surah-actions"><button class="icon-btn play-btn" type="button" data-mix="${i}" title="${esc(t('listenTip'))}">${ICON.play}</button></span></div>`;
    }).join('');
    listEl.addEventListener('click', e => {
      const b = e.target.closest('[data-mix]');
      if (!b) return;
      const idx = +b.dataset.mix;
      playCustom(m.files.map(([sn, url]) => { const s = surahByNum.get(sn); return { url, title: t('surahPrefix') + (s ? s.name : ''), sub: m.n, n: sn }; }), idx, { name: m.n, img: absUrl(m.img), label: t('mMixed') });
    });
  }

  function renderStylePage(style, titleKey, subKey) {
    setTitle(t(titleKey));
    const items = [];
    for (const r of reciters) r.recs.forEach((rec, ri) => { if (rec.s === style) items.push({ r, rec, ri }); });
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t(titleKey))}</h1><p class="section-sub">${esc(t(subKey))}</p></div></div>
      <div id="styleList" class="reciter-list"></div>`;
    const listEl = document.getElementById('styleList');
    listEl.innerHTML = items.length ? items.map(({ r, rec, ri }) => `<div class="reciter-row-item">${avatarHTML(r, 'sm')}<span class="reciter-info"><strong>${esc(r.name)}</strong><small>${esc(rec._label)} · ${num(rec._surahs.length)} ${esc(t('surahWord'))}</small></span><span class="surah-actions"><button class="icon-btn play-btn" type="button" data-style-play="${r.id}:${ri}" title="${esc(t('listenTip'))}">${ICON.play}</button><a class="icon-btn" href="/r/${r.id}?rec=${ri}" data-link title="${esc(t('openReciter'))}">${ICON.list || ICON.play}</a></span></div>`).join('') : `<div class="empty">${esc(t('noResults'))}</div>`;
    listEl.addEventListener('click', e => {
      const b = e.target.closest('[data-style-play]');
      if (!b) return;
      const [id, ri] = b.dataset.stylePlay.split(':').map(Number);
      const r = reciterById.get(id);
      const rec = r && r.recs[ri];
      const tracks = rec && recTracks(rec);
      if (tracks && tracks.length) togglePlay(r, rec, tracks[0]);
    });
  }

  function reciterSelectHTML(id, list) {
    return `<select id="${id}" class="select">${list.map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('')}</select>`;
  }

  function renderReadListen() {
    setTitle(t('mReadListen'));
    const full = reciters.filter(r => r._full);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mReadListen'))}</h1><p class="section-sub">${esc(t('readListenSub'))}</p></div></div>
      <div class="toolbar">
        <select id="rlSurah" class="select">${surahs.map(s => `<option value="${s.n}">${num(s.n)}. ${esc(s.name)}</option>`).join('')}</select>
        <input id="rlReciterSearch" type="search" class="select" placeholder="${esc(t('searchReciter'))}">
        ${reciterSelectHTML('rlReciter', full)}
        <button id="rlPlay" class="btn btn-gold btn-sm" type="button">${esc(t('btnListen'))}</button>
      </div>
      <div id="rlText" class="quran-text"></div>`;
    const selS = document.getElementById('rlSurah');
    const selR = document.getElementById('rlReciter');
    const textEl = document.getElementById('rlText');
    const def = full.find(r => squash(r.name).includes('مشاري')) || full[0];
    if (def) selR.value = String(def.id);
    const rlSearch = document.getElementById('rlReciterSearch');
    if (rlSearch) rlSearch.addEventListener('input', () => {
      const q = rlSearch.value.trim();
      const sel = document.getElementById('rlReciter');
      const cur = sel.value;
      sel.innerHTML = full.filter(r => !q || matchHay(r._hay, q)).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
      if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    });
    function draw() {
      textEl.innerHTML = `<div class="empty">${esc(t('loading'))}</div>`;
      loadQuranText().then(txt => {
        const n = +selS.value;
        const ayahs = txt[n] || [];
        textEl.innerHTML = `<div class="quran-surah-title">${esc(t('surahPrefix'))}${esc(surahByNum.get(n).name)}</div>` + ayahs.map((a, i) => `<p class="ayah"><span class="ayah-num">${num(i + 1)}</span>${esc(a)}${shareBtns(a)}</p>`).join('');
      }).catch(() => { textEl.innerHTML = `<div class="empty">${esc(t('toastError'))}</div>`; });
    }
    selS.addEventListener('change', draw);
    document.getElementById('rlPlay').addEventListener('click', () => {
      playSurahWith(reciterById.get(+selR.value), +selS.value);
    });
    draw();
  }

  function renderQiraat() {
    setTitle(t('mQiraat'));
    const map = new Map();
    for (const r of reciters) for (const rec of r.recs) {
      if (!map.has(rec.n)) map.set(rec.n, { name: rec.n, recs: 0, reciters: new Set() });
      const o = map.get(rec.n);
      o.recs++; o.reciters.add(r.id);
    }
    const list = [...map.values()].sort((a, b) => b.reciters.size - a.reciters.size);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mQiraat'))}</h1><p class="section-sub">${esc(t('qiraatSub'))}</p></div></div>
      <div class="reciter-list">${list.map(x => `<a class="reciter-row-item" href="/reciters?q=${encodeURIComponent(x.name)}" data-link><span class="rank">${num(x.reciters.size)}</span><span class="reciter-info"><strong>${esc(x.name)}</strong><small>${num(x.recs)} ${esc(t('stTalaawat'))} · ${num(x.reciters.size)} ${esc(t('reciterWord'))}</small></span></a>`).join('')}</div>`;
  }

  const TAJWEED_LESSONS = [
    ['أحكام النون الساكنة والتنوين', 'للنون الساكنة والتنوين أربعة أحكام:\n١. الإظهار: عند حروف الحلق (ء هـ ع ح غ خ) مثل: من آمن.\n٢. الإدغام: عند حروف (يرملون)، وهو إدغام بغنة في (ينمو) وبغير غنة في (ل ر).\n٣. الإقلاب: عند الباء، فتقلب النون ميماً مخفاة مع الغنة مثل: من بعد.\n٤. الإخفاء: عند بقية الحروف الخمسة عشر مثل: من قبل.'],
    ['أحكام الميم الساكنة', 'للميم الساكنة ثلاثة أحكام:\n١. الإخفاء الشفوي: عند الباء مع بقاء الغنة مثل: عليهم بثقة.\n٢. الإدغام الشفوي: عند الميم مثل: لكم ما كسبتم.\n٣. الإظهار الشفوي: عند بقية الحروف مثل: أم لهم.'],
    ['المدود', 'المد هو إطالة الصوت بحرف من حروف المد (ا و ي).\n- المد الطبيعي: حركتان.\n- المد المتصل: أربع أو خمس حركات.\n- المد المنفصل: أربع أو خمس حركات.\n- المد اللازم: ست حركات.\n- المد العارض للسكون: حركتان أو أربع أو ست.'],
    ['القلقلة', 'القلقلة هي اضطراب الصوت عند النطق بالحرف الساكن، وحروفها مجموعة في (قطب جد): القاف والطاء والباء والجيم والدال. وتكون في وسط الكلمة أو آخرها، وأقواها عند الوقف.'],
    ['الغنة', 'الغنة صوت يخرج من الخيشوم، وتكون في النون والميم المشددتين، وفي النون الساكنة والتنوين عند الإدغام بغنة أو الإخفاء أو الإقلاب، وفي الميم الساكنة عند الإخفاء الشفوي.'],
    ['مخارج الحروف', 'المخارج العامة خمسة:\n١. الجوف: حروف المد.\n٢. الحلق: ء هـ ع ح غ خ.\n٣. اللسان: وهو أكثر المخارج وفيه ثمانية عشر حرفاً.\n٤. الشفتان: الفاء والباء والميم والواو.\n٥. الخيشوم: الغنة.'],
    ['صفات الحروف', 'من أهم صفات الحروف: الهمس والجهر، الشدة والرخاوة والتوسط، الاستعلاء والاستفال، الإطباق والانفتاح، الإذلاق والإصمات، الصفير، التفشي، الاستطالة، التكرير، الانحراف، اللين.'],
    ['أحكام الراء واللام', 'الراء تفخم إذا كانت مفتوحة أو مضمومة أو ساكنة بعد فتح أو ضم، وترقق إذا كانت مكسورة أو ساكنة بعد كسر.\nولام لفظ الجلالة تفخم بعد الفتح والضم، وترقق بعد الكسر.'],
    ['الوقف والابتداء', 'الوقف الاختياري أنواع: تام، وكاف، وحسن، وقبيح. ويُسن الوقف على رؤوس الآيات، ويحرم الوقف على ما يفسد المعنى.'],
    ['مراتب التلاوة', 'للتلاوة ثلاث مراتب:\n١. التحقيق: القراءة بتؤدة وتمهل مع إعطاء كل حرف حقه.\n٢. الحدر: الإسراع في القراءة مع مراعاة الأحكام.\n٣. التدوير: التوسط بين التحقيق والحدر.'],
  ];

  const QIRAAT_LESSONS = [
    ['مقدمة في القراءات العشر', 'القراءات جمع قراءة، وهي اختلاف ألفاظ الوحي المقدس في الحروف أو كيفيتها من تخفيف وتشديد وغيرهما. والقراءات العشر المتواترة هي التي نقلت إلينا بسند صحيح عن القراء العشرة، ولكل قارئ راويان.'],
    ['القراء العشرة ورواتهم', '١. نافع المدني: قالون وورش.\n٢. ابن كثير المكي: البزي وقنبل.\n٣. أبو عمرو البصري: الدوري والسوسي.\n٤. ابن عامر الشامي: هشام وابن ذكوان.\n٥. عاصم الكوفي: شعبة وحفص.\n٦. حمزة الكوفي: خلف وخلاد.\n٧. الكسائي الكوفي: أبو الحارث والدوري.\n٨. أبو جعفر المدني: ابن وردان وابن جماز.\n٩. يعقوب الحضرمي: رويس وروح.\n١٠. خلف العاشر: إسحاق وإدريس.'],
    ['أصول القراءات', 'الأصول هي القواعد المطردة التي يلتزمها القارئ في جميع القرآن، مثل: البسملة بين السور، والمد والقصر، وأحكام الهمزتين من كلمة أو كلمتين، وهاء الكناية، والإدغام الكبير، والفتح والإمالة، والراءات، واللامات.'],
    ['الفرش', 'الفرش هو اختلاف القراء في الكلمات القرآنية المفردة، مثل اختلافهم في (ملك) و(مالك) يوم الدين، وفي (يخدعون) و(يخادعون)، ونحو ذلك.'],
    ['طرق التلقي', 'لا تؤخذ القراءات إلا بالتلقين والمشافهة عن شيخ متقن، مع الالتزام برواية واحدة عند القراءة، ولا يجوز الخلط بين الروايات في القراءة الواحدة.'],
  ];

  function renderLessons(kind) {
    const isTaj = kind === 'tajweed';
    const titleKey = isTaj ? 'mTajweedLessons' : 'mQiraatLessons';
    const subKey = isTaj ? 'tajweedLessonsSub' : 'qiraatLessonsSub';
    const list = isTaj ? TAJWEED_LESSONS : QIRAAT_LESSONS;
    setTitle(t(titleKey));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t(titleKey))}</h1><p class="section-sub">${esc(t(subKey))}</p></div></div>
      <div class="lesson-list">${list.map(([h, p], i) => `<details class="lesson-card"${i === 0 ? ' open' : ''}><summary>${esc(h)}</summary><p>${esc(p)}</p><div class="ayah-foot">${shareBtns(h + '\n' + p)}</div></details>`).join('')}</div>`;
  }

  function renderTajweed() {
    setTitle(t('mTajweed'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mTajweed'))}</h1><p class="section-sub">${esc(t('tajweedSub'))}</p></div>
        <a class="btn btn-outline btn-sm" href="/tajweed-lessons" data-link>${esc(t('mTajweedLessons'))}</a>
      </div>
      <div class="lesson-list">${TAJWEED_LESSONS.map(([h, p], i) => `<details class="lesson-card"${i === 0 ? ' open' : ''}><summary>${esc(h)}</summary><p>${esc(p)}</p><div class="ayah-foot">${shareBtns(h + '\n' + p)}</div></details>`).join('')}</div>`;
  }

  function renderMushafReader() {
    setTitle(t('mMushafReader'));
    let page = 1;
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mMushafReader'))}</h1><p class="section-sub">${esc(t('mushafReaderSub'))}</p></div></div>
      <div class="toolbar">
        <select id="mrSurah" class="select">${surahs.map(s => `<option value="${s.n}">${num(s.n)}. ${esc(s.name)}</option>`).join('')}</select>
        <button id="mrPrev" class="btn btn-outline btn-sm" type="button">${esc(t('prevPage'))}</button>
        <span id="mrPage" class="mr-page"></span>
        <button id="mrNext" class="btn btn-outline btn-sm" type="button">${esc(t('nextPage'))}</button>
      </div>
      <div class="mushaf-wrap"><img id="mrImg" class="mushaf-img" alt="${esc(t('mMushafReader'))}"></div>`;
    const img = document.getElementById('mrImg');
    const wrap = document.querySelector('.mushaf-wrap');
    const lbl = document.getElementById('mrPage');
    function draw() {
      lbl.textContent = `${num(page)} / ${num(604)}`;
      // remove any previous retry button
      const oldBtn = wrap.querySelector('.mr-retry');
      if (oldBtn) oldBtn.remove();
      img.style.display = '';
      img.alt = t('loading');
      img.referrerPolicy = 'no-referrer';
      delete img.dataset.triedDirect;
      img.onload = () => { img.style.display = ''; const b = wrap.querySelector('.mr-retry'); if (b) b.remove(); const m = wrap.querySelector('.mr-err'); if (m) m.remove(); };
      img.src = `/mushaf/hafs/1024/page${String(page).padStart(3, '0')}.png`;
      img.onerror = () => {
        const direct = `https://media.way2quran.com/mushaf/hafs/1024/page${String(page).padStart(3, '0')}.png`;
        if (img.dataset.triedDirect !== '1') {
          img.dataset.triedDirect = '1';
          img.src = direct;
          return;
        }
        img.style.display = 'none';
        if (!wrap.querySelector('.mr-retry')) {
          const msg = document.createElement('p');
          msg.className = 'mr-err';
          msg.textContent = t('mushafLoadError') || 'تعذر تحميل صورة الصفحة. تحقق من الاتصال ثم أعد المحاولة.';
          wrap.appendChild(msg);
          const retry = document.createElement('button');
          retry.className = 'btn btn-outline btn-sm mr-retry';
          retry.type = 'button';
          retry.textContent = t('retry') || 'إعادة المحاولة';
          retry.addEventListener('click', () => draw());
          wrap.appendChild(retry);
        }
      };
    }
    document.getElementById('mrPrev').addEventListener('click', () => { if (page > 1) { page--; draw(); } });
    document.getElementById('mrNext').addEventListener('click', () => { if (page < 604) { page++; draw(); } });
    document.getElementById('mrSurah').addEventListener('change', e => { page = surahPages[+e.target.value] || 1; draw(); });
    draw();
  }

  function renderTafsir() {
    setTitle(t('mTafsir'));
    const eds = [['ar.muyassar', 'تفسير الميسر'], ['ar.jalalayn', 'تفسير الجلالين'], ['ar.qurtubi', 'تفسير القرطبي'], ['ar.baghawi', 'تفسير البغوي'], ['ar.waseet', 'التفسير الوسيط'], ['ar.miqbas', 'تنوير المقباس']];
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mTafsir'))}</h1><p class="section-sub">${esc(t('tafsirSub'))}</p></div></div>
      <div class="toolbar">
        <select id="tfSurah" class="select">${surahs.map(s => `<option value="${s.n}">${num(s.n)}. ${esc(s.name)}</option>`).join('')}</select>
        <select id="tfEd" class="select">${eds.map(([id, n]) => `<option value="${id}">${esc(n)}</option>`).join('')}</select>
      </div>
      <div id="tfList" class="tafsir-list"></div>`;
    const listEl = document.getElementById('tfList');
    function draw() {
      const n = +document.getElementById('tfSurah').value;
      const ed = document.getElementById('tfEd').value;
      listEl.innerHTML = `<div class="empty">${esc(t('loading'))}</div>`;
      Promise.all([
        fetch(`https://api.alquran.cloud/v1/surah/${n}/quran-uthmani`).then(r => r.json()),
        fetch(`https://api.alquran.cloud/v1/surah/${n}/${ed}`).then(r => r.json()),
      ]).then(([q, tf]) => {
        const ay = q.data.ayahs, ta = tf.data.ayahs;
        listEl.innerHTML = ay.map((a, i) => `<article class="tafsir-card"><div class="tafsir-ayah"><span class="ayah-num">${num(a.numberInSurah)}</span>${esc(a.text)}</div><p class="tafsir-text">${esc(ta[i] ? ta[i].text : '')}</p><div class="ayah-foot">${shareBtns(a.text + '\n' + (ta[i] ? ta[i].text : ''))}</div></article>`).join('');
      }).catch(() => { listEl.innerHTML = `<div class="empty">${esc(t('toastError'))}</div>`; });
    }
    document.getElementById('tfSurah').addEventListener('change', draw);
    document.getElementById('tfEd').addEventListener('change', draw);
    draw();
  }

  const RUQYAH = [
    { n: 1, title: 'سورة الفاتحة', from: 1, to: 7 },
    { n: 2, title: 'آية الكرسي', from: 255, to: 255 },
    { n: 2, title: 'أواخر سورة البقرة', from: 285, to: 286 },
    { n: 112, title: 'سورة الإخلاص', from: 1, to: 4 },
    { n: 113, title: 'سورة الفلق', from: 1, to: 5 },
    { n: 114, title: 'سورة الناس', from: 1, to: 6 },
  ];

  function renderRuqyah() {
    setTitle(t('mRuqyah'));
    const full = reciters.filter(r => r._full);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mRuqyah'))}</h1><p class="section-sub">${esc(t('ruqyahSub'))}</p></div></div>
      <div class="toolbar">
        <span class="section-sub">${esc(t('ruqyahReciter'))}</span>
        <input id="rqReciterSearch" type="search" class="select" placeholder="${esc(t('searchReciter'))}">
        ${reciterSelectHTML('rqReciter', full)}
      </div>
      <div id="rqList"></div>`;
    const selR = document.getElementById('rqReciter');
    const listEl = document.getElementById('rqList');
    const def = full.find(r => squash(r.name).includes('مشاري')) || full[0];
    if (def) selR.value = String(def.id);
    const rqSearch = document.getElementById('rqReciterSearch');
    if (rqSearch) rqSearch.addEventListener('input', () => {
      const q = rqSearch.value.trim();
      const sel = document.getElementById('rqReciter');
      const cur = sel.value;
      sel.innerHTML = full.filter(r => !q || matchHay(r._hay, q)).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
      if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    });
    listEl.innerHTML = `<div class="empty">${esc(t('loading'))}</div>`;
    loadQuranText().then(txt => {
      listEl.innerHTML = RUQYAH.map((it, i) => {
        const ayahs = (txt[it.n] || []).slice(it.from - 1, it.to);
        return `<article class="ruqyah-item"><h3>${esc(it.title)}<button class="icon-btn play-btn" type="button" data-rq="${i}" title="${esc(t('listenTip'))}">${ICON.play}</button></h3><p>${ayahs.map(a => esc(a)).join(' ')}</p><div class="ayah-foot">${shareBtns(ayahs.join(' '))}</div></article>`;
      }).join('');
    }).catch(() => { listEl.innerHTML = `<div class="empty">${esc(t('toastError'))}</div>`; });
    listEl.addEventListener('click', e => {
      const b = e.target.closest('[data-rq]');
      if (!b) return;
      const it = RUQYAH[+b.dataset.rq];
      if (it) playSurahWith(reciterById.get(+selR.value), it.n);
    });
  }

  function renderDownloadMushaf() {
    setTitle(t('mDownloadMushaf'));
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mDownloadMushaf'))}</h1><p class="section-sub">${esc(t('downloadMushafSub'))}</p></div></div>
      <p class="section-sub" style="margin:0 0 14px">${esc(t('downloadMushafNote'))}</p>
      <div class="reciter-list">${pdfs.map(p => `<a class="reciter-row-item" href="${esc(absUrl(p.u))}" target="_blank" rel="noopener"><span class="rank">PDF</span><span class="reciter-info"><strong>${esc(p.t)}</strong><small>${esc(t('downloadTip'))} PDF</small></span><span class="surah-actions"><span class="icon-btn">${ICON.download}</span></span></a>`).join('')}</div>`;
  }

  function renderMemorize() {
    setTitle(t('mMemorize'));
    const full = reciters.filter(r => r._full);
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mMemorize'))}</h1><p class="section-sub">${esc(t('memorizeSub'))}</p></div></div>
      <div class="toolbar">
        <select id="memSurah" class="select">${surahs.map(s => `<option value="${s.n}">${num(s.n)}. ${esc(s.name)}</option>`).join('')}</select>
        <input id="memReciterSearch" type="search" class="select" placeholder="${esc(t('searchReciter'))}">
        ${reciterSelectHTML('memReciter', full)}
        <button id="memPlay" class="btn btn-gold btn-sm" type="button">${esc(t('btnListen'))}</button>
        <button id="memHide" class="chip" type="button">${esc(t('hideText'))}</button>
      </div>
      <div id="memText" class="quran-text"></div>`;
    const selS = document.getElementById('memSurah');
    const selR = document.getElementById('memReciter');
    const textEl = document.getElementById('memText');
    const hideBtn = document.getElementById('memHide');
    const def = full.find(r => squash(r.name).includes('مشاري')) || full[0];
    if (def) selR.value = String(def.id);
    const memSearch = document.getElementById('memReciterSearch');
    if (memSearch) memSearch.addEventListener('input', () => {
      const q = memSearch.value.trim();
      const sel = document.getElementById('memReciter');
      const cur = sel.value;
      sel.innerHTML = full.filter(r => !q || matchHay(r._hay, q)).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
      if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    });
    let hidden = false;
    function draw() {
      textEl.classList.remove('hidden-text');
      hidden = false;
      hideBtn.classList.remove('on');
      hideBtn.textContent = t('hideText');
      textEl.innerHTML = `<div class="empty">${esc(t('loading'))}</div>`;
      loadQuranText().then(txt => {
        const n = +selS.value;
        const ayahs = txt[n] || [];
        textEl.innerHTML = `<div class="quran-surah-title">${esc(t('surahPrefix'))}${esc(surahByNum.get(n).name)}</div>` + ayahs.map((a, i) => `<p class="ayah"><span class="ayah-num">${num(i + 1)}</span>${esc(a)}${shareBtns(a)}</p>`).join('');
      }).catch(() => { textEl.innerHTML = `<div class="empty">${esc(t('toastError'))}</div>`; });
    }
    selS.addEventListener('change', draw);
    hideBtn.addEventListener('click', () => {
      hidden = !hidden;
      textEl.classList.toggle('hidden-text', hidden);
      hideBtn.classList.toggle('on', hidden);
      hideBtn.textContent = hidden ? t('showText') : t('hideText');
      textEl.querySelectorAll('.ayah.reveal').forEach(a => a.classList.remove('reveal'));
    });
    textEl.addEventListener('click', e => {
      if (!hidden) return;
      const a = e.target.closest('.ayah');
      if (a) a.classList.toggle('reveal');
    });
    document.getElementById('memPlay').addEventListener('click', () => {
      playSurahWith(reciterById.get(+selR.value), +selS.value);
    });
    draw();
  }

  function renderKhatmah() {
    setTitle(t('mKhatmah'));
    const full = reciters.filter(r => r._full);
    let done = store.get('qura_khatma', []);
    if (!Array.isArray(done)) done = [];
    app.innerHTML = `
      <div class="page-head"><div><h1>${esc(t('mKhatmah'))}</h1><p class="section-sub">${esc(t('khatmahSub'))}</p></div></div>
      <div class="khatma-bar">
        <div class="khatma-progress"><span id="khBar"></span></div>
        <span id="khCount" class="mr-page"></span>
        <button id="khReset" class="chip ghost" type="button">${esc(t('resetKhatma'))}</button>
      </div>
      <div class="toolbar">
        <input id="khReciterSearch" type="search" class="select" placeholder="${esc(t('searchReciter'))}">
        ${reciterSelectHTML('khReciter', full)}
      </div>
      <div id="khList" class="surah-list"></div>`;
    const listEl = document.getElementById('khList');
    const selR = document.getElementById('khReciter');
    const def = full.find(r => squash(r.name).includes('مشاري')) || full[0];
    if (def) selR.value = String(def.id);
    const khSearch = document.getElementById('khReciterSearch');
    if (khSearch) khSearch.addEventListener('input', () => {
      const q = khSearch.value.trim();
      const sel = document.getElementById('khReciter');
      const cur = sel.value;
      sel.innerHTML = full.filter(r => !q || matchHay(r._hay, q)).map(r => `<option value="${r.id}">${esc(r.name)}</option>`).join('');
      if ([...sel.options].some(o => o.value === cur)) sel.value = cur;
    });
    function draw() {
      const set = new Set(done);
      document.getElementById('khBar').style.width = (done.length / 114 * 100) + '%';
      document.getElementById('khCount').textContent = `${num(done.length)} / ${num(114)}`;
      listEl.innerHTML = surahs.map(s => `<div class="surah-row${set.has(s.n) ? ' done' : ''}"><button class="khatma-check${set.has(s.n) ? ' on' : ''}" type="button" data-kh="${s.n}" title="${esc(t('markMemorized'))}">${ICON.check}</button><span class="surah-num">${num(s.n)}</span><span class="surah-info"><strong>${esc(s.name)}</strong><small>${num(s.ayahs)} ${esc(t('ayahWord'))} · ${esc(typeLabel(s))}</small></span><span class="surah-actions"><button class="icon-btn play-btn" type="button" data-khplay="${s.n}" title="${esc(t('listenTip'))}">${ICON.play}</button></span></div>`).join('');
    }
    listEl.addEventListener('click', e => {
      const c = e.target.closest('[data-kh]');
      if (c) {
        const n = +c.dataset.kh;
        const i = done.indexOf(n);
        if (i === -1) done.push(n); else done.splice(i, 1);
        store.set('qura_khatma', done);
        draw();
        if (done.length === 114) toast(t('khatmaDone'));
        return;
      }
      const p = e.target.closest('[data-khplay]');
      if (p) playSurahWith(reciterById.get(+selR.value), +p.dataset.khplay);
    });
    document.getElementById('khReset').addEventListener('click', () => { done = []; store.set('qura_khatma', done); draw(); });
    draw();
  }

  /* ---------- Events ---------- */
  app.addEventListener('click', e => {
    const waBtn = e.target.closest('[data-wa]');
    if (waBtn) {
      const msg = waBtn.dataset.wa + '\n\n' + location.origin;
      window.open('https://wa.me/?text=' + encodeURIComponent(msg), '_blank', 'noopener');
      return;
    }
    const cpBtn = e.target.closest('[data-copy]');
    if (cpBtn) {
      const msg = cpBtn.dataset.copy + '\n\n' + location.origin;
      const done = () => toast(t('copied'));
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(msg).then(done).catch(() => toast(t('toastError')));
      } else {
        const ta = document.createElement('textarea');
        ta.value = msg; ta.style.position = 'fixed'; ta.style.opacity = '0';
        document.body.appendChild(ta); ta.select();
        try { document.execCommand('copy'); done(); } catch (_) { toast(t('toastError')); }
        ta.remove();
      }
      return;
    }
    const playBtn = e.target.closest('[data-play]');
    if (playBtn) {
      const r = reciterById.get(+playBtn.dataset.reciter);
      if (r) {
        const ri = +(playBtn.dataset.rec || 0);
        const tr = findTrack(r, ri, +playBtn.dataset.play, +(playBtn.dataset.part || 0));
        if (tr) togglePlay(r, r.recs[ri], tr);
      }
      return;
    }
    const dlBtn = e.target.closest('[data-download]');
    if (dlBtn) {
      const r = reciterById.get(+dlBtn.dataset.reciter);
      if (r) {
        const ri = +(dlBtn.dataset.rec || 0);
        const tr = findTrack(r, ri, +dlBtn.dataset.download, +(dlBtn.dataset.part || 0));
        if (tr) downloadSurah(r, r.recs[ri], tr, dlBtn);
      }
      return;
    }
    const catBtn = e.target.closest('[data-cat]');
    if (catBtn) {
      adhkarCat = catBtn.dataset.cat;
      renderAdhkar();
      return;
    }
    const dBtn = e.target.closest('[data-dhikr]');
    if (dBtn) {
      const key = dBtn.dataset.dhikr;
      const [catId, idxStr] = key.split(':');
      const cat = ADHKAR.find(c => c.id === catId);
      const item = cat && cat.items[+idxStr];
      if (item) {
        const left = dhikrState[key] != null ? dhikrState[key] : item.c;
        dhikrState[key] = Math.max(0, left - 1);
        drawAdhkar();
      }
    }
  });

  btnPlay.addEventListener('click', () => {
    if (!state.playing) return;
    if (audio.paused) audio.play().catch(onPlayError);
    else audio.pause();
  });

  btnPrev.addEventListener('click', prevSurah);
  btnNext.addEventListener('click', nextSurah);

  btnRepeat.addEventListener('click', () => {
    repeatMode = repeatMode === 'off' ? 'all' : repeatMode === 'all' ? 'one' : 'off';
    updateRepeatUI();
    toast(repeatMode === 'off' ? t('repeatOff') : repeatMode === 'all' ? t('repeatAll') : t('repeatOne'));
  });

  btnSpeed.addEventListener('click', () => {
    const i = SPEEDS.indexOf(speed);
    speed = SPEEDS[(i + 1) % SPEEDS.length];
    audio.playbackRate = speed;
    updateSpeedUI();
    toast(t('toastSpeed', { v: num(String(speed)) }));
  });

  btnDl.addEventListener('click', () => {
    if (state.playing) downloadSurah(state.playing.reciter, state.playing.rec, state.playing.track, btnDl);
  });

  btnClose.addEventListener('click', () => {
    audio.pause();
    audio.removeAttribute('src');
    audio.load();
    state.playing = null;
    updatePlayer();
    highlightRows();
  });

  btnFwd.addEventListener('click', () => seekBy(10));
  btnBack.addEventListener('click', () => seekBy(-10));

  btnShuffle.addEventListener('click', () => {
    state.shuffle = !state.shuffle;
    updateShuffleUI();
    toast(state.shuffle ? 'عشوائي: تشغيل' : 'عشوائي: إيقاف');
  });

  btnAuto.addEventListener('click', () => {
    state.autoplay = !state.autoplay;
    updateAutoUI();
    toast(state.autoplay ? 'متابعة: تشغيل' : 'متابعة: إيقاف');
  });

  btnAdd.addEventListener('click', () => {
    const p = state.playing;
    if (!p) return;
    const list = store.get('qura_list', []);
    const item = { t: trackTitle(p.track), s: p.track.sub || (p.reciter.name + ' · ' + p.rec._label), u: p.track.url };
    if (!list.some(x => x.u === item.u)) { list.unshift(item); store.set('qura_list', list); }
    toast(t('addedToList'));
  });

  btnFav.addEventListener('click', () => {
    const p = state.playing;
    if (!p || !p.reciter.id) return;
    const added = toggleFav(p.reciter.id);
    updateFavUI();
    toast(added ? t('favAdded') : t('favRemoved'));
  });

  btnShare.addEventListener('click', async () => {
    const p = state.playing;
    const url = p && p.reciter.id ? location.origin + '/r/' + p.reciter.id : location.href;
    const title = p ? trackTitle(p.track) : document.title;
    try {
      if (navigator.share) { await navigator.share({ title, url }); return; }
      await navigator.clipboard.writeText(url);
      toast(t('shared'));
    } catch (_) { toast(t('shared')); }
  });

  btnQueue.addEventListener('click', () => {
    const open = queuePanel.hidden;
    queuePanel.hidden = !open;
    if (open) drawQueue();
  });

  queuePanel.addEventListener('click', e => {
    const b = e.target.closest('[data-q]');
    if (!b || !state.playing) return;
    const p = state.playing;
    const tr = recTracks(p.rec)[+b.dataset.q];
    if (tr) togglePlay(p.reciter, p.rec, tr);
  });

  btnReport.addEventListener('click', () => {
    const p = state.playing;
    if (!p) return;
    const reports = store.get('qura_reports', []);
    reports.push({ t: trackTitle(p.track), u: p.track.url, at: Date.now() });
    store.set('qura_reports', reports);
    toast(t('reportThanks'));
  });

  vol.addEventListener('input', () => {
    volume = +vol.value;
    audio.volume = volume / 100;
    store.set('qura_vol', volume);
  });

  seek.addEventListener('input', () => {
    if (audio.duration && isFinite(audio.duration)) {
      audio.currentTime = (seek.value / 1000) * audio.duration;
    }
  });

  audio.addEventListener('play', updatePlayIcon);
  audio.addEventListener('pause', updatePlayIcon);
  audio.addEventListener('ended', () => {
    if (repeatMode === 'one') { audio.currentTime = 0; audio.play().catch(onPlayError); return; }
    if (state.autoplay || repeatMode === 'all') nextSurah();
    else updatePlayIcon();
  });
  audio.addEventListener('error', () => { if (state.playing) toast(t('toastError')); });
  audio.addEventListener('loadedmetadata', () => { pDur.textContent = fmtTime(audio.duration); });
  audio.addEventListener('timeupdate', () => {
    if (!audio.duration || !isFinite(audio.duration)) return;
    pCur.textContent = fmtTime(audio.currentTime);
    pDur.textContent = fmtTime(audio.duration);
    if (document.activeElement !== seek) seek.value = Math.round((audio.currentTime / audio.duration) * 1000);
  });

  /* ---------- Header actions ---------- */
  pickerBtn.addEventListener('click', e => {
    e.stopPropagation();
    const m = document.getElementById('pickerMenu');
    const open = !m.hidden;
    hideMenus();
    m.hidden = open;
    if (open) { const inp = m.querySelector('input'); if (inp) inp.focus(); }
  });

  langBtn.addEventListener('click', e => {
    e.stopPropagation();
    const m = document.getElementById('langMenu');
    const open = !m.hidden;
    hideMenus();
    m.hidden = open;
  });

  document.getElementById('langMenu').addEventListener('click', e => {
    const b = e.target.closest('[data-lang]');
    if (!b) return;
    lang = b.dataset.lang;
    store.set('qura_lang', lang);
    hideMenus();
    applyLang();
    render(location.pathname + location.search);
  });

  accountBtn.addEventListener('click', () => {
    if (getUser()) navigate('/account');
    else openLogin();
  });

  document.getElementById('loginClose').addEventListener('click', closeLogin);
  loginModal.addEventListener('click', e => { if (e.target === loginModal) closeLogin(); });
  document.getElementById('loginForm').addEventListener('submit', e => {
    e.preventDefault();
    const name = document.getElementById('loginName').value.trim();
    const email = document.getElementById('loginEmail').value.trim();
    if (!name) return;
    store.set('qura_user', { name, email, joined: Date.now() });
    closeLogin();
    updateAccountBtn();
    toast(t('loggedWelcome', { name }));
    if (location.pathname === '/account') render('/account');
  });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { closeLogin(); hideMenus(); }
  });

  document.querySelector('.nav').addEventListener('click', e => {
    const b = e.target.closest('.nav-btn');
    if (!b) return;
    e.stopPropagation();
    const drop = document.getElementById('menu-' + b.dataset.menu);
    const open = drop.hidden;
    hideMenus();
    if (open) { drop.hidden = false; b.classList.add('open'); }
  });

  const hamburger = document.getElementById('hamburger');
  const siteHeader = document.querySelector('.site-header');
  if (hamburger && siteHeader) {
    hamburger.addEventListener('click', e => {
      e.stopPropagation();
      siteHeader.classList.toggle('nav-open');
      hamburger.setAttribute('aria-expanded', siteHeader.classList.contains('nav-open'));
    });
    document.addEventListener('click', e => {
      if (!e.target.closest('.site-header')) siteHeader.classList.remove('nav-open');
    });
  }

  /* ---------- Router ---------- */
  function setNav(key) {
    document.querySelectorAll('.nav a[data-nav]').forEach(a => a.classList.toggle('active', a.dataset.nav === key));
  }

  function markMenu(path) {
    document.querySelectorAll('.nav-btn').forEach(b => {
      const drop = document.getElementById('menu-' + b.dataset.menu);
      const hit = drop && Array.from(drop.querySelectorAll('a')).some(a => a.getAttribute('href') === path);
      b.classList.toggle('active', !!hit);
    });
  }

  function render(target) {
    clearInterval(ramadanTimer);
    ramadanTimer = null;
    const url = new URL(target, location.origin);
    const path = url.pathname;
    let m;
    if (path === '/reciters' || path === '/reciters/') {
      renderReciters(url.searchParams.get('q') || '');
      setNav('reciters');
    } else if (path === '/surahs' || path === '/surahs/') {
      renderSurahs();
      setNav('surahs');
    } else if (path === '/adhkar' || path === '/adhkar/') {
      renderAdhkar();
      setNav('adhkar');
    } else if (path === '/tasbih' || path === '/tasbih/') {
      renderTasbih();
      setNav('tasbih');
    } else if (path === '/account' || path === '/account/') {
      renderAccount();
      setNav('');
    } else if (path === '/radio' || path === '/radio/') {
      renderRadio(); setNav('');
    } else if (path === '/popular' || path === '/popular/') {
      renderPopular(); setNav('');
    } else if (path === '/iconic' || path === '/iconic/') {
      renderIconic(); setNav('');
    } else if (path === '/classic' || path === '/classic/') {
      renderClassic(); setNav('');
    } else if (path === '/mixed-mushaf' || path === '/mixed-mushaf/') {
      renderMixed(); setNav('');
    } else if ((m = path.match(/^\/mixed-mushaf\/([^/]+)\/?$/))) {
      renderMixedDetail(decodeURIComponent(m[1])); setNav('');
    } else if (path === '/translation' || path === '/translation/') {
      renderStylePage('المصحف مع الترجمة', 'mTranslation', 'translationSub'); setNav('');
    } else if (path === '/moaallam' || path === '/moaallam/') {
      renderStylePage('المصحف المعلم', 'mMoallam', 'moallamSub'); setNav('');
    } else if (path === '/hadr' || path === '/hadr/') {
      renderStylePage('حدر', 'mHadr', 'hadrSub'); setNav('');
    } else if (path === '/read-listen' || path === '/read-listen/') {
      renderReadListen(); setNav('');
    } else if (path === '/qiraat' || path === '/qiraat/') {
      renderQiraat(); setNav('');
    } else if (path === '/tajweed-lessons' || path === '/tajweed-lessons/') {
      renderLessons('tajweed'); setNav('');
    } else if (path === '/qiraat-lessons' || path === '/qiraat-lessons/') {
      renderLessons('qiraat'); setNav('');
    } else if (path === '/mushaf-reader' || path === '/mushaf-reader/') {
      renderMushafReader(); setNav('');
    } else if (path === '/tafsir' || path === '/tafsir/') {
      renderTafsir(); setNav('');
    } else if (path === '/ruqyah' || path === '/ruqyah/') {
      renderRuqyah(); setNav('');
    } else if (path === '/tajweed' || path === '/tajweed/') {
      renderTajweed(); setNav('');
    } else if (path === '/download-mushaf' || path === '/download-mushaf/') {
      renderDownloadMushaf(); setNav('');
    } else if (path === '/memorize' || path === '/memorize/') {
      renderMemorize(); setNav('');
    } else if (path === '/khatmah' || path === '/khatmah/') {
      renderKhatmah(); setNav('');
    } else if ((m = path.match(/^\/r\/(\d+)\/?$/)) && reciterById.has(+m[1])) {
      renderReciter(reciterById.get(+m[1]), +(url.searchParams.get('rec') || 0));
      setNav('reciters');
    } else if ((m = path.match(/^\/s\/(\d+)\/?$/)) && surahByNum.has(+m[1])) {
      renderSurah(+m[1]);
      setNav('surahs');
    } else if (path === '/' || path === '') {
      renderHome(); setNav('home');
    } else if (path === '/about' || path === '/about/') {
      renderAbout(); setNav('');
    } else if (path === '/contact' || path === '/contact/') {
      renderContact(); setNav('');
    } else if (path === '/privacy' || path === '/privacy/') {
      renderPrivacy(); setNav('');
    } else if (path === '/top' || path === '/top/') {
      history.replaceState({}, '', '/popular'); renderPopular(); setNav(''); markMenu('/popular'); return;
    } else if (path === '/clips' || path === '/clips/') {
      history.replaceState({}, '', '/iconic'); renderIconic(); setNav(''); markMenu('/iconic'); return;
    } else if (path === '/404' || path === '/404/') {
      setTitle(t('notFound') || '404');
      app.innerHTML = `<div class="empty"><h2>404</h2><p>${esc(t('notFound') || 'الصفحة غير موجودة')}</p><a class="btn btn-gold" href="/" data-link>${esc(t('navHome'))}</a></div>`;
      setNav('');
    } else {
      // unknown route -> show 404 instead of silently rendering home
      history.replaceState({}, '', '/404');
      setTitle(t('notFound') || '404');
      app.innerHTML = `<div class="empty"><h2>404</h2><p>${esc(t('notFound') || 'الصفحة غير موجودة')}</p><a class="btn btn-gold" href="/" data-link>${esc(t('navHome'))}</a></div>`;
      setNav('');
    }
    markMenu(path);
  }

  function navigate(href) {
    const [p, hash] = href.split('#');
    const target = p || '/';
    if ((location.pathname + location.search) !== target) history.pushState({}, '', target);
    hideMenus();
    document.querySelector('.site-header')?.classList.remove('nav-open');
    render(target);
    if (hash) {
      requestAnimationFrame(() => {
        const el = document.getElementById(hash);
        if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      });
    } else {
      window.scrollTo(0, 0);
    }
  }

  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-link]');
    if (!a) {
      if (!e.target.closest('.menu-wrap') && !e.target.closest('.nav-menu')) hideMenus();
      const r = document.getElementById('heroResults');
      if (r && !e.target.closest('.hero-search')) r.hidden = true;
      return;
    }
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    e.preventDefault();
    navigate(a.getAttribute('href'));
  });

  window.addEventListener('popstate', () => {
    render(location.pathname + location.search);
    window.scrollTo(0, 0);
  });

  /* ---------- Live visitor stats (Abacus counter) ---------- */
  const STATS_NS = 'qura-l1csi6.freebuff.site';
  const ABACUS = 'https://abacus.jasoncameron.dev';
  function abacusGet(key) {
    return fetch(`${ABACUS}/get/${STATS_NS}/${key}`).then(r => r.ok ? r.json() : { value: 0 }).then(d => d.value || 0).catch(() => 0);
  }
  function abacusHit(key) {
    return fetch(`${ABACUS}/hit/${STATS_NS}/${key}`).then(r => r.json()).then(d => d.value || 0).catch(() => 0);
  }
  function drawStats(total, active) {
    const et = document.getElementById('statTotal');
    const ea = document.getElementById('statActive');
    if (et && total != null) et.textContent = num(total.toLocaleString('en-US'));
    if (ea && active != null) ea.textContent = num(active);
  }
  async function initStats() {
    let total;
    let seen = false;
    try { seen = !!sessionStorage.getItem('qura_visit'); } catch (_) {}
    if (!seen) {
      total = await abacusHit('visits');
      try { sessionStorage.setItem('qura_visit', '1'); } catch (_) {}
    } else total = await abacusGet('visits');
    drawStats(total, null);
    const beat = () => document.hidden ? Promise.resolve() : abacusHit('m' + Math.floor(Date.now() / 60000));
    const refresh = async () => {
      const now = Math.floor(Date.now() / 60000);
      const keys = [];
      for (let i = 0; i < 5; i++) keys.push('m' + (now - i));
      const vals = await Promise.all(keys.map(abacusGet));
      drawStats(null, Math.max(document.hidden ? 0 : 1, vals.reduce((a, b) => a + b, 0)));
    };
    await beat();
    await refresh();
    setInterval(() => { beat().then(refresh); }, 60000);
  }

  /* ---------- Init ---------- */
  vol.value = String(volume);
  applyLang();
  render(location.pathname + location.search);
})();
