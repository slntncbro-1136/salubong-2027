// Pages, navigation and pop-ups. All visitor text goes through esc().
const COLORS = {
  blue: ['Electric', '#0EA5E9', '#7DD3FC', '54,197,255', '#36C5FF'],
  gold: ['Starlight', '#F59E0B', '#FDE047', '255,215,0', '#FFD700'],
  purple: ['Amethyst', '#9333EA', '#D8B4FE', '168,85,247', '#A855F7'],
  red: ['Lantern', '#DC2626', '#FCA5A5', '255,69,69', '#FF4545'],
  green: ['Emerald', '#10B981', '#6EE7B7', '52,211,153', '#34D399'],
};

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const date = (iso) => new Intl.DateTimeFormat('en-PH', { timeZone: 'Asia/Manila', month: 'short', day: 'numeric', year: 'numeric' }).format(new Date(iso));

let celebration = null; // the wish just sealed (name, id, code) — never the wish text
let shows = [];         // running fireworks, stopped on page change
let visit = 0;          // increases on each page change
let showKeycard = false;

const panel = (inner, cls = '', subtle = false) =>
  `<div class="${subtle ? 'voxel-panel-subtle' : 'voxel-panel'} ${cls}">${subtle ? '' :
    ['-top-1.5 -left-1.5', '-top-1.5 -right-1.5', '-bottom-1.5 -left-1.5', '-bottom-1.5 -right-1.5']
      .map((p) => `<span class="voxel-corner-stud ${p}" aria-hidden="true"></span>`).join('')}${inner}</div>`;

const heading = (text, cls = 'text-base sm:text-xl') => `<h2 class="font-pixel ${cls} text-[#FFD700] text-pixel-shadow leading-snug">${text}</h2>`;
const linkBtn = (href, label, gold = false) =>
  `<a href="${href}" class="${gold ? 'voxel-btn-gold font-bold' : 'voxel-btn-navy'} inline-flex items-center gap-2 px-5 py-3 font-arcade text-xs">${label}</a>`;
const btn = (action, label, gold = false, extra = '') =>
  `<button type="button" data-action="${action}" ${extra} class="${gold ? 'voxel-btn-gold font-bold' : 'voxel-btn-navy'} inline-flex items-center justify-center gap-2 px-4 py-2.5 font-arcade text-xs cursor-pointer">${label}</button>`;

function bottleArt(color, label, size = 'md', { opening = false, unlocked = false, cls = '' } = {}) {
  const [, liquid, top, glow] = COLORS[color] || COLORS.blue;
  const dims = { sm: ['w-11 h-16', 'text-[7px] max-w-[54px]'], md: ['w-16 h-22', 'text-[9px] max-w-[74px]'], lg: ['w-24 h-32', 'text-[11px] max-w-[104px]'] }[size];
  const r = (x, y, w, h, fill, o = 1) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${fill}" fill-opacity="${o}"/>`;
  return `<div class="relative inline-flex flex-col items-center select-none ${cls}" style="filter:drop-shadow(0 0 12px rgba(${glow},.55))">
    <svg viewBox="0 0 36 52" class="${dims[0]}" shape-rendering="crispEdges" aria-hidden="true">
      <g class="${opening ? 'animate-cork-pop' : ''}">${unlocked ? '' : r(13, 2, 10, 7, '#B4692D') + r(14, 2, 4, 5, '#D98B4E') + r(13, 8, 10, 2, '#7C3F14')}</g>
      ${r(11, 9, 14, 3, '#E0F2FE', .92) + r(13, 12, 10, 6, '#93C5FD', .4) + r(9, 18, 18, 3, '#93C5FD', .38) + r(7, 21, 22, 3, '#93C5FD', .38)
        + r(6, 24, 24, 22, '#0F172A', .45) + r(6, 24, 24, 22, liquid, .38) + r(8, 30, 20, 14, liquid, .82) + r(8, 29, 20, 3, top, .85)
        + r(14, 22, 8, 17, '#FEF3C7') + r(20, 22, 2, 17, '#D97706', .6) + r(14, 29, 8, 2, '#DC2626') + r(17, 28, 2, 4, '#FFD700')
        + r(6, 24, 2, 22, '#E0F2FE', .72) + r(28, 24, 2, 22, '#7DD3FC', .45) + r(7, 45, 22, 3, '#E0F2FE', .75) + r(10, 33, 2, 2, '#FFFFFF', .85)}
    </svg>
    ${label ? `<div class="absolute top-[56%] left-1/2 -translate-x-1/2 -translate-y-1/2 truncate px-1 font-arcade font-bold text-[#1E1404] bg-[#FEF3C7] border border-[#92400E] ${dims[1]}">${esc(label)}</div>` : ''}
  </div>`;
}

/* ---------- shared pieces ---------- */
function countdownCard() {
  const tiles = ['days', 'hours', 'minutes', 'seconds'].map((u) =>
    `<div class="bg-[#070D24] border-2 border-[#FFD700]/55 px-1 py-3 flex flex-col items-center">
      <span data-unit="${u}" class="font-pixel text-[15px] sm:text-xl text-[#FFE566] tabular-nums">--</span>
      <span class="mt-2 font-arcade text-[8px] text-slate-300">${u.toUpperCase()}</span></div>`).join('');
  return panel(`<div class="text-center">
    <p data-count-title class="font-arcade text-[10px] sm:text-xs uppercase tracking-[0.2em] text-[#FFD700] mb-3">Until Our Wishes Bloom Again</p>
    <div data-tiles class="grid grid-cols-4 gap-1.5 sm:gap-3 max-w-xl mx-auto">${tiles}</div>
    <div data-reached class="hidden space-y-3"><p class="font-pixel text-sm">HAPPY NEW YEAR 2028!</p>${btn('open', 'Open My Wishing Bottle', true)}</div>
    <p class="mt-4 text-xs text-white font-semibold">${REVEAL_LABEL}</p></div>`, 'p-4 sm:p-6');
}

function tick() {
  const total = Math.max(0, Math.floor((REVEAL_AT_MS - API.now()) / 1000));
  const values = { days: Math.floor(total / 86400), hours: Math.floor(total / 3600) % 24, minutes: Math.floor(total / 60) % 60, seconds: total % 60 };
  $$('[data-unit]').forEach((el) => { el.textContent = String(values[el.dataset.unit]).padStart(2, '0'); });
  const reached = total === 0;
  $$('[data-tiles]').forEach((el) => el.classList.toggle('hidden', reached));
  $$('[data-reached]').forEach((el) => el.classList.toggle('hidden', !reached));
  $$('[data-count-title]').forEach((el) => { if (reached) el.textContent = 'The Wishing Tree Is Open!'; });
}

function treeScene(bottles, compact) {
  const slots = [[16, 20], [34, 22], [50, 23], [66, 22], [84, 20], [25, 9], [75, 9], [42, 9], [58, 9]];
  const fresh = celebration && { id: celebration.id, bottle_color: celebration.bottle_color, submitted_at: celebration.submitted_at,
    display_name: celebration.show_name_publicly ? celebration.display_name : 'Your Sealed Bottle' };
  const list = (fresh ? [fresh, ...bottles.filter((b) => b.id !== fresh.id)] : bottles).slice(0, slots.length);
  return `<div class="relative w-full overflow-hidden border-[3px] border-[#FFD700] ${compact ? 'aspect-[16/10]' : 'aspect-[4/3] sm:aspect-[16/9]'}">
    <img src="images/wishing-tree-voxel.jpg" alt="Voxel wishing tree with golden lanterns" class="absolute inset-0 w-full h-full object-cover">
    ${[[18, 26], [38, 22], [62, 28], [82, 25], [34, 58], [67, 56]].map(([x, y], i) =>
      `<span aria-hidden="true" class="absolute w-1.5 h-1.5 bg-[#FFE566] animate-firefly" style="left:${x}%;top:${y}%;--delay:${i * 0.5}s"></span>`).join('')}
    ${list.map((b, i) => `<button type="button" data-action="open" data-id="${esc(b.id)}" aria-label="Sealed wishing bottle from ${esc(b.display_name)}"
        class="absolute -translate-x-1/2 cursor-pointer max-sm:scale-75 ${i > 4 ? 'hidden sm:block' : ''}" style="left:${slots[i][0]}%;bottom:${slots[i][1]}%">
        <span class="block ${fresh && b.id === fresh.id ? 'animate-bottle-settle' : 'animate-bottle-bob'}">${bottleArt(b.bottle_color, b.display_name, 'sm')}</span></button>`).join('')}
    <div class="absolute bottom-2 left-1/2 -translate-x-1/2 bg-[#4A2B12] border-2 border-[#B4692D] px-3 py-1 font-arcade text-[10px] text-[#FEF3C7] whitespace-nowrap">THE WISHING TREE</div>
  </div>`;
}

const pillars = () => `<div class="mx-auto max-w-6xl grid grid-cols-1 md:grid-cols-3 gap-5">${[
  ['sparkles', 'CELEBRATE', 'Your name lights up the night sky in pixel fireworks. Your wish stays private.'],
  ['tree-pine', 'PRESERVE', 'Your wish is sealed in a glowing bottle beneath the Wishing Tree, with a one-time private access code.'],
  ['lock', 'REMEMBER', 'Return on January 1, 2028 (Philippine Time) to unseal your bottle and rediscover your dream.'],
].map(([i, t, p]) => panel(`${icon(i, 'w-8 h-8 text-[#FFD700] mb-3')}<h3 class="font-arcade text-sm font-bold text-[#FFE566]">${t}</h3><p class="mt-2 text-sm text-slate-300">${p}</p>`,
  'p-6 text-center flex flex-col items-center', true)).join('')}</div>`;

function sky(position, inner) {
  return `<img src="images/hero-voxel-town.jpg" alt="Voxel town under a night sky" class="absolute inset-0 w-full h-full object-cover ${position}">
    <div class="absolute inset-0 bg-[#080F2A]/45"></div>${inner}`;
}

/* ---------- pages ---------- */
function wishForm() {
  const field = (id, label) => `<label for="${id}" class="flex justify-between mb-1.5 font-arcade text-xs text-[#FFE566]"><span>${label} *</span><span data-counter="${id}" class="text-slate-400"></span></label>`;
  const mode = (value, title, text) => `<label class="block p-3.5 border-2 border-[#2B3F77] bg-[#09112B] cursor-pointer has-checked:border-[#FFD700] has-checked:bg-[#1A2B5E]">
    <input type="radio" name="fireworks_mode" value="${value}" ${value === 'automated' ? 'checked' : ''} class="accent-[#FFD700]">
    <span class="block mt-2 font-arcade text-[11px] text-[#FFE566]">${title}</span><span class="block mt-1 text-[11px] text-slate-300">${text}</span></label>`;
  return panel(`
    <div class="text-center mb-6">${heading('MAKE YOUR WISH FOR 2027', 'text-sm sm:text-lg')}
      <p class="mt-2 text-sm text-slate-300">Your <strong class="text-[#FFE566]">name only</strong> lights up the sky. Your wish is sealed beneath the tree until <strong>January 1, 2028</strong>.</p></div>
    ${API.isOnline() ? '' : `<p class="mb-5 bg-[#36C5FF]/10 border border-[#36C5FF]/45 px-3.5 py-2.5 text-xs text-[#BAE6FD]"><strong>Local Demo Mode:</strong> no server is running, so wishes are saved in this browser only, unencrypted. Anyone using this browser could read them.</p>`}
    <form id="wish-form" novalidate class="space-y-6">
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div class="space-y-4">
          <div>${field('name', 'Your Name')}<input id="name" name="display_name" maxlength="24" autocomplete="given-name" placeholder="Enter your name..." class="voxel-input w-full px-3.5 py-3"></div>
          <div>${field('wish', 'Your 2027 Wish')}<textarea id="wish" name="wish_text" rows="4" maxlength="300" placeholder="Write your hopes and dreams for 2027..." class="voxel-input w-full px-3.5 py-3"></textarea></div>
          <fieldset><legend class="font-arcade text-[11px] text-slate-300 mb-2">Choose Your Bottle Glow</legend><div class="flex flex-wrap gap-2">
            ${Object.entries(COLORS).map(([key, c]) => `<label class="inline-flex items-center gap-2 px-2.5 py-1.5 text-[11px] border-2 border-[#25366B] bg-[#09112B] cursor-pointer has-checked:border-[#FFD700]">
              <input type="radio" name="bottle_color" value="${key}" ${key === 'gold' ? 'checked' : ''} class="accent-[#FFD700]"><span class="w-3 h-3" style="background:${c[4]}"></span>${c[0]}</label>`).join('')}</div></fieldset>
        </div>
        <div class="space-y-4">
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">${mode('automated', 'AUTOMATED FIREWORKS', '3–2–1 countdown, then your name in the sky.')}${mode('manual', 'MANUAL FIREWORKS', 'Tap the sky to launch with your own colors and shapes.')}</div>
          <div class="bg-[#070D24] border border-[#2B3F77] p-3.5 space-y-3 text-xs">
            <p class="font-arcade text-[10px] text-slate-300 uppercase">Privacy Preferences (Optional)</p>
            <label class="flex gap-2.5"><input type="checkbox" name="show_name_publicly" class="accent-[#FFD700]"><span><strong>Display my name publicly</strong> on a bottle beneath the tree (never my wish).</span></label>
            <label class="flex gap-2.5"><input type="checkbox" name="share_wish_after_reveal" class="accent-[#FFD700]"><span><strong>Share my wish publicly</strong> after January 1, 2028 (subject to approval).</span></label>
          </div>
        </div>
      </div>
      <p data-error role="alert" class="hidden bg-[#FF4545]/15 border-2 border-[#FF4545]/70 px-4 py-3 text-sm text-[#FECACA]"></p>
      <div class="text-center"><button type="submit" class="voxel-btn-gold px-6 py-4 font-arcade text-xs font-bold cursor-pointer">SEAL MY WISH &amp; LAUNCH FIREWORKS!</button></div>
    </form>`, 'p-5 sm:p-8 max-w-5xl mx-auto');
}

function homePage() {
  $('#main').innerHTML = `
    <section class="relative min-h-[76vh] flex flex-col justify-center overflow-hidden border-b-2 border-[#FFD700]/45">
      ${sky('object-center', `<canvas data-ambient class="absolute inset-0 w-full h-full pointer-events-none"></canvas>
      <div class="relative mx-auto max-w-5xl px-4 py-16 text-center">
        <p class="font-arcade text-[10px] sm:text-xs tracking-[0.22em] text-[#FFE566] uppercase mb-5">Welcome to the New Year Time Capsule</p>
        <h1 class="font-pixel text-2xl sm:text-5xl leading-[1.35] text-pixel-shadow-blue">HAPPY NEW YEAR<span class="block mt-2 text-3xl sm:text-6xl text-[#FFD700]">2027!</span></h1>
        <p class="mt-5 text-sm sm:text-lg">Let's welcome 2027 with a sky full of dreams, colors, and new beginnings!<span class="block mt-1.5 text-[#FFE566] font-semibold">Your name in the sky. Your dreams beneath the tree.</span></p>
        <div class="mt-8 flex flex-wrap justify-center gap-3.5">${btn('to-form', 'CREATE YOUR 2027 WISH', true)}${linkBtn('#/wishing-tree', 'Visit Wishing Tree')}</div>
      </div>`)}
    </section>
    <section id="make-a-wish" class="scroll-mt-20 py-12 px-4">${wishForm()}</section>
    <section class="py-12 px-4 bg-[#0A1230]/80 border-y border-[#FFD700]/25">
      <div class="mx-auto max-w-[1380px] grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div class="lg:col-span-5 space-y-5">${heading('THE WISHING TREE', 'text-lg sm:text-2xl')}
          <p class="text-sm text-slate-300">Every bottle holds a dream. Every dream deserves its moment.</p>${countdownCard()}
          <div class="flex flex-wrap gap-3">${linkBtn('#/wishing-tree', 'Explore Full Tree', true)}${btn('open', 'Open a Bottle')}</div></div>
        <div class="lg:col-span-7" data-scene>${treeScene([], true)}</div>
      </div>
    </section>
    <section class="py-12 px-4"><div class="text-center mb-9">${heading('HOW SALUBONG 2027 WORKS')}</div>${pillars()}</section>`;
  shows.push(createFireworks($('[data-ambient]'), { mode: 'ambient' }));
  const current = visit;
  API.bottles(1, 7).then((r) => { if (current === visit) $('[data-scene]').innerHTML = treeScene(r.bottles, true); }).catch(() => {});
}

function fireworksPage() {
  const state = { mode: celebration?.fireworks_mode || 'automated', color: 'random', pattern: 'random' };
  const name = () => (celebration?.display_name || $('#preview-name')?.value || 'Friend').slice(0, 24);
  const chip = (group, value, label, style = '') => `<button type="button" data-${group}="${value}" aria-pressed="${value === 'random'}" ${style}
    class="px-2.5 py-1 min-w-6 min-h-6 font-arcade text-[10px] border-2 border-[#2B3F77] bg-[#0D1634] cursor-pointer aria-pressed:border-white">${label}</button>`;
  $('#main').innerHTML = `<section class="relative min-h-[620px] h-[calc(100vh-70px)] flex flex-col justify-between overflow-hidden">
    ${sky('object-bottom', `<canvas class="absolute inset-0 w-full h-full cursor-crosshair touch-manipulation" aria-label="Pixel fireworks sky"></canvas>
    <div data-count class="pointer-events-none absolute inset-0 flex items-center justify-center font-pixel text-6xl sm:text-8xl text-[#FFD700] text-pixel-shadow"></div>
    <div class="relative flex flex-wrap items-center justify-between gap-3 px-4 pt-5">
      <div class="flex gap-2">${btn('', 'Automated Show', false, 'data-mode="automated"')}${btn('', 'Manual Launch', false, 'data-mode="manual"')}</div>
      <div class="flex gap-2 items-center">${celebration ? '' : `<label class="voxel-panel-subtle px-2.5 py-1 font-arcade text-[9px]">Preview Name: <input id="preview-name" maxlength="24" value="Cebro" class="bg-transparent text-xs text-[#FFE566] w-28"></label>`}${btn('replay', 'Replay Show')}</div>
    </div>
    <div class="relative mx-auto w-full max-w-3xl px-4 pb-6 space-y-3">
      <div data-manual class="flex flex-col items-center gap-2.5 bg-[#070D24]/90 border-2 border-[#36C5FF]/60 p-3">
        <div class="flex flex-wrap justify-center gap-2">${[['random', 'Surprise'], ['burst', 'Starburst'], ['diamond', 'Diamond'], ['ring', 'Halo Ring'], ['willow', 'Gold Willow']].map(([v, l]) => chip('pattern', v, l)).join('')}</div>
        <div class="flex flex-wrap justify-center gap-2">${chip('color', 'random', 'MULTI')}${FIREWORK_COLORS.slice(0, 6).map((c) => chip('color', c, '', `style="background:${c}" aria-label="Color ${c}"`)).join('')}${btn('launch', 'LAUNCH!', true)}</div>
      </div>
      ${panel(`<p data-greet class="font-pixel text-xs sm:text-base text-[#FFE566] leading-relaxed"></p>
        <p class="mt-1.5 text-sm text-slate-200">${celebration ? 'Your wish is now sealed in the Wishing Tree!' : 'This show celebrates your name only — seal a wish to rest it beneath the tree.'}</p>
        <div class="mt-4 flex flex-wrap justify-center gap-3">${linkBtn('#/wishing-tree', 'View Wishing Tree', true)}${celebration ? btn('keycard', 'Show Bottle Keycard') : linkBtn('#/make-a-wish', 'Make a 2027 Wish')}</div>`, 'px-5 py-4 text-center')}
    </div>`)}</section>`;

  const canvas = $('canvas');
  let show;
  const start = () => {
    show?.destroy();
    $('[data-manual]').classList.toggle('hidden', state.mode !== 'manual');
    $('[data-greet]').textContent = `Happy New Year, ${name()}!`;
    $$('[data-mode]').forEach((b) => b.classList.toggle('text-[#FFD700]!', b.dataset.mode === state.mode));
    show = createFireworks(canvas, { mode: state.mode, name: name(), onCount: (n) => { const el = $('[data-count]'); if (el) el.textContent = n ?? ''; } });
  };
  shows.push({ destroy: () => show.destroy() });
  canvas.addEventListener('pointerdown', (e) => {
    if (state.mode !== 'manual') return;
    const r = canvas.getBoundingClientRect();
    show.launch(e.clientX - r.left, Math.min(r.height * 0.72, Math.max(r.height * 0.1, e.clientY - r.top)), state.color, state.pattern);
  });
  $('#main section').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    for (const group of ['pattern', 'color']) {
      if (b.dataset[group]) {
        state[group] = b.dataset[group];
        $$(`[data-${group}]`).forEach((x) => x.setAttribute('aria-pressed', x === b));
      }
    }
    if (b.dataset.mode) { state.mode = b.dataset.mode; start(); }
    if (b.dataset.action === 'replay') start();
    if (b.dataset.action === 'launch') show.launch(undefined, undefined, state.color, state.pattern);
  });
  $('#preview-name')?.addEventListener('change', start);
  start();
}

function treePage() {
  const size = 8;
  let page = 1;
  $('#main').innerHTML = `<div class="mx-auto max-w-[1380px] py-10 px-4 space-y-10">
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
      <div class="lg:col-span-5 space-y-5">${heading('THE WISHING TREE', 'text-xl sm:text-3xl')}
        <p class="text-slate-300">Tap any bottle beneath the tree to unlock it with a private access code.</p>${countdownCard()}
        <div class="flex flex-wrap gap-3">${btn('open', 'Open My Wishing Bottle', true)}${btn('refresh', 'Refresh')}</div></div>
      <div class="lg:col-span-7" data-scene>${treeScene([])}</div>
    </div>
    <section class="space-y-6">${heading('COMMUNITY BOTTLES')}
      <p class="text-sm text-slate-300">Approved public names only. Wishes stay sealed until January 1, 2028.${API.isOnline() ? '' : ' Demo mode includes six sample bottles.'}</p>
      <div data-list class="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4"></div><div data-pager class="flex justify-center items-center gap-3"></div></section>
    <section data-wishes class="hidden space-y-4">${heading('SHARED COMMUNITY WISHES')}<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4"></div></section>
  </div>`;

  const current = visit;
  async function load() {
    try {
      const r = await API.bottles(page, size);
      if (current !== visit) return;
      $('[data-scene]').innerHTML = treeScene(r.bottles);
      $('[data-list]').innerHTML = r.bottles.map((b) => panel(`${bottleArt(b.bottle_color, b.display_name, 'md', { unlocked: b.is_revealed, cls: 'mb-3' })}
        <h3 class="font-arcade text-sm font-bold truncate max-w-full">${esc(b.display_name)}</h3>
        <p class="mt-1 text-[11px] text-[#7DD3FC]">${b.is_revealed ? 'Unlock Eligible' : 'Sealed Until 2028'}</p><p class="mt-1 mb-3 text-[10px] text-slate-400">${date(b.submitted_at)}</p>
        ${btn('open', 'Unlock With Key', false, `data-id="${esc(b.id)}"`)}`, 'p-5 flex flex-col items-center text-center', true)).join('')
        || '<p class="col-span-full text-center text-slate-300">No public bottles yet.</p>';
      const pages = Math.max(1, Math.ceil(r.total / size));
      $('[data-pager]').innerHTML = pages < 2 ? '' : `${btn('prev', 'Prev', false, page <= 1 ? 'disabled' : '')}<span class="font-arcade text-xs">Page ${page} of ${pages}</span>${btn('next', 'Next', false, page >= pages ? 'disabled' : '')}`;
      if (r.is_revealed) {
        const wishes = await API.wishes();
        if (current !== visit) return;
        $('[data-wishes]').classList.remove('hidden');
        $('[data-wishes] div').innerHTML = wishes.map((w) => panel(`<p class="font-arcade text-xs text-[#FFE566]">${esc(w.display_name)}</p>
          <p class="mt-2 text-sm whitespace-pre-wrap break-words">${esc(w.wish_text)}</p>`, 'p-5', true)).join('') || '<p class="text-slate-300 text-sm">No shared wishes yet.</p>';
      }
    } catch (err) {
      if (current === visit) $('[data-list]').innerHTML = `<p class="col-span-full text-center text-[#FECACA]">Could not load bottles. Press Refresh to try again.</p>`;
    }
  }
  $('#main > div').addEventListener('click', (e) => {
    const action = e.target.closest('button')?.dataset.action;
    if (action === 'prev') page--;
    if (action === 'next') page++;
    if (['prev', 'next', 'refresh'].includes(action)) load();
  });
  load();
}

function countdownPage() {
  $('#main').innerHTML = `<div class="mx-auto max-w-4xl py-12 px-4 space-y-10">
    <div class="text-center space-y-3">${heading('NEW YEAR COUNTDOWN', 'text-xl sm:text-3xl')}<p class="text-slate-300">Every bottle opens at the same moment: <strong>${REVEAL_LABEL}</strong>.</p></div>
    ${countdownCard()}
    <div class="grid grid-cols-1 md:grid-cols-3 gap-4">${[['One Fixed Timestamp', 'Counted from a single UTC time. Refreshing never resets it.'],
      ['The Lock', API.isOnline() ? 'The server checks its own clock before returning any wish.' : 'Demo mode checks this device’s clock, so it is not a secure lock. Run server.js for that.'],
      ['Private By Default', 'Private wishes are never listed publicly, even after the reveal.']]
      .map(([t, p]) => panel(`<h2 class="font-arcade text-xs text-[#FFE566]">${t}</h2><p class="mt-2 text-xs text-slate-300">${p}</p>`, 'p-5', true)).join('')}</div>
    <div class="flex flex-wrap justify-center gap-3">${btn('open', 'Open Wishing Bottle', true)}${linkBtn('#/wishing-tree', 'View Wishing Tree')}${linkBtn('#/make-a-wish', 'Seal a Wish')}</div>
  </div>`;
}

function aboutPage() {
  $('#main').innerHTML = `<div class="mx-auto max-w-5xl py-12 px-4 space-y-10">
    <div class="text-center space-y-3">${heading('A CELEBRATION OF NEW BEGINNINGS', 'text-xl sm:text-3xl')}
      <p class="text-slate-300 max-w-2xl mx-auto">In Filipino tradition, <em>Salubong</em> means meeting and welcoming something meaningful. Greet 2027 together, then return on January 1, 2028 to rediscover how far you have come.</p></div>
    <img src="images/wishing-tree-voxel.jpg" alt="The voxel Wishing Tree" class="w-full max-h-80 object-cover border-2 border-[#FFD700]">
    ${pillars()}
    ${panel(`${heading('PRIVACY', 'text-sm')}<ul class="mt-3 list-disc pl-5 space-y-2 text-sm text-slate-300">
      <li>Fireworks only ever display your name.</li><li>Showing your name and sharing your wish are separate choices, both off by default.</li>
      <li>${API.isOnline() ? 'The server stores access codes as salted hashes. Whoever runs the server can read the stored wishes.' : 'Demo mode keeps wishes and codes unencrypted in this browser.'}</li></ul>`, 'p-6', true)}
  </div>`;
}

/* ---------- pop-ups ---------- */
let lastFocus = null;
function showModal(inner) {
  if (!$('#modal').firstChild) lastFocus = document.activeElement;
  $('#modal').innerHTML = `<div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-[#050918]/85 overflow-y-auto" role="dialog" aria-modal="true">
    ${panel(`<button type="button" data-action="close" aria-label="Close" class="absolute top-3 right-3 w-8 h-8 border border-[#FFD700]/45 cursor-pointer">✕</button>${inner}`,
      'w-full max-w-lg p-6 my-auto max-h-full overflow-y-auto animate-modal-enter text-center')}</div>`;
  $('#modal [data-action="close"]').focus();
}
const closeModal = () => { $('#modal').innerHTML = ''; lastFocus?.focus(); };

function keycard() {
  const c = celebration;
  const row = (label, key) => `<p class="mt-2 font-arcade text-[9px] text-slate-400 uppercase">${label}</p>
    <div class="flex gap-2"><code class="flex-1 break-all bg-[#0E183A] border border-[#2B3F77] px-2.5 py-1.5 text-xs">${esc(c[key])}</code>${btn('copy', 'Copy', false, `data-key="${key}"`)}</div>`;
  showModal(`${heading('YOUR WISH HAS BEEN SEALED!', 'text-xs sm:text-sm px-6')}
    <div class="my-3">${bottleArt(c.bottle_color, c.display_name, 'lg')}</div>
    <p class="text-sm">Come back on <strong class="text-[#FFE566]">${REVEAL_LABEL}</strong> to discover what you wished for.</p>
    <div class="mt-3 text-left border-2 border-[#FFD700]/65 bg-[#070D24] p-3">
      <p class="text-xs text-[#FFE566]"><strong>Save your private key now!</strong> It is shown only for this visit.</p>
      ${row('Bottle ID', 'id')}${row('Access Code', 'access_code')}
      <div class="mt-3 text-center">${btn('download', 'Download Keycard (.txt)')}</div></div>
    <div class="mt-4 flex justify-center gap-3">${linkBtn('#/wishing-tree', 'View Wishing Tree', true)}${btn('close', 'Stay Here')}</div>`);
}

function openBottle(id = '') {
  const input = (name, label, value, hint) => `<label class="block text-left font-arcade text-[11px] text-[#FFE566]">${label}
    <input name="${name}" value="${esc(value)}" placeholder="${hint}" autocomplete="off" class="voxel-input w-full mt-1.5 px-3 py-2.5 text-xs font-mono"></label>`;
  showModal(`${bottleArt('gold', '', 'lg')}${heading('OPEN YOUR WISHING BOTTLE', 'text-sm mt-3')}
    <p class="mt-2 mb-4 text-xs text-slate-300">Bottles stay locked until <strong>${REVEAL_LABEL}</strong>.</p>
    ${API.isOnline() ? '' : `<div class="mb-4 text-xs text-[#BAE6FD]">Want to preview the opening animation? ${btn('sample', 'Fill Sample Key')}</div>`}
    <form id="open-form" class="space-y-4">${input('bottle_id', 'Bottle ID', id, 'xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx')}${input('access_code', 'Private Access Code', '', 'SLB-XXXX-XXXX-XXXX-XXXX')}
      <p data-error role="alert" class="hidden bg-[#FF4545]/15 border border-[#FF4545]/70 p-2.5 text-xs text-[#FECACA]"></p>
      <button type="submit" class="voxel-btn-gold w-full py-3 font-arcade text-xs font-bold cursor-pointer">Verify &amp; Open Bottle</button></form>`);
}

function revealWish(w) {
  showModal(`${w.sample ? '<p class="mb-2 font-arcade text-[10px] text-[#BAE6FD]">Sample Demo Bottle Preview</p>' : ''}
    ${bottleArt(w.bottle_color, w.display_name, 'lg', { unlocked: true })}
    ${heading(`${esc(w.display_name)}'s 2027 Wish`, 'text-sm mt-4')}<p class="text-[11px] text-slate-400">Sealed on ${date(w.submitted_at)}</p>
    <div class="mt-5 bg-[#FEF3C7] text-[#271806] border-[3px] border-[#92400E] p-5 animate-scroll-unroll"><p class="font-medium whitespace-pre-wrap break-words">${esc(w.wish_text)}</p></div>
    <div class="mt-5">${btn('close', 'Close Scroll', true)}</div>`);
}

function downloadKeycard() {
  const c = celebration;
  const text = ['SALUBONG 2027 — WISHING BOTTLE KEYCARD', '', `Display Name: ${c.display_name}`, `Bottle ID:    ${c.id}`,
    `Access Code:  ${c.access_code}`, `Unlock Time:  ${REVEAL_LABEL}`,
    `Storage:      ${API.isOnline() ? 'SALUBONG server' : 'This browser only'}`, '', 'Keep this file PRIVATE.'].join('\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type: 'text/plain' }));
  a.download = `salubong-2027-key-${c.id.slice(0, 8)}.txt`;
  a.click();
  URL.revokeObjectURL(a.href);
}

/* ---------- navigation and events ---------- */
const NAV = [['', 'Home', 'house'], ['make-a-wish', 'Make a Wish', 'star'], ['fireworks', 'Fireworks Show', 'sparkles'],
  ['wishing-tree', 'Wishing Tree', 'tree-pine'], ['countdown', 'Countdown', 'clock'], ['about', 'About', 'info']];
const PAGES = { fireworks: fireworksPage, 'wishing-tree': treePage, countdown: countdownPage, about: aboutPage };

function chrome(route) {
  const links = (cls) => NAV.map(([path, label, i]) => `<a href="#/${path}" ${path === route ? 'aria-current="page"' : ''}
    class="${cls} items-center gap-1.5 px-3 py-2 font-arcade text-[11px] border border-transparent hover:text-[#FFD700] aria-[current=page]:bg-[#FFD700] aria-[current=page]:text-[#140E02]">${icon(i, 'w-3.5 h-3.5')}${label}</a>`).join('');
  $('#header').innerHTML = `<div class="mx-auto flex max-w-[1380px] items-center justify-between gap-4 px-4 py-3">
      <a href="#/" class="font-pixel text-sm text-[#FFD700] text-pixel-shadow">SALUBONG 2027${API.isOnline() ? '' : ' <span class="hidden sm:inline font-arcade text-[9px] text-[#7DD3FC]">LOCAL DEMO</span>'}</a>
      <nav aria-label="Main navigation" class="hidden lg:flex gap-1.5">${links('inline-flex')}</nav>
      <button type="button" data-action="menu" aria-label="Menu" aria-expanded="false" class="lg:hidden px-3 py-1 border-2 border-[#FFD700]/60 text-[#FFD700]">☰</button>
    </div><nav data-menu aria-label="Mobile navigation" class="hidden lg:hidden px-4 pb-3 space-y-1">${links('flex')}</nav>`;
  $('#footer').innerHTML = `<div class="text-center space-y-2"><p class="font-pixel text-[11px] text-[#FFD700] leading-relaxed">MADE TO CELEBRATE. BUILT ON WISHES.</p>
    <p class="text-sm text-slate-300">Your name in the sky. Your dreams beneath the tree. See you on <strong class="text-[#FFD700]">January 1, 2028</strong>.</p>
    <p class="text-[11px] text-slate-500">Original voxel-inspired celebration. Not affiliated with Minecraft or Mojang.</p></div>`;
}

function route() {
  const name = location.hash.replace(/^#\/?/, '');
  visit++;
  shows.forEach((s) => s.destroy());
  shows = [];
  $('#modal').innerHTML = '';
  chrome(name);
  (PAGES[name] || homePage)();
  tick();
  if (name === 'make-a-wish') $('#make-a-wish').scrollIntoView(); else window.scrollTo(0, 0);
  if (showKeycard) { showKeycard = false; keycard(); }
}

document.addEventListener('click', async (e) => {
  if (e.target.closest('a[href="#/make-a-wish"]') && location.hash === '#/make-a-wish') $('#make-a-wish').scrollIntoView({ behavior: 'smooth' });
  const el = e.target.closest('[data-action]');
  if (!el) return;
  const action = el.dataset.action;
  if (action === 'menu') el.setAttribute('aria-expanded', !$('[data-menu]').classList.toggle('hidden'));
  if (action === 'to-form') $('#make-a-wish').scrollIntoView({ behavior: 'smooth' });
  if (action === 'open') openBottle(el.dataset.id);
  if (action === 'close') closeModal();
  if (action === 'keycard') keycard();
  if (action === 'download') downloadKeycard();
  if (action === 'sample') { $('#open-form [name=bottle_id]').value = SAMPLE_ID; $('#open-form [name=access_code]').value = SAMPLE_CODE; }
  if (action === 'copy') {
    try { await navigator.clipboard.writeText(celebration[el.dataset.key]); el.textContent = 'Copied'; }
    catch { el.textContent = 'Select text'; }
  }
});
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && $('#modal').firstChild) closeModal(); });
document.addEventListener('input', (e) => {
  const counter = e.target.id && $(`[data-counter="${e.target.id}"]`);
  if (counter) counter.textContent = `${e.target.value.length} / ${e.target.maxLength}`;
});

document.addEventListener('submit', async (e) => {
  e.preventDefault();
  const form = e.target;
  const button = $('[type=submit]', form);
  const error = $('[data-error]', form);
  const fields = new FormData(form);
  const fail = (message) => { error.textContent = message; error.classList.remove('hidden'); };
  if (button.disabled) return;
  error.classList.add('hidden');
  button.disabled = true;
  const current = visit;
  try {
    if (form.id === 'open-form') {
      const wish = await API.open(fields.get('bottle_id'), fields.get('access_code'));
      if (form.isConnected) revealWish(wish);
    } else {
      const input = {
        display_name: fields.get('display_name').trim().replace(/\s+/g, ' '),
        wish_text: fields.get('wish_text').trim(),
        fireworks_mode: fields.get('fireworks_mode'),
        bottle_color: fields.get('bottle_color'),
        show_name_publicly: fields.has('show_name_publicly'),
        share_wish_after_reveal: fields.has('share_wish_after_reveal'),
      };
      if (!input.display_name) return fail('Please enter your name (1 to 24 characters).');
      if (!input.wish_text) return fail('Please write your wish (1 to 300 characters).');
      const { wish_text, ...safe } = await API.seal(input); // drop the wish from memory
      celebration = safe;
      form.reset();
      showKeycard = true;
      if (current === visit) location.hash = '#/fireworks';
      else route();
    }
  } catch (err) {
    fail(err.message);
  } finally {
    button.disabled = false;
  }
});

API.ready.then(() => {
  window.addEventListener('hashchange', route);
  route();
  setInterval(tick, 1000);
});
