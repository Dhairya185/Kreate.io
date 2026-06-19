/* ============================================================
   KREATE.IO — Application Logic (Desktop)
   ============================================================ */

'use strict';

// ── Page Router ──────────────────────────────────────────────
const PAGES = {
  landing:   'page-landing',
  library:   'page-library',
  map:       'page-map',
  synthesis: 'page-synthesis'
};

const NAV_ITEMS = {
  landing:   'nav-landing',
  library:   'nav-library',
  map:       'nav-map',
  synthesis: 'nav-synthesis'
};

let currentPage = 'landing';

function navigateTo(pageName) {
  if (!PAGES[pageName] || pageName === currentPage) return;

  const outEl = document.getElementById(PAGES[currentPage]);
  const inEl  = document.getElementById(PAGES[pageName]);

  outEl.classList.remove('active');
  outEl.classList.add('exit');
  setTimeout(() => outEl.classList.remove('exit'), 500);

  inEl.classList.add('active');
  currentPage = pageName;
  inEl.scrollTop = 0;

  // Update sidebar active state
  Object.values(NAV_ITEMS).forEach(id => {
    const el = document.getElementById(id);
    if (el) el.classList.remove('active');
  });
  const activeNav = document.getElementById(NAV_ITEMS[pageName]);
  if (activeNav) activeNav.classList.add('active');

  // Trigger page-specific init
  if (pageName === 'library')   initLibraryWaveforms();
  if (pageName === 'map')       initVectorMap();
  if (pageName === 'synthesis') initSynthesis();
}

// ── Waveform Painter ─────────────────────────────────────────
function drawWaveform(canvasId, opts = {}) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bars   = opts.bars   || 40;
  // Default: dark bars for light background, blue for active
  const color  = opts.color  || '#111111';
  const color2 = opts.color2 || null;
  const empty  = opts.empty  || false;

  const barW = (w / bars) * 0.55;
  const gap  = (w / bars) * 0.45;

  for (let i = 0; i < bars; i++) {
    const x = i * (barW + gap);
    let amp;
    if (empty) {
      amp = 0.06 + Math.sin(i * 1.7) * 0.04 + 0.02;
    } else {
      const seed = Math.sin(i * 2.3 + (opts.seed || 0)) * 0.5 + 0.5;
      amp = 0.1 + seed * 0.85;
    }
    const barH = Math.max(3, h * amp);
    const y = (h - barH) / 2;

    if (color2) {
      const grad = ctx.createLinearGradient(0, y, 0, y + barH);
      grad.addColorStop(0, color);
      grad.addColorStop(1, color2);
      ctx.fillStyle = grad;
    } else {
      ctx.fillStyle = color;
    }

    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 2);
    ctx.fill();
  }
}

// ── Animated Waveform ─────────────────────────────────────────
const liveWaveforms = {};

function startLiveWaveform(canvasId, opts = {}) {
  stopLiveWaveform(canvasId);
  let frame = 0;
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  const bars  = opts.bars  || 36;
  const color = opts.color || '#4F8EF7'; // Blue for playing state

  function tick() {
    ctx.clearRect(0, 0, w, h);
    const barW = (w / bars) * 0.55;
    const gap  = (w / bars) * 0.45;
    for (let i = 0; i < bars; i++) {
      const x   = i * (barW + gap);
      const t   = frame * 0.04;
      const amp = 0.15 + (Math.sin(i * 0.6 + t) * 0.3 + Math.sin(i * 1.2 - t * 1.4) * 0.2 + 0.5) * 0.65;
      const barH = Math.max(3, h * amp);
      const y = (h - barH) / 2;

      // Active bars: solid color; dim bars: transparent fill
      const isActive = i % 5 < 3;
      ctx.fillStyle = isActive ? color : color + '60';
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 2);
      ctx.fill();
    }
    frame++;
    liveWaveforms[canvasId] = requestAnimationFrame(tick);
  }
  tick();
}

function stopLiveWaveform(canvasId) {
  if (liveWaveforms[canvasId]) {
    cancelAnimationFrame(liveWaveforms[canvasId]);
    delete liveWaveforms[canvasId];
  }
}

// ── Library Page ─────────────────────────────────────────────
function initLibraryWaveforms() {
  // Active/new: blue. Playing: solid blue live. Inactive: dark bars at low height
  drawWaveform('wv1', { bars: 24, color: '#111111', seed: 1 });
  drawWaveform('wv2', { bars: 24, color: '#111111', seed: 5 });
  startLiveWaveform('wv3', { bars: 24, color: '#4F8EF7' }); // playing = blue live
  drawWaveform('wv4', { bars: 24, color: '#bbbbbb', empty: true });
  drawWaveform('wv5', { bars: 24, color: '#bbbbbb', empty: true });
  drawWaveform('wv6', { bars: 24, color: '#bbbbbb', empty: true });

  // Detail panel waveform — blue bars on light bg
  drawWaveform('detail-wv', { bars: 52, color: '#4F8EF7', color2: '#4F8EF780', seed: 1 });
}

// ── Asset Selection (Library detail panel) ───────────────────
function selectAsset(rowEl, name, meta, color) {
  document.querySelectorAll('.asset-row').forEach(r => r.classList.remove('active-row'));
  rowEl.classList.add('active-row');

  const nameEl = document.getElementById('detail-name');
  const metaEl = document.getElementById('detail-meta');
  if (nameEl) nameEl.textContent = name;
  if (metaEl) metaEl.textContent = meta.toUpperCase() + ' · 48kHz';

  setTimeout(() => {
    // Always use blue for detail panel in light theme
    drawWaveform('detail-wv', { bars: 52, color: '#4F8EF7', color2: '#4F8EF780', seed: Math.floor(Math.random() * 10) });
  }, 50);
}

// ── Synthesis Page ───────────────────────────────────────────
let synthPlaying = false;
let synthTimerInterval = null;
let videoProgress = 0;

function initSynthesis() {
  // Master: blue (active). L/R channels: dark at lower opacity
  drawWaveform('master-wv', { bars: 60, color: '#4F8EF7', color2: '#4F8EF780', seed: 10 });
  drawWaveform('l-wv',      { bars: 60, color: '#4F8EF7', seed: 3 });
  drawWaveform('r-wv',      { bars: 60, color: '#4F8EF7', seed: 7 });
  startLiveWaveform('iter-wv1', { bars: 22, color: '#4F8EF7' });
  drawFreqSpectrum('freq-canvas');
}

function drawFreqSpectrum(canvasId) {
  const canvas = document.getElementById(canvasId);
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  const w = canvas.width, h = canvas.height;
  ctx.clearRect(0, 0, w, h);

  const bands = 36;
  const barW  = (w / bands) * 0.65;
  const gap   = (w / bands) * 0.35;

  for (let i = 0; i < bands; i++) {
    const x    = i * (barW + gap);
    const seed = Math.sin(i * 1.7) * 0.5 + 0.5;
    const amp  = 0.05 + seed * 0.9;
    const barH = h * amp;
    const y    = h - barH;

    const isAnomaly = i === 10 || i === 11 || i === 22 || i === 23;
    const grad = ctx.createLinearGradient(0, y, 0, h);
    if (isAnomaly) {
      grad.addColorStop(0, '#a855f7');
      grad.addColorStop(1, '#7c3aed33');
    } else {
      grad.addColorStop(0, '#4F8EF7');
      grad.addColorStop(1, '#4F8EF722');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.roundRect(x, y, barW, barH, 2);
    ctx.fill();
  }
}

// Video Playback Simulation
document.addEventListener('DOMContentLoaded', () => {
  const videoPlayBtn = document.getElementById('video-play-btn');
  if (videoPlayBtn) {
    videoPlayBtn.addEventListener('click', toggleVideo);
  }
});

function toggleVideo() {
  synthPlaying = !synthPlaying;
  const btn  = document.getElementById('video-play-btn');
  const prog = document.getElementById('timeline-progress');

  if (synthPlaying) {
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><rect x="6" y="4" width="4" height="16" fill="white"/><rect x="14" y="4" width="4" height="16" fill="white"/></svg>';
    synthTimerInterval = setInterval(() => {
      videoProgress = Math.min(100, videoProgress + 0.5);
      if (prog) prog.style.width = videoProgress + '%';
      if (videoProgress >= 100) {
        videoProgress = 0;
        synthPlaying = false;
        clearInterval(synthTimerInterval);
        btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><polygon points="5,3 19,12 5,21" fill="white"/></svg>';
      }
    }, 100);
  } else {
    clearInterval(synthTimerInterval);
    btn.innerHTML = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none"><polygon points="5,3 19,12 5,21" fill="white"/></svg>';
  }
}

// Gain Slider
document.addEventListener('DOMContentLoaded', () => {
  const gainSlider = document.getElementById('gain-slider');
  const gainValue  = document.getElementById('gain-value');
  if (gainSlider) {
    gainSlider.addEventListener('input', () => {
      const v = parseFloat(gainSlider.value);
      gainValue.textContent = (v >= 0 ? '+' : '') + v.toFixed(1) + 'dB';
      const pct = ((v + 60) / 72) * 100;
      gainSlider.style.background = `linear-gradient(to right, var(--blue) ${pct}%, var(--border-dark) ${pct}%)`;
    });
  }

  // Version tab switching
  ['ver-v1', 'ver-v2', 'ver-v3'].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) {
      btn.addEventListener('click', () => {
        document.querySelectorAll('.ver-tab').forEach(t => t.classList.remove('active'));
        btn.classList.add('active');
      });
    }
  });

  // Hero search
  const searchBtn  = document.getElementById('btn-search-now');
  const searchInp  = document.getElementById('hero-search-input');
  const heroBtn    = document.getElementById('btn-search-hero');
  const heroInp    = document.getElementById('hero-search-input-main');

  function doSearch(inputEl) {
    if (inputEl && inputEl.value.trim()) navigateTo('library');
  }

  if (searchBtn) searchBtn.addEventListener('click', () => doSearch(searchInp || heroInp));
  if (heroBtn)   heroBtn.addEventListener('click', () => doSearch(heroInp || searchInp));
  if (searchInp) searchInp.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(searchInp); });
  if (heroInp)   heroInp.addEventListener('keydown', e => { if (e.key === 'Enter') doSearch(heroInp); });

  // Lib search shortcut
  const libSearch = document.getElementById('lib-search-btn');
  if (libSearch) {
    libSearch.addEventListener('click', () => {
      const inp = document.getElementById('lib-search-input');
      if (inp) inp.focus();
    });
  }

  // Parallax on hero
  document.addEventListener('mousemove', (e) => {
    const shapes = document.querySelectorAll('.shape');
    const cx = window.innerWidth / 2, cy = window.innerHeight / 2;
    const dx = (e.clientX - cx) / cx, dy = (e.clientY - cy) / cy;
    shapes.forEach((s, i) => {
      const d = (i % 3 + 1) * 5;
      s.style.transform = `translate(${dx * d}px, ${dy * d}px)`;
    });
  });
});

// Iteration card selection
function selectIter(el) {
  document.querySelectorAll('.iter-card').forEach(c => c.classList.remove('active-iter'));
  el.classList.add('active-iter');
}

// ── Vector Map ──────────────────────────────────────────────
let mapCtx, mapW, mapH, mapAnimFrame, mapZoom = 1;
let mapDragging = false, mapDragStart = { x: 0, y: 0 }, mapOffset = { x: 0, y: 0 };

const MAP_ASSETS = [
  { id: 'HYPER_SNARE_01',    x: 0.52, y: 0.22, color: '#4F8EF7', size: 9,  cluster: 'Percussion / Harsh'   },
  { id: 'Digital_Scatter_X', x: 0.72, y: 0.58, color: '#a855f7', size: 7,  cluster: 'Synthetic / Scatter'  },
  { id: 'Thunder_Clap',      x: 0.30, y: 0.38, color: '#22d3ee', size: 8,  cluster: 'Percussion / Impact'  },
  { id: 'Ethereal_Whips_01', x: 0.65, y: 0.30, color: '#4ade80', size: 6,  cluster: 'Stinger / Organic'    },
  { id: 'Dystopian_Drone',   x: 0.20, y: 0.65, color: '#fb923c', size: 7,  cluster: 'Drone / Dark'         },
  { id: 'Vocal_Chop_A_Min',  x: 0.45, y: 0.72, color: '#f87171', size: 6,  cluster: 'Vocal / Melodic'      },
  { id: 'Kick_Impact',       x: 0.80, y: 0.42, color: '#facc15', size: 6,  cluster: 'Percussion / Sub'     },
  { id: 'Ambient_Pad_01',    x: 0.15, y: 0.28, color: '#818cf8', size: 5,  cluster: 'Ambient / Soft'       },
  { id: 'Glitch_Seq_03',     x: 0.58, y: 0.48, color: '#34d399', size: 5,  cluster: 'Synthetic / Glitch'   },
];

function initVectorMap() {
  const canvas = document.getElementById('vector-map-canvas');
  if (!canvas) return;

  function resize() {
    const container = canvas.parentElement;
    canvas.width  = container.clientWidth;
    canvas.height = container.clientHeight;
    mapW = canvas.width;
    mapH = canvas.height;
  }

  resize();
  mapCtx = canvas.getContext('2d');

  // Mouse drag
  canvas.addEventListener('mousedown',  (e) => { mapDragging = true; mapDragStart = { x: e.clientX - mapOffset.x, y: e.clientY - mapOffset.y }; });
  canvas.addEventListener('mousemove',  (e) => { if (!mapDragging) return; mapOffset.x = e.clientX - mapDragStart.x; mapOffset.y = e.clientY - mapDragStart.y; });
  canvas.addEventListener('mouseup',   () => { mapDragging = false; });
  canvas.addEventListener('mouseleave',() => { mapDragging = false; });

  // Click for asset detail
  canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const mx = (e.clientX - rect.left - mapOffset.x) / mapZoom;
    const my = (e.clientY - rect.top  - mapOffset.y) / mapZoom;
    for (const node of MAP_ASSETS) {
      const nx = node.x * mapW;
      const ny = node.y * mapH;
      const dist = Math.hypot(mx - nx, my - ny);
      if (dist < node.size * 3.5) {
        showAssetSheet(node);
        return;
      }
    }
  });

  // Scroll to zoom
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    mapZoom = Math.max(0.5, Math.min(5, mapZoom - e.deltaY * 0.001));
    const slider = document.getElementById('map-zoom');
    if (slider) slider.value = mapZoom;
    updateZoomSlider(slider);
  }, { passive: false });

  // Zoom slider
  const zoomSlider = document.getElementById('map-zoom');
  if (zoomSlider) {
    zoomSlider.addEventListener('input', () => {
      mapZoom = parseFloat(zoomSlider.value);
      updateZoomSlider(zoomSlider);
    });
  }

  if (mapAnimFrame) cancelAnimationFrame(mapAnimFrame);
  let tick = 0;

  function draw() {
    mapCtx.clearRect(0, 0, mapW, mapH);
    mapCtx.save();
    mapCtx.translate(mapOffset.x, mapOffset.y);
    mapCtx.scale(mapZoom, mapZoom);
    drawMapGrid();
    drawMapConnections();
    drawMapNodes(tick);
    mapCtx.restore();
    tick++;
    mapAnimFrame = requestAnimationFrame(draw);
  }

  draw();
  setTimeout(() => showAssetSheet(MAP_ASSETS[0]), 400);
}

function updateZoomSlider(slider) {
  if (!slider) return;
  const pct = ((parseFloat(slider.value) - 1) / 4) * 100;
  slider.style.background = `linear-gradient(to right, var(--blue) ${pct}%, var(--border-dark) ${pct}%)`;
}

function drawMapGrid() {
  const cols = 10, rows = 12;
  const cellW = mapW / cols;
  const cellH = mapH / rows;
  // Light theme: subtle dark lines on light background (matches screenshot)
  mapCtx.strokeStyle = 'rgba(0,0,0,0.06)';
  mapCtx.lineWidth = 1;
  for (let c = 0; c <= cols; c++) {
    mapCtx.beginPath();
    mapCtx.moveTo(c * cellW, 0);
    mapCtx.lineTo(c * cellW, mapH);
    mapCtx.stroke();
  }
  for (let r = 0; r <= rows; r++) {
    mapCtx.beginPath();
    mapCtx.moveTo(0, r * cellH);
    mapCtx.lineTo(mapW, r * cellH);
    mapCtx.stroke();
  }
}

function drawMapConnections() {
  const pairs = [[0,2],[0,6],[1,4],[1,8],[2,5],[3,7],[3,0],[5,8]];
  pairs.forEach(([a, b]) => {
    const na = MAP_ASSETS[a], nb = MAP_ASSETS[b];
    if (!na || !nb) return;
    // Light theme: use the node color at lower opacity for connections
    mapCtx.strokeStyle = na.color + '55';
    mapCtx.lineWidth = 1;
    mapCtx.setLineDash([4, 6]);
    mapCtx.beginPath();
    mapCtx.moveTo(na.x * mapW, na.y * mapH);
    mapCtx.lineTo(nb.x * mapW, nb.y * mapH);
    mapCtx.stroke();
    mapCtx.setLineDash([]);
  });
}

function drawMapNodes(tick) {
  MAP_ASSETS.forEach((node, idx) => {
    const x = node.x * mapW;
    const y = node.y * mapH;
    const pulse = Math.sin(tick * 0.05 + idx * 0.8) * 1.5;
    const size  = node.size + pulse;

    // Subtle outer halo (lighter for light theme)
    const grad = mapCtx.createRadialGradient(x, y, 0, x, y, size * 3.5);
    grad.addColorStop(0, node.color + '40');
    grad.addColorStop(1, node.color + '00');
    mapCtx.fillStyle = grad;
    mapCtx.beginPath();
    mapCtx.arc(x, y, size * 3.5, 0, Math.PI * 2);
    mapCtx.fill();

    // Core dot — solid, visible on light bg
    mapCtx.fillStyle = node.color;
    mapCtx.beginPath();
    mapCtx.arc(x, y, size, 0, Math.PI * 2);
    mapCtx.fill();

    // White center for larger nodes
    if (node.size >= 8) {
      mapCtx.fillStyle = 'rgba(255,255,255,0.5)';
      mapCtx.beginPath();
      mapCtx.arc(x, y, size * 0.35, 0, Math.PI * 2);
      mapCtx.fill();
    }

    // Selection ring for active node
    if (idx === 0) {
      mapCtx.strokeStyle = node.color + 'aa';
      mapCtx.lineWidth = 1.5;
      mapCtx.beginPath();
      mapCtx.arc(x, y, size + 5 + pulse, 0, Math.PI * 2);
      mapCtx.stroke();
    }
  });
}

function showAssetSheet(node) {
  const title = document.getElementById('sheet-title');
  const sub   = document.getElementById('sheet-subtitle');
  if (title) title.textContent = node.id;
  if (sub)   sub.textContent   = 'Cluster: ' + node.cluster;

  setTimeout(() => {
    // In light theme, always use blue waveform in the detail sheet
    drawWaveform('sheet-wv', { bars: 52, color: '#4F8EF7', color2: '#4F8EF770', seed: MAP_ASSETS.indexOf(node) });
  }, 50);
}

function closeSheet() {
  const sheet = document.getElementById('asset-sheet');
  if (sheet) sheet.style.display = 'none';
}
