import { LANDMARKS, LOW_CAUSEWAY_ROUTE, HIGH_TERRACE_ROUTE, DISTRICTS, ROADS, POIS, MAJOR_LANDMARKS, WORLD_BOUNDS, CONTENT_COUNTS } from './world-data.js';
import { riverZ } from './terrain.js';
import { createScreens } from './screens.js';

const byId = id => document.getElementById(id);
const MAP_WIDTH = 196, MAP_HEIGHT = 144, MAP_MARGIN = 5;
const MAP_PLOT_WIDTH = MAP_WIDTH - MAP_MARGIN * 2, MAP_PLOT_HEIGHT = MAP_HEIGHT - MAP_MARGIN * 2;
const WORLD_WIDTH = WORLD_BOUNDS.maxX - WORLD_BOUNDS.minX;
const WORLD_HEIGHT = WORLD_BOUNDS.maxZ - WORLD_BOUNDS.minZ;
const mapX = x => MAP_MARGIN + (x - WORLD_BOUNDS.minX) / WORLD_WIDTH * MAP_PLOT_WIDTH;
const mapY = z => MAP_MARGIN + (z - WORLD_BOUNDS.minZ) / WORLD_HEIGHT * MAP_PLOT_HEIGHT;
const MINIMAP_NAMES = {
  'lantern-fork': 'Fork', 'ember-market': 'Market', 'paper-harbor': 'Harbor', bellwood: 'Bellwood',
  'windmill-terraces': 'Windmill', 'glass-heights': 'Heights', 'crystal-quarry': 'Quarry',
  'frostmere-peak': 'Frostmere', reedmarsh: 'Reedmarsh', 'sunspire-steppe': 'Steppe', 'pearlwater-lagoon': 'Lagoon',
};

// Sim-true banner decision numbers: route lengths from the route data, travel times at the
// real horse speeds from player.js (gallop 86 m/s, flood-current multiplier 0.35 on the
// causeway). Lengths computed once at module load; nothing below hardcodes a distance or ETA.
const routeLength = pts => { let s = 0; for (let i = 1; i < pts.length; i++) s += Math.hypot(pts[i].x - pts[i - 1].x, pts[i].z - pts[i - 1].z); return s; };
const LOW_ROUTE_LEN = routeLength(LOW_CAUSEWAY_ROUTE);
const HIGH_ROUTE_LEN = routeLength(HIGH_TERRACE_ROUTE);
const HORSE_GALLOP = 86, FLOOD_CURRENT_MULT = 0.35;
const LOW_M = Math.round(LOW_ROUTE_LEN), HIGH_M = Math.round(HIGH_ROUTE_LEN);
const LOW_DRY_ETA_S = Math.round(LOW_ROUTE_LEN / HORSE_GALLOP);
const LOW_FLOOD_ETA_S = Math.round(LOW_ROUTE_LEN / (HORSE_GALLOP * FLOOD_CURRENT_MULT));
const HIGH_DRY_ETA_S = Math.round(HIGH_ROUTE_LEN / HORSE_GALLOP);

export function createHud() {
  const screens = createScreens();
  const task = byId('task-copy'), timerEl = byId('timer'), countEl = byId('lantern-count');
  const fill = byId('tide-fill'), tideLabel = byId('tide-label'), arrow = byId('marker-arrow'), canvas = byId('minimap'), ctx = canvas.getContext('2d');
  const toast = byId('toast'), popupEl = byId('popup'), distanceEl = byId('target-distance'), hookEl = byId('hook-line');
  const actionPrompt = byId('action-prompt'), actionPromptText = byId('action-prompt-text');
  const overlay = byId('game-overlay'), overlayTitle = byId('overlay-title'), overlayCopy = byId('overlay-copy');
  const banner = byId('hook-banner'), bannerTitle = byId('hook-banner-title'), bannerSub = byId('hook-banner-sub');
  let lastMap = 0, toastUntil = 0, toastTimer = 0, popupTimer = 0, lastPrompt = null, lastHook = '', lastBannerKey = null;
  function clearToast() { clearTimeout(toastTimer); toastTimer = 0; toastUntil = 0; toast.classList.remove('visible'); }
  function showToast(text, now = performance.now() / 1000) {
    clearTimeout(toastTimer); toast.textContent = text; toast.classList.add('visible'); toastUntil = now + 2;
    toastTimer = setTimeout(clearToast, 2000);
  }
  function popup(text, color = '#ffe3b2') {
    popupEl.textContent = text; popupEl.style.color = color;
    popupEl.classList.remove('pop'); void popupEl.offsetWidth; popupEl.classList.add('pop');
    clearTimeout(popupTimer); popupTimer = setTimeout(() => popupEl.classList.remove('pop'), 1600);
  }
  function showOverlay(title, copy) { overlayTitle.textContent = title; overlayCopy.textContent = copy; overlay.classList.add('visible'); }
  function hideOverlay() { overlay.classList.remove('visible'); }
  function resetTransient() {
    clearToast(); popupEl.classList.remove('pop');
    clearTimeout(popupTimer);
    setActionPrompt(null);
  }
  function setActionPrompt(text) {
    const key = typeof text === 'string' && text ? text : null;
    if (key === lastPrompt) return;
    lastPrompt = key;
    if (key !== null) {
      actionPromptText.textContent = key;
      actionPrompt.classList.add('visible');
    } else actionPrompt.classList.remove('visible');
  }
  function route(points, color, dash) {
    ctx.beginPath(); points.forEach((p, i) => i ? ctx.lineTo(mapX(p.x), mapY(p.z)) : ctx.moveTo(mapX(p.x), mapY(p.z)));
    ctx.strokeStyle = color; ctx.lineWidth = 3; ctx.setLineDash(dash); ctx.stroke(); ctx.setLineDash([]);
  }
  function drawMap(state, now) {
    ctx.clearRect(0, 0, MAP_WIDTH, MAP_HEIGHT); ctx.fillStyle = '#719c61'; ctx.fillRect(0, 0, MAP_WIDTH, MAP_HEIGHT);
    ctx.fillStyle = '#117c78'; ctx.beginPath();
    const riverSteps = 40;
    for (let i = 0; i <= riverSteps; i++) {
      const x = WORLD_BOUNDS.minX + i * WORLD_WIDTH / riverSteps, z = riverZ(x) - 24;
      const px = mapX(x), py = mapY(z); if (!i) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    for (let i = riverSteps; i >= 0; i--) {
      const x = WORLD_BOUNDS.minX + i * WORLD_WIDTH / riverSteps;
      ctx.lineTo(mapX(x), mapY(riverZ(x) + 24));
    }
    ctx.closePath(); ctx.fill();
    ctx.beginPath();
    for (let i = 0; i <= 42; i++) {
      const x = WORLD_BOUNDS.minX + i * WORLD_WIDTH / 42, z = riverZ(x) + 18;
      if (!i) ctx.moveTo(mapX(x), mapY(z)); else ctx.lineTo(mapX(x), mapY(z));
    }
    ctx.strokeStyle = '#55f1eb'; ctx.lineWidth = 3; ctx.setLineDash([]); ctx.stroke();
    (state.docks || []).forEach(d => {
      const x = mapX(d.x), y = mapY(d.z); ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2);
      ctx.fillStyle = '#eafcff'; ctx.fill(); ctx.strokeStyle = '#35dcd9'; ctx.lineWidth = 1.4; ctx.stroke();
    });
    if (state.tide?.flooded) {
      const cx = mapX(-45), cy = mapY(52); ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(cx-9, cy-9); ctx.lineTo(cx+9, cy+9); ctx.moveTo(cx+9, cy-9); ctx.lineTo(cx-9, cy+9); ctx.stroke();
      ctx.strokeStyle = '#f0444f'; ctx.lineWidth = 4.5; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(cx - 9, cy - 9); ctx.lineTo(cx + 9, cy + 9); ctx.moveTo(cx + 9, cy - 9); ctx.lineTo(cx - 9, cy + 9); ctx.stroke();
    }
    const districtScale = Math.min(MAP_PLOT_WIDTH / WORLD_WIDTH, MAP_PLOT_HEIGHT / WORLD_HEIGHT);
    DISTRICTS.forEach(d => {
      const css = '#' + d.color.toString(16).padStart(6, '0'), x = mapX(d.x), y = mapY(d.z);
      ctx.beginPath(); ctx.arc(x, y, d.radius * districtScale + 2, 0, Math.PI * 2);
      ctx.fillStyle = css + '44'; ctx.fill(); ctx.strokeStyle = css; ctx.lineWidth = 1; ctx.stroke();
    });
    const coreTowns = ['lantern-fork', 'ember-market', 'paper-harbor'];
    const priority = d => d.id === state.district ? 0 : coreTowns.includes(d.id) ? 1 + coreTowns.indexOf(d.id) : 4;
    const labelOrder = [...DISTRICTS].sort((a, b) => priority(a) - priority(b));
    const labelRects = [];
    ctx.font = 'bold 8.5px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    labelOrder.forEach(d => {
      const x = mapX(d.x), y = mapY(d.z), label = MINIMAP_NAMES[d.id] || d.name;
      const labelY = y + (DISTRICTS.indexOf(d) % 2 ? 5 : -5), width = ctx.measureText(label).width + 2;
      const rect = { left: x - width / 2, right: x + width / 2, top: labelY - 4.5, bottom: labelY + 4.5 };
      if (labelRects.some(r => rect.left < r.right && rect.right > r.left && rect.top < r.bottom && rect.bottom > r.top)) return;
      labelRects.push(rect); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(20,27,17,.9)';
      ctx.strokeText(label, x, labelY); ctx.fillStyle = '#fff4d5'; ctx.fillText(label, x, labelY);
    });
    POIS.forEach(p => {
      ctx.beginPath(); ctx.arc(mapX(p.x), mapY(p.z), 1.6, 0, Math.PI * 2);
      ctx.fillStyle = '#fff6da'; ctx.fill();
    });
    MAJOR_LANDMARKS.forEach(p => {
      ctx.beginPath(); ctx.arc(mapX(p.x), mapY(p.z), 3.2, 0, Math.PI * 2);
      ctx.fillStyle = '#ffbc63'; ctx.fill();
    });
    ROADS.forEach(r => route(r.points, '#f3e2b3', [3, 3]));
    if (state.player && state.activeContract && state.activeContract.to) {
      route([{ x: state.player.x, z: state.player.z }, { x: state.activeContract.to.x, z: state.activeContract.to.z }], '#ffbc63', [4, 4]);
    }
    LANDMARKS.forEach((p, i) => {
      const x = mapX(p.x), y = mapY(p.z), lit = state.litIds.includes(i), next = i === state.nextIndex, then = i === state.thenIndex;
      const radius = next ? 7 : lit ? 5.4 : then ? 5.6 : 4.2;
      ctx.beginPath(); ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fillStyle = lit ? '#f4c56b' : next ? '#ffbd4a' : then ? '#172729' : '#513b30';
      ctx.fill(); ctx.strokeStyle = next ? '#fff8df' : then ? '#fff0c8' : lit ? '#ffe5a8' : '#bca47b';
      ctx.lineWidth = next ? 2 : then ? 1.5 : 1; ctx.stroke();
      if (!lit && !next && !then) { ctx.fillStyle = '#fff0c8'; ctx.font = 'bold 9px Georgia'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(p.name[0], x, y); }
      if (next) { const pulse = radius + 2 + (Math.sin(now * 4) + 1) * 1.8; ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.strokeStyle = '#fff8df'; ctx.lineWidth = 2; ctx.stroke(); }
    });
    route(LOW_CAUSEWAY_ROUTE, state.tide?.flooded ? '#e84f55' : state.tide?.level > 0.01 ? '#55b9d0' : '#e6bd72', [2, 3]);
    route(HIGH_TERRACE_ROUTE, '#ad6548', [3, 3]);
    if (state.player && state.activeContract && state.activeContract.to) {
      route([{ x: state.player.x, z: state.player.z }, { x: state.activeContract.to.x, z: state.activeContract.to.z }], '#ffbc63', [4, 4]);
    }
    if (state.nextIndex >= 0) {
      const p = LANDMARKS[state.nextIndex], x = mapX(p.x), y = mapY(p.z), pulse = 9 + (Math.sin(now * 4) + 1) * 1.8;
      ctx.beginPath(); ctx.arc(x, y, 7, 0, Math.PI * 2); ctx.fillStyle = '#ffbd4a'; ctx.fill();
      ctx.strokeStyle = '#fff8df'; ctx.lineWidth = 2; ctx.stroke();
      ctx.beginPath(); ctx.arc(x, y, pulse, 0, Math.PI * 2); ctx.stroke();
    }
    if (state.marker) { ctx.beginPath(); ctx.arc(mapX(state.marker.x), mapY(state.marker.z), 4.4, 0, Math.PI * 2); ctx.fillStyle = '#e95e3b'; ctx.fill(); ctx.strokeStyle = '#fff0c5'; ctx.lineWidth = 1; ctx.stroke(); }
    const x = mapX(state.player.x), y = mapY(state.player.z);
    ctx.save(); ctx.translate(x, y); ctx.rotate(-(state.yaw || 0)); ctx.beginPath(); ctx.moveTo(0, -10); ctx.lineTo(-7, 6.5); ctx.lineTo(0, 0); ctx.lineTo(7, 6.5); ctx.closePath();
    ctx.fillStyle = '#fff'; ctx.fill(); ctx.strokeStyle = '#30291e'; ctx.lineWidth = 2.2; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
    ctx.fillStyle = '#423226'; ctx.font = 'bold 10px Georgia'; ctx.textAlign = 'left'; ctx.fillText('N', 5, 12);
  }
  function update(state) {
    const now = state.elapsed;
    if (state.nextIndex >= 0) {
      const nextName = LANDMARKS[state.nextIndex].name;
      const thenCopy = state.thenIndex >= 0 ? `THEN: ${LANDMARKS[state.thenIndex].name}` : 'THEN: Beat the tide home';
      task.innerHTML = `NEXT: ${nextName}<small>${thenCopy}</small>`;
    } else task.innerHTML = 'NEXT: All shores lit<small>THEN: Beat the tide home</small>';
    const dusk = Math.max(0, Math.ceil(state.duskRemaining));
    timerEl.textContent = `DUSK ${Math.floor(dusk / 60)}:${String(dusk % 60).padStart(2, '0')}`;
    const tide = state.tide || { level: 0, flooded: false, secondsToFlood: 18, label: 'TIDE FLOODS IN 0:18' };
    tideLabel.textContent = tide.label;
    const phase = tide.phase, ht = phase === 'flooded' ? "Causeway flooded — take the terrace or the skiff." : phase === 'ebbing' ? "Tide ebbing — the causeway is reopening, mind the water." : phase === 'rising' ? "Tide rising — cross the causeway now, or climb." : "Tide rises soon — low causeway now, or climb before it drowns.";
    if (ht !== lastHook) { if (hookEl) hookEl.textContent = ht; lastHook = ht; }
    // Hook banner: driven only by sim-true tide state; DOM touched only when the banner key changes.
    const s2f = tide.secondsToFlood == null ? Infinity : Math.max(0, Math.round(tide.secondsToFlood));
    let bannerKey = null, bannerT = '', bannerS = '';
    if (phase === 'rising') { bannerKey = 'rising'; bannerT = 'THE TIDE IS FLOODING THE CAUSEWAY'; bannerS = `LOW ${LOW_M}m ~${LOW_DRY_ETA_S}s GALLOP · TERRACE ${HIGH_M}m ~${HIGH_DRY_ETA_S}s DRY`; }
    else if (phase === 'flooded') { bannerKey = 'flooded'; bannerT = 'CAUSEWAY FLOODED'; bannerS = `LOW ${LOW_M}m ~${LOW_FLOOD_ETA_S}s IN FLOOD · TERRACE ${HIGH_M}m ~${HIGH_DRY_ETA_S}s DRY`; }
    else if (phase === 'low' && s2f <= 8) { bannerKey = `low-${s2f}`; bannerT = `TIDE FLOODS IN ${Math.floor(s2f / 60)}:${String(s2f % 60).padStart(2, '0')}`; bannerS = 'CROSS THE LOW ROAD NOW — OR CLIMB'; }
    else if (phase === 'ebbing' && tide.level > 0.55) { bannerKey = 'ebbing'; bannerT = 'THE TIDE IS EBBING'; bannerS = 'THE CAUSEWAY IS REOPENING'; }
    if (bannerKey !== lastBannerKey) {
      lastBannerKey = bannerKey;
      if (bannerKey) {
        bannerTitle.textContent = bannerT; bannerSub.textContent = bannerS; banner.classList.add('visible');
        if (hookEl) hookEl.style.display = 'none'; // bottom hook-line duplicates the banner
      } else {
        banner.classList.remove('visible');
        if (hookEl) hookEl.style.display = '';
      }
    }
    countEl.textContent = `✦ ${state.litCount}/5 · ◆ ${state.contracts?.shards||0}/${CONTENT_COUNTS.shards} · ▤ ${state.contracts?.contractsDone||0}/${CONTENT_COUNTS.contracts}`;
    fill.style.width = `${Math.max(0, Math.min(1, tide.level)) * 100}%`;
    if (state.nextIndex >= 0) {
      const p = LANDMARKS[state.nextIndex], dx = p.x - state.player.x, dz = p.z - state.player.z;
      const angle = Math.atan2(dx, -dz) + (state.yaw || 0);
      arrow.style.transform = `translateX(-50%) rotate(${angle * 180 / Math.PI}deg)`;
      distanceEl.textContent = `${Math.round(Math.hypot(dx, dz))} m`;
      arrow.style.display = distanceEl.style.display = '';
    } else arrow.style.display = distanceEl.style.display = 'none';
    if (now - lastMap > 0.15) { drawMap(state, now); lastMap = now; }
    screens.update(state);
  }
  return { update, showToast, clearToast, popup, showOverlay, hideOverlay, resetTransient, setActionPrompt, overlay, toggleScreen: screens.toggle, isScreenOpen: screens.isOpen };
}
