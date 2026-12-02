(() => {
  'use strict';

  const DATA = window.TETANGGA_MAP_DATA;
  if (!DATA) {
    console.error('TETANGGA_MAP_DATA tidak ditemukan. Jalankan scripts/sync_poi.py terlebih dahulu.');
    return;
  }

  const SVG_NS = 'http://www.w3.org/2000/svg';

  // ==================== CARTOON SOUND EFFECTS (Web Audio API — 0 KB!) ====================
  const SoundFX = (() => {
    let ctx = null;
    let enabled = true;
    try {
      const saved = localStorage.getItem('tetangga_sfx_enabled');
      if (saved === 'false') enabled = false;
    } catch (_) {}

    function ensureCtx() {
      if (!enabled) return null;
      if (!ctx) {
        const AudioCtx = window.AudioContext || window.webkitAudioContext;
        if (!AudioCtx) return null;
        ctx = new AudioCtx();
      }
      if (ctx.state === 'suspended') {
        ctx.resume().catch(() => {});
      }
      return ctx;
    }

    // Playful cartoon "pop / bloop" when tapping a POI icon or chip
    function playClick() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(420, now);
      osc.frequency.exponentialRampToValueAtTime(860, now + 0.065);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.16, now + 0.01);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.085);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.09);
    }

    // Cute cartoon "tip-tap" footstep synced with orang.png's waddle steps!
    function playStep(stepIndex) {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const isRight = stepIndex % 2 === 1;

      // Bouncy cartoon woodblock/boop tone alternating left/right pitch
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'triangle';
      const baseFreq = isRight ? 540 : 460;
      const endFreq = isRight ? 330 : 280;
      osc.frequency.setValueAtTime(baseFreq, now);
      osc.frequency.exponentialRampToValueAtTime(endFreq, now + 0.048);

      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.11, now + 0.007);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.056);

      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.06);
    }

    // Cheerful 2-note "ting-ding!" arrival chime when reaching the POI
    function playArrive() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const notes = [
        { freq: 783.99, start: 0.0, dur: 0.16, vol: 0.12 },   // G5
        { freq: 1046.5, start: 0.085, dur: 0.28, vol: 0.14 }, // C6
      ];
      for (const n of notes) {
        const osc = c.createOscillator();
        const gain = c.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(n.freq, now + n.start);
        gain.gain.setValueAtTime(0.001, now + n.start);
        gain.gain.linearRampToValueAtTime(n.vol, now + n.start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.001, now + n.start + n.dur);
        osc.connect(gain);
        gain.connect(c.destination);
        osc.start(now + n.start);
        osc.stop(now + n.start + n.dur + 0.02);
      }
    }

    // Soft gentle downward "bloop" when returning to Home
    function playBack() {
      const c = ensureCtx();
      if (!c) return;
      const now = c.currentTime;
      const osc = c.createOscillator();
      const gain = c.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(260, now + 0.11);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.linearRampToValueAtTime(0.1, now + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.12);
      osc.connect(gain);
      gain.connect(c.destination);
      osc.start(now);
      osc.stop(now + 0.13);
    }

    return {
      isEnabled: () => enabled,
      toggle() {
        enabled = !enabled;
        try {
          localStorage.setItem('tetangga_sfx_enabled', String(enabled));
        } catch (_) {}
        if (enabled) playClick();
        return enabled;
      },
      playClick,
      playStep,
      playArrive,
      playBack,
    };
  })();

  // ==================== DOM REFERENCES ====================
  const topBar = document.getElementById('top-bar');
  const topBarText = document.getElementById('top-bar-text');
  const filterChipsContainer = document.getElementById('filter-chips');
  const mapStage = document.getElementById('map-stage');
  const mapSvg = document.getElementById('map-svg');
  const roadsCasingGroup = document.getElementById('roads-casing');
  const roadsFillGroup = document.getElementById('roads-fill');
  const routePreviewPath = document.getElementById('route-preview');
  const routeGlowPath = document.getElementById('route-glow');
  const routeMainPath = document.getElementById('route-main');
  const routeCorePath = document.getElementById('route-core');
  const streetLabelsLayer = document.getElementById('street-labels-layer');
  const poiLeadersLayer = document.getElementById('poi-leaders-layer');
  const homeLayer = document.getElementById('home-layer');
  const poisLayer = document.getElementById('pois-layer');
  const walkerLayer = document.getElementById('walker-layer');
  const walkerBob = document.getElementById('walker-bob');

  const detailBackdrop = document.getElementById('detail-backdrop');
  const poiDetail = document.getElementById('poi-detail');
  const detailIcon = document.getElementById('detail-icon');
  const detailCategory = document.getElementById('detail-category');
  const detailDistance = document.getElementById('detail-distance');
  const detailName = document.getElementById('detail-name');
  const detailDesc = document.getElementById('detail-desc');
  const detailGmapsLink = document.getElementById('detail-gmaps-link');
  const detailThumb = document.getElementById('detail-thumb');
  const detailGmapsTitle = document.getElementById('detail-gmaps-title');
  const detailGmapsAddr = document.getElementById('detail-gmaps-addr');
  const detailWalkNote = document.getElementById('detail-walk-note');

  const bottomPillText = document.getElementById('bottom-pill-text');
  const recenterBtn = document.getElementById('recenter-btn');
  const soundBtn = document.getElementById('sound-btn');
  const soundIconOn = document.getElementById('sound-icon-on');
  const soundIconOff = document.getElementById('sound-icon-off');

  // ==================== FILTER GROUPING ====================
  const FILTER_GROUPS = [
    { id: 'all', label: 'Semua', match: () => true },
    { id: 'kopi', label: 'Kopi', cats: ['kopi'] },
    { id: 'makan', label: 'Makan', cats: ['masakan_indonesia', 'bakmi', 'bubur', 'dimsum', 'sate', 'kebab'] },
    { id: 'kue', label: 'Kue & Jajan', cats: ['kue', 'roti', 'jajanan'] },
    { id: 'belanja', label: 'Belanja', cats: ['belanja'] },
    { id: 'taman', label: 'Taman', cats: ['taman'] },
    { id: 'masjid', label: 'Masjid', cats: ['masjid'] },
    { id: 'apotek', label: 'Apotek', cats: ['apotek'] },
  ];

  // Application State
  const state = {
    mode: 'home', // 'home' | 'walking' | 'detail'
    activeFilter: 'all',
    activePoi: null,
    walkAnimId: null,
    camAnimId: null,
    viewBox: { x: 0, y: 0, w: 1200, h: 1200 },
    homeViewBox: { x: 0, y: 0, w: 1200, h: 1200 },
    userPanned: false,
    isDragging: false,
    dragMoved: false,
    dragStart: null,
    dragStartVB: null,
    pointers: new Map(),
    pinchStartDist: 0,
    pinchStartVB: null,
  };

  const poiElements = new Map();
  const leaderElements = new Map();
  let activeFiltersList = [];

  // Helpers
  function elSvg(tag, attrs = {}) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const [k, v] of Object.entries(attrs)) {
      el.setAttribute(k, String(v));
    }
    return el;
  }

  function pointsToPath(pts) {
    if (!pts || pts.length < 2) return '';
    let d = `M ${pts[0][0]} ${pts[0][1]}`;
    for (let i = 1; i < pts.length; i++) {
      d += ` L ${pts[i][0]} ${pts[i][1]}`;
    }
    return d;
  }

  function formatCategory(cat) {
    return (cat || '').replace(/_/g, ' ');
  }

  function formatDistanceKm(poi) {
    const km = poi.distanceKm;
    if (typeof km !== 'number') return '';
    const formatted = km < 1 ? km.toFixed(2).replace('.', ',') : km.toFixed(2).replace(/0$/, '').replace('.', ',');
    return `${formatted} km dari TeTangGa`;
  }

  function easeInOutCubic(t) {
    return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
  }

  function poiMatchesFilter(poi, filterId) {
    if (filterId === 'all') return true;
    const grp = activeFiltersList.find((f) => f.id === filterId);
    if (!grp) return true;
    const catLow = (poi.category || '').toLowerCase();
    return grp.cats ? grp.cats.includes(catLow) : true;
  }

  // Compute responsive home viewBox centered on TeTangGa Bandung while keeping
  // visible POIs comfortably inside the screen and avoiding blank edges outside the road network
  function computeHomeViewBox(filterId = state.activeFilter) {
    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(400, window.innerHeight);
    const aspect = vw / vh;
    const [cx, cy] = DATA.meta.center;
    const maxRoadHalf = (DATA.meta.svgSize / 2) - 24;

    const visiblePois = DATA.pois.filter((p) => poiMatchesFilter(p, filterId));
    const targetPois = visiblePois.length > 0 ? visiblePois : DATA.pois;

    const maxXOff = Math.max(220, ...targetPois.map((p) => Math.abs(p.displayX - cx))) + 115;
    const maxYOff = Math.max(220, ...targetPois.map((p) => Math.abs(p.displayY - cy))) + 125;

    let halfW, halfH;
    if (maxXOff / maxYOff > aspect) {
      halfW = maxXOff;
      halfH = halfW / aspect;
    } else {
      halfH = maxYOff;
      halfW = halfH * aspect;
    }

    let viewCenterX = cx;
    let viewCenterY = cy;

    // Keep edges inside road network
    if (halfH > maxRoadHalf) {
      halfH = maxRoadHalf;
      halfW = halfH * aspect;
      const minPoiX = Math.min(...targetPois.map((p) => p.displayX), cx) - 72;
      const maxPoiX = Math.max(...targetPois.map((p) => p.displayX), cx) + 72;
      if (cx - halfW > minPoiX) viewCenterX = minPoiX + halfW;
      if (viewCenterX + halfW < maxPoiX) viewCenterX = (minPoiX + maxPoiX) / 2;
    }
    if (halfW > maxRoadHalf) {
      halfW = maxRoadHalf;
      halfH = halfW / aspect;
    }

    // Offset slightly for the top corporate header + filter bar
    const topBarOffsetRatio = (topBar.offsetHeight || 96) / vh;
    const yShift = -(halfH * topBarOffsetRatio * 0.42);

    return {
      x: viewCenterX - halfW,
      y: viewCenterY - halfH + yShift,
      w: halfW * 2,
      h: halfH * 2,
    };
  }

  function computePoiZoomViewBox(poi) {
    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(400, window.innerHeight);
    const aspect = vw / vh;
    const baseSpan = vw < 640 ? 290 : 340;
    let w, h;
    if (aspect >= 1) {
      h = baseSpan;
      w = h * aspect;
    } else {
      w = baseSpan;
      h = w / aspect;
    }
    const yOffset = h * 0.16;
    return {
      x: poi.x - w / 2,
      y: poi.y - h / 2 + yOffset,
      w,
      h,
    };
  }

  function applyViewBox(vb) {
    state.viewBox = { ...vb };
    mapSvg.setAttribute('viewBox', `${vb.x.toFixed(2)} ${vb.y.toFixed(2)} ${vb.w.toFixed(2)} ${vb.h.toFixed(2)}`);
  }

  function animateCameraTo(targetVB, duration = 680, onDone = null) {
    if (state.camAnimId) {
      cancelAnimationFrame(state.camAnimId);
      state.camAnimId = null;
    }
    const startVB = { ...state.viewBox };
    const startTime = performance.now();

    function step(now) {
      const elapsed = now - startTime;
      const t = Math.min(1, elapsed / duration);
      const e = easeInOutCubic(t);
      applyViewBox({
        x: startVB.x + (targetVB.x - startVB.x) * e,
        y: startVB.y + (targetVB.y - startVB.y) * e,
        w: startVB.w + (targetVB.w - startVB.w) * e,
        h: startVB.h + (targetVB.h - startVB.h) * e,
      });
      if (t < 1) {
        state.camAnimId = requestAnimationFrame(step);
      } else {
        state.camAnimId = null;
        if (onDone) onDone();
      }
    }
    state.camAnimId = requestAnimationFrame(step);
  }

  // ==================== BUILD FILTER CHIPS ====================
  function renderFilterChips() {
    const knownCats = new Set();
    for (const g of FILTER_GROUPS) {
      if (g.cats) g.cats.forEach((c) => knownCats.add(c));
    }

    // Automatically support any brand-new Excel category added in the future
    const extraGroups = [];
    const seenExtra = new Set();
    for (const p of DATA.pois) {
      const c = (p.category || '').toLowerCase();
      if (c && !knownCats.has(c) && !seenExtra.has(c)) {
        seenExtra.add(c);
        extraGroups.push({ id: `cat-${c}`, label: formatCategory(p.category), cats: [c] });
      }
    }

    activeFiltersList = [...FILTER_GROUPS, ...extraGroups].filter((grp) => {
      if (grp.id === 'all') return true;
      return DATA.pois.some((p) => grp.cats.includes((p.category || '').toLowerCase()));
    });

    filterChipsContainer.innerHTML = '';
    for (const grp of activeFiltersList) {
      const count = grp.id === 'all'
        ? DATA.pois.length
        : DATA.pois.filter((p) => grp.cats.includes((p.category || '').toLowerCase())).length;

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `filter-chip${grp.id === state.activeFilter ? ' is-active' : ''}`;
      btn.dataset.filterId = grp.id;
      btn.innerHTML = `<span>${grp.label}</span><span class="filter-chip__count">${count}</span>`;

      btn.addEventListener('click', () => {
        if (state.mode !== 'home') return;
        SoundFX.playClick();
        setFilter(grp.id);
      });
      filterChipsContainer.appendChild(btn);
    }
  }

  function setFilter(filterId) {
    state.activeFilter = filterId;
    state.userPanned = false;
    recenterBtn.classList.add('is-hidden');

    filterChipsContainer.querySelectorAll('.filter-chip').forEach((chip) => {
      chip.classList.toggle('is-active', chip.dataset.filterId === filterId);
    });

    for (const poi of DATA.pois) {
      const visible = poiMatchesFilter(poi, filterId);
      const el = poiElements.get(poi.id);
      if (el) el.classList.toggle('is-filtered-out', !visible);
      const leader = leaderElements.get(poi.id);
      if (leader) leader.classList.toggle('is-filtered-out', !visible);
    }

    state.homeViewBox = computeHomeViewBox(filterId);
    animateCameraTo(state.homeViewBox, 520);
  }

  // ==================== RENDER ROADS, HOME, POIS ====================
  function renderRoads() {
    const tierOrder = { path: 0, alley: 1, minor: 2, medium: 3, major: 4 };
    const sorted = [...DATA.roads].sort((a, b) => (tierOrder[a.tier] ?? 2) - (tierOrder[b.tier] ?? 2));

    const casingFrag = document.createDocumentFragment();
    const fillFrag = document.createDocumentFragment();

    for (const r of sorted) {
      const d = pointsToPath(r.pts);
      if (!d) continue;
      casingFrag.appendChild(elSvg('path', { d, class: `road-casing--${r.tier}` }));
      fillFrag.appendChild(elSvg('path', { d, class: `road-fill--${r.tier}` }));
    }

    roadsCasingGroup.appendChild(casingFrag);
    roadsFillGroup.appendChild(fillFrag);
  }

  function renderHome() {
    const h = DATA.home;
    const g = elSvg('g', {
      class: 'home-marker',
      transform: `translate(${h.x}, ${h.y})`,
      role: 'button',
      tabindex: '0',
      'aria-label': `TeTangGa Bandung (${DATA.meta.igHandle})`,
    });

    const inner = elSvg('g', { class: 'home-marker__inner' });
    inner.appendChild(elSvg('circle', { cx: 0, cy: 0, r: 30, class: 'home-halo-outer' }));

    inner.appendChild(elSvg('image', {
      href: h.icon || 'assets/icons/home.png',
      x: -24,
      y: -26,
      width: 48,
      height: 48,
      filter: 'url(#marker-shadow)',
    }));

    const handle = DATA.meta.igHandle || '@tetangga.bandung';
    const igUsername = handle.replace(/^@/, '');
    const igUrl = `https://www.instagram.com/${igUsername}/`;
    const pillW = Math.max(122, handle.length * 6.5 + 28);

    // Native SVG <a> link on the IG handle pill so mobile browsers open Instagram app reliably (never popup-blocked!)
    const igLink = elSvg('a', {
      href: igUrl,
      target: '_blank',
      rel: 'noopener noreferrer',
      class: 'home-ig-link',
      'aria-label': `Buka Instagram ${handle}`,
    });

    igLink.appendChild(elSvg('rect', {
      x: -pillW / 2,
      y: 23,
      width: pillW,
      height: 20,
      rx: 10,
      class: 'home-pill-bg',
    }));

    // Subtle Instagram camera glyph inside the pill
    const igIcon = elSvg('g', {
      transform: `translate(${(-pillW / 2 + 8).toFixed(1)}, 27.5) scale(0.46)`,
      fill: 'none',
      stroke: '#FFB804',
      'stroke-width': '2.4',
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round',
    });
    igIcon.appendChild(elSvg('rect', { x: 2, y: 2, width: 20, height: 20, rx: 5, ry: 5 }));
    igIcon.appendChild(elSvg('circle', { cx: 12, cy: 12, r: 4.5 }));
    igIcon.appendChild(elSvg('circle', { cx: 17.5, cy: 6.5, r: 1.2, fill: '#FFB804', stroke: 'none' }));
    igLink.appendChild(igIcon);

    const txt = elSvg('text', {
      x: 6,
      y: 36.2,
      'text-anchor': 'middle',
      class: 'home-pill-text',
    });
    txt.textContent = handle;
    igLink.appendChild(txt);

    igLink.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.dragMoved) {
        e.preventDefault();
        return;
      }
      SoundFX.playClick();
    });

    inner.appendChild(igLink);
    g.appendChild(inner);

    g.addEventListener('click', (e) => {
      e.stopPropagation();
      if (state.dragMoved) return;
      if (state.mode !== 'home') {
        returnToHome();
      } else if (state.userPanned) {
        SoundFX.playClick();
        recenterHome();
      } else {
        SoundFX.playClick();
        window.open(igUrl, '_blank', 'noopener,noreferrer');
      }
    });

    homeLayer.appendChild(g);
  }

  function renderPois() {
    const dense = DATA.pois.length > 18;
    const iconSize = dense ? 32 : 42;
    const halfIcon = iconSize / 2;

    for (const poi of DATA.pois) {
      const dx = poi.displayX;
      const dy = poi.displayY;
      const offsetDist = Math.hypot(dx - poi.x, dy - poi.y);

      if (offsetDist > 12) {
        const lg = elSvg('g', { class: 'poi-leader-group' });
        lg.appendChild(elSvg('line', {
          x1: poi.x,
          y1: poi.y,
          x2: dx,
          y2: dy,
          class: 'poi-leader',
        }));
        lg.appendChild(elSvg('circle', {
          cx: poi.x,
          cy: poi.y,
          r: 3.2,
          class: 'poi-pin-dot',
        }));
        poiLeadersLayer.appendChild(lg);
        leaderElements.set(poi.id, lg);
      }

      const g = elSvg('g', {
        class: 'poi-marker',
        transform: `translate(${dx}, ${dy})`,
        role: 'button',
        tabindex: '0',
        'data-poi-id': poi.id,
        'aria-label': `${poi.displayName} — ${poi.description}`,
      });

      const inner = elSvg('g', { class: 'poi-marker__inner' });

      inner.appendChild(elSvg('circle', { cx: 0, cy: -2, r: dense ? 23 : 27, class: 'poi-target-ring' }));

      inner.appendChild(elSvg('image', {
        href: poi.icon,
        x: -halfIcon,
        y: -halfIcon - 3,
        width: iconSize,
        height: iconSize,
        filter: 'url(#marker-shadow)',
      }));

      // Wrap long POI names cleanly into 1 or 2 compact lines
      const name = poi.displayName;
      let lines = [name];
      if (name.length > 16 && name.includes(' ')) {
        const words = name.split(' ');
        const mid = Math.ceil(words.length / 2);
        lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
      }
      const maxChars = Math.max(...lines.map((l) => l.length));
      const boxW = Math.max(48, maxChars * (dense ? 5.6 : 6.2) + 14);
      const boxH = lines.length === 1 ? (dense ? 16.5 : 18.5) : (dense ? 27 : 30);
      const labelY = halfIcon - 2;

      inner.appendChild(elSvg('rect', {
        x: -boxW / 2,
        y: labelY,
        width: boxW,
        height: boxH,
        rx: 6.5,
        class: 'poi-label-bg',
      }));

      lines.forEach((line, idx) => {
        const t = elSvg('text', {
          x: 0,
          y: labelY + (dense ? 11.4 : 12.5) + idx * (dense ? 11 : 12),
          'text-anchor': 'middle',
          class: 'poi-label-text',
          style: dense ? 'font-size: 9.5px;' : '',
        });
        t.textContent = line;
        inner.appendChild(t);
      });

      g.appendChild(inner);

      const handleSelect = (e) => {
        e.stopPropagation();
        if (state.dragMoved) return;
        if (!poiMatchesFilter(poi, state.activeFilter)) return;
        SoundFX.playClick();
        if (state.mode === 'walking' && state.activePoi && state.activePoi.id === poi.id) {
          finishWalkImmediately(poi);
          return;
        }
        startWalkToPoi(poi);
      };

      g.addEventListener('click', handleSelect);
      g.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelect(e);
        }
      });

      poisLayer.appendChild(g);
      poiElements.set(poi.id, g);
    }
  }

  // ==================== WALKING ANIMATION & STREET LABELS ====================
  function buildPolylineSampler(pts) {
    const cum = [0];
    let total = 0;
    for (let i = 1; i < pts.length; i++) {
      total += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      cum.push(total);
    }
    return {
      total: total || 1,
      sample(progress) {
        const targetDist = Math.max(0, Math.min(1, progress)) * (total || 1);
        let idx = 1;
        while (idx < cum.length - 1 && cum[idx] < targetDist) {
          idx++;
        }
        const segStart = cum[idx - 1];
        const segEnd = cum[idx];
        const segLen = segEnd - segStart || 1;
        const localT = Math.max(0, Math.min(1, (targetDist - segStart) / segLen));
        const p0 = pts[idx - 1];
        const p1 = pts[idx];
        const x = p0[0] + (p1[0] - p0[0]) * localT;
        const y = p0[1] + (p1[1] - p0[1]) * localT;
        const dx = p1[0] - p0[0];
        const dy = p1[1] - p0[1];
        return { x, y, dx, dy, segIndex: idx, partialPts: [...pts.slice(0, idx), [x, y]] };
      },
    };
  }

  function clearRouteVisuals() {
    routePreviewPath.setAttribute('d', '');
    routeGlowPath.setAttribute('d', '');
    routeMainPath.setAttribute('d', '');
    routeCorePath.setAttribute('d', '');
    streetLabelsLayer.innerHTML = '';
    walkerLayer.classList.add('is-hidden');
  }

  function createStreetLabels(poi) {
    streetLabelsLayer.innerHTML = '';
    const labelNodes = [];
    const placed = [];

    for (const s of poi.streetLabels || []) {
      const textStr = s.name;
      const w = Math.max(48, textStr.length * 5.2 + 14);
      const h = 17;

      let sx = s.x;
      let sy = s.y;
      for (let attempt = 0; attempt < 8; attempt++) {
        const hit = placed.find(
          (prev) =>
            Math.abs(sx - prev.x) < (w + prev.w) / 2 + 6 &&
            Math.abs(sy - prev.y) < h + 5
        );
        if (!hit) break;
        sy += (attempt % 2 === 0 ? -1 : 1) * (h + 6) * (Math.floor(attempt / 2) + 1);
      }
      placed.push({ x: sx, y: sy, w, h });

      const outer = elSvg('g', { transform: `translate(${sx}, ${sy})` });
      const g = elSvg('g', { class: 'street-label' });

      g.appendChild(elSvg('rect', {
        x: -w / 2,
        y: -h / 2,
        width: w,
        height: h,
        rx: 5.5,
        class: 'street-label__bg',
      }));

      const txt = elSvg('text', {
        x: 0,
        y: 3.1,
        'text-anchor': 'middle',
        class: 'street-label__text',
      });
      txt.textContent = textStr;
      g.appendChild(txt);

      outer.appendChild(g);
      streetLabelsLayer.appendChild(outer);
      labelNodes.push({ el: g, trigger: s.trigger, shown: false });
    }
    return labelNodes;
  }

  function updatePoiVisualStates(activeId, isOpened = false) {
    for (const poi of DATA.pois) {
      const el = poiElements.get(poi.id);
      const leader = leaderElements.get(poi.id);
      if (el) {
        el.classList.remove('is-dimmed', 'is-target', 'is-opened');
        if (activeId) {
          if (poi.id === activeId) {
            el.classList.add(isOpened ? 'is-opened' : 'is-target');
            // Glide target POI directly onto its exact real road pin so walker walks right into it!
            el.setAttribute('transform', `translate(${poi.x}, ${poi.y})`);
          } else {
            el.classList.add('is-dimmed');
            el.setAttribute('transform', `translate(${poi.displayX}, ${poi.displayY})`);
          }
        } else {
          el.setAttribute('transform', `translate(${poi.displayX}, ${poi.displayY})`);
        }
      }
      if (leader) {
        leader.classList.toggle('is-walking-hidden', Boolean(activeId));
      }
    }
  }

  function computeRouteFrameViewBox(poi) {
    const vw = Math.max(320, window.innerWidth);
    const vh = Math.max(400, window.innerHeight);
    const aspect = vw / vh;
    const pts = poi.routePoints || [[DATA.home.x, DATA.home.y], [poi.x, poi.y]];

    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
    for (const [x, y] of pts) {
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    }

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const spanX = Math.max(165, (maxX - minX) + 120);
    const spanY = Math.max(185, (maxY - minY) + 140);

    let w, h;
    if (spanX / spanY > aspect) {
      w = spanX;
      h = w / aspect;
    } else {
      h = spanY;
      w = h * aspect;
    }
    return { x: cx - w / 2, y: cy - h / 2, w, h };
  }

  function startWalkToPoi(poi) {
    if (state.walkAnimId) {
      cancelAnimationFrame(state.walkAnimId);
      state.walkAnimId = null;
    }

    closeDetailPanelVisuals();

    state.mode = 'walking';
    state.activePoi = poi;
    state.userPanned = false;
    recenterBtn.classList.add('is-hidden');

    mapStage.classList.remove('is-detail');
    mapStage.classList.add('is-walking');

    // Slide top corporate blue/yellow bar + filter strip UP and hide!
    topBar.classList.add('is-hidden');

    updatePoiVisualStates(poi.id, false);
    bottomPillText.textContent = `Berjalan menuju ${poi.displayName}...`;

    const pts = poi.routePoints && poi.routePoints.length >= 2
      ? poi.routePoints
      : [[DATA.home.x, DATA.home.y], [poi.x, poi.y]];

    const fullPathD = pointsToPath(pts);
    routePreviewPath.setAttribute('d', fullPathD);
    routeGlowPath.setAttribute('d', '');
    routeMainPath.setAttribute('d', '');
    routeCorePath.setAttribute('d', '');

    const labelNodes = createStreetLabels(poi);
    const sampler = buildPolylineSampler(pts);

    const routeVB = computeRouteFrameViewBox(poi);
    animateCameraTo(routeVB, 620);

    walkerLayer.setAttribute('transform', `translate(${pts[0][0]}, ${pts[0][1]})`);
    walkerLayer.classList.remove('is-hidden');

    const duration = Math.min(3100, Math.max(1900, 1600 + (poi.distanceMeters || 350) * 1.05));
    const startTime = performance.now();
    let facingLeft = false;
    let lastStepCount = -1;

    function tick(now) {
      if (state.mode !== 'walking' || state.activePoi !== poi) return;

      const rawT = Math.min(1, (now - startTime) / duration);
      const progress = rawT < 0.1
        ? (rawT / 0.1) * 0.08
        : rawT > 0.92
          ? 0.94 + ((rawT - 0.92) / 0.08) * 0.06
          : 0.08 + ((rawT - 0.1) / 0.82) * 0.86;

      const sample = sampler.sample(progress);

      const trailD = pointsToPath(sample.partialPts);
      routeGlowPath.setAttribute('d', trailD);
      routeMainPath.setAttribute('d', trailD);
      routeCorePath.setAttribute('d', trailD);

      if (Math.abs(sample.dx) > 0.3) {
        facingLeft = sample.dx < 0;
      }

      // Sync cartoon footsteps sound to every step bounce!
      const elapsed = now - startTime;
      const stepPeriodMs = 215; // crisp lively cartoon step cadence
      const stepCount = Math.floor(elapsed / stepPeriodMs);
      if (stepCount > lastStepCount && rawT < 0.97) {
        lastStepCount = stepCount;
        SoundFX.playStep(stepCount);
      }

      const stepPhase = (elapsed / stepPeriodMs) * Math.PI;
      const bobY = -Math.abs(Math.sin(stepPhase)) * 5.4;
      const tilt = Math.sin(stepPhase) * 7.0;
      const scaleX = facingLeft ? -1 : 1;

      walkerLayer.setAttribute('transform', `translate(${sample.x.toFixed(2)}, ${sample.y.toFixed(2)})`);
      walkerBob.setAttribute('transform', `translate(0, ${bobY.toFixed(2)}) rotate(${tilt.toFixed(1)}, 0, -18) scale(${scaleX}, 1)`);

      for (const lbl of labelNodes) {
        if (!lbl.shown && progress >= lbl.trigger) {
          lbl.shown = true;
          lbl.el.classList.add('is-visible');
        }
      }

      if (rawT < 1) {
        state.walkAnimId = requestAnimationFrame(tick);
      } else {
        state.walkAnimId = null;
        onArriveAtPoi(poi, labelNodes, fullPathD);
      }
    }

    state.walkAnimId = requestAnimationFrame(tick);
  }

  function finishWalkImmediately(poi) {
    if (state.walkAnimId) {
      cancelAnimationFrame(state.walkAnimId);
      state.walkAnimId = null;
    }
    const pts = poi.routePoints || [[DATA.home.x, DATA.home.y], [poi.x, poi.y]];
    const fullPathD = pointsToPath(pts);
    const labelNodes = Array.from(streetLabelsLayer.querySelectorAll('.street-label')).map((el) => ({ el, shown: false }));
    onArriveAtPoi(poi, labelNodes, fullPathD);
  }

  function onArriveAtPoi(poi, labelNodes, fullPathD) {
    state.mode = 'detail';
    mapStage.classList.remove('is-walking');
    mapStage.classList.add('is-detail');

    SoundFX.playArrive();

    routeGlowPath.setAttribute('d', fullPathD);
    routeMainPath.setAttribute('d', fullPathD);
    routeCorePath.setAttribute('d', fullPathD);
    for (const lbl of labelNodes) {
      lbl.el.classList.add('is-visible');
    }

    walkerLayer.classList.add('is-hidden');
    updatePoiVisualStates(poi.id, true);

    const zoomVB = computePoiZoomViewBox(poi);
    animateCameraTo(zoomVB, 580);

    detailIcon.src = poi.icon;
    detailIcon.alt = poi.displayName;
    detailCategory.textContent = formatCategory(poi.category);
    detailDistance.textContent = formatDistanceKm(poi);
    detailName.textContent = poi.displayName;
    detailDesc.textContent = poi.description;

    detailGmapsLink.href = poi.mapsUrl;
    detailGmapsTitle.textContent = poi.gmapsTitle || poi.displayName;
    detailGmapsAddr.textContent = poi.gmapsAddress || 'Bandung Wetan, Kota Bandung';
    if (poi.thumbnail) {
      detailThumb.src = poi.thumbnail;
      detailThumb.alt = `Foto ${poi.displayName}`;
      detailThumb.parentElement.style.display = 'block';
    } else {
      detailThumb.parentElement.style.display = 'none';
    }

    if (poi.streetLabels && poi.streetLabels.length > 0) {
      const via = poi.streetLabels.map((s) => s.name).join(' → ');
      detailWalkNote.textContent = `Estimasi ~${poi.walkMinutes} menit jalan kaki • Lewat ${via}`;
    } else {
      detailWalkNote.textContent = `Estimasi ~${poi.walkMinutes} menit jalan kaki dari @tetangga.bandung`;
    }

    detailBackdrop.classList.add('is-open');
    detailBackdrop.setAttribute('aria-hidden', 'false');
    poiDetail.classList.add('is-open');
    poiDetail.setAttribute('aria-hidden', 'false');

    bottomPillText.textContent = 'Ketuk area luar kartu untuk kembali ke awal';
  }

  function closeDetailPanelVisuals() {
    detailBackdrop.classList.remove('is-open');
    detailBackdrop.setAttribute('aria-hidden', 'true');
    poiDetail.classList.remove('is-open');
    poiDetail.setAttribute('aria-hidden', 'true');
  }

  function returnToHome() {
    if (state.walkAnimId) {
      cancelAnimationFrame(state.walkAnimId);
      state.walkAnimId = null;
    }

    SoundFX.playBack();
    closeDetailPanelVisuals();
    clearRouteVisuals();
    updatePoiVisualStates(null, false);

    state.mode = 'home';
    state.activePoi = null;
    state.userPanned = false;

    mapStage.classList.remove('is-walking', 'is-detail');
    recenterBtn.classList.add('is-hidden');

    // Slide the corporate top bar + filter bar BACK DOWN!
    topBar.classList.remove('is-hidden');

    state.homeViewBox = computeHomeViewBox(state.activeFilter);
    animateCameraTo(state.homeViewBox, 640);
    bottomPillText.textContent = 'Ketuk ikon tempat untuk mulai menjelajah';
  }

  function recenterHome() {
    state.userPanned = false;
    recenterBtn.classList.add('is-hidden');
    state.homeViewBox = computeHomeViewBox(state.activeFilter);
    animateCameraTo(state.homeViewBox, 480);
  }

  // ==================== PAN & ZOOM ====================
  function setupPanZoom() {
    mapSvg.addEventListener('pointerdown', (e) => {
      if (state.mode !== 'home') return;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      state.dragMoved = false;

      if (state.pointers.size === 1) {
        state.isDragging = true;
        state.dragStart = { x: e.clientX, y: e.clientY };
        state.dragStartVB = { ...state.viewBox };
      } else if (state.pointers.size === 2) {
        state.isDragging = false;
        const pts = Array.from(state.pointers.values());
        state.pinchStartDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        state.pinchStartVB = { ...state.viewBox };
      }
    });

    window.addEventListener('pointermove', (e) => {
      if (!state.pointers.has(e.pointerId)) return;
      state.pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (state.mode !== 'home') return;

      if (state.pointers.size === 2 && state.pinchStartDist > 0) {
        const pts = Array.from(state.pointers.values());
        const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
        const factor = Math.max(0.45, Math.min(1.6, state.pinchStartDist / dist));
        const vb = state.pinchStartVB;
        const newW = Math.max(260, Math.min(DATA.meta.svgSize * 1.15, vb.w * factor));
        const newH = newW * (vb.h / vb.w);
        const cx = vb.x + vb.w / 2;
        const cy = vb.y + vb.h / 2;
        applyViewBox({ x: cx - newW / 2, y: cy - newH / 2, w: newW, h: newH });
        state.dragMoved = true;
        state.userPanned = true;
        recenterBtn.classList.remove('is-hidden');
        return;
      }

      if (state.isDragging && state.dragStart && state.dragStartVB) {
        const dxPx = e.clientX - state.dragStart.x;
        const dyPx = e.clientY - state.dragStart.y;
        if (Math.hypot(dxPx, dyPx) > 6) {
          state.dragMoved = true;
          const scaleX = state.dragStartVB.w / mapSvg.clientWidth;
          const scaleY = state.dragStartVB.h / mapSvg.clientHeight;
          applyViewBox({
            x: state.dragStartVB.x - dxPx * scaleX,
            y: state.dragStartVB.y - dyPx * scaleY,
            w: state.dragStartVB.w,
            h: state.dragStartVB.h,
          });
          state.userPanned = true;
          recenterBtn.classList.remove('is-hidden');
        }
      }
    });

    const endPointer = (e) => {
      state.pointers.delete(e.pointerId);
      if (state.pointers.size < 2) state.pinchStartDist = 0;
      if (state.pointers.size === 0) {
        state.isDragging = false;
        setTimeout(() => { state.dragMoved = false; }, 30);
      }
    };
    window.addEventListener('pointerup', endPointer);
    window.addEventListener('pointercancel', endPointer);

    mapSvg.addEventListener('wheel', (e) => {
      if (state.mode !== 'home') return;
      e.preventDefault();
      const factor = e.deltaY > 0 ? 1.1 : 0.9;
      const vb = state.viewBox;
      const newW = Math.max(260, Math.min(DATA.meta.svgSize * 1.15, vb.w * factor));
      const newH = newW * (vb.h / vb.w);
      const rect = mapSvg.getBoundingClientRect();
      const mx = (e.clientX - rect.left) / rect.width;
      const my = (e.clientY - rect.top) / rect.height;
      const focusX = vb.x + vb.w * mx;
      const focusY = vb.y + vb.h * my;
      applyViewBox({
        x: focusX - newW * mx,
        y: focusY - newH * my,
        w: newW,
        h: newH,
      });
      state.userPanned = true;
      recenterBtn.classList.remove('is-hidden');
    }, { passive: false });
  }

  // ==================== SOUND TOGGLE & GLOBAL EVENTS ====================
  function updateSoundButtonUI() {
    const on = SoundFX.isEnabled();
    soundBtn.classList.toggle('is-muted', !on);
    soundBtn.setAttribute('aria-pressed', String(on));
    soundBtn.setAttribute('aria-label', on ? 'Efek suara aktif' : 'Efek suara dimatikan');
    soundIconOn.classList.toggle('is-hidden', !on);
    soundIconOff.classList.toggle('is-hidden', on);
  }

  soundBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    SoundFX.toggle();
    updateSoundButtonUI();
  });

  const bookingCta = document.getElementById('booking-cta');
  if (bookingCta) {
    bookingCta.addEventListener('click', (e) => {
      e.stopPropagation();
      SoundFX.playClick();
    });
  }

  detailBackdrop.addEventListener('click', () => {
    if (state.mode === 'detail') returnToHome();
  });

  mapSvg.addEventListener('click', () => {
    if (state.mode === 'walking' || state.mode === 'detail') {
      returnToHome();
    }
  });

  recenterBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    SoundFX.playClick();
    recenterHome();
  });

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && state.mode !== 'home') {
      returnToHome();
    }
  });

  let resizeTimer = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => {
      state.homeViewBox = computeHomeViewBox(state.activeFilter);
      if (state.mode === 'home' && !state.userPanned) {
        applyViewBox(state.homeViewBox);
      } else if (state.mode === 'detail' && state.activePoi) {
        applyViewBox(computePoiZoomViewBox(state.activePoi));
      }
    }, 120);
  });

  // ==================== INIT ====================
  function init() {
    if (DATA.meta && DATA.meta.topBarText) {
      topBarText.textContent = DATA.meta.topBarText;
    }
    updateSoundButtonUI();
    renderFilterChips();
    renderRoads();
    renderHome();
    renderPois();
    setupPanZoom();

    state.homeViewBox = computeHomeViewBox('all');
    applyViewBox(state.homeViewBox);
  }

  init();
})();
