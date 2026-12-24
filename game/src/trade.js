// Trade-lite market panel: talk to Mira at the Ember Market (211, 82).
// Gameplay time is frozen while the panel is open (see main.js).
export function createTrade(handlers) {
  const panel = document.createElement('div');
  panel.id = 'trade-panel';
  panel.style.cssText = [
    'position:fixed', 'left:50%', 'top:50%', 'transform:translate(-50%,-50%)',
    'z-index:25', 'display:none', 'min-width:320px', 'max-width:430px',
    'background:rgba(24,44,46,0.92)', 'border:3px solid #c9a24d', 'border-radius:6px',
    'font-family:Georgia,serif', 'color:#f2e5c8', 'padding:20px 22px',
    'box-shadow:0 12px 44px rgba(0,0,0,0.55)',
  ].join(';');
  panel.addEventListener('click', event => event.stopPropagation());
  panel.addEventListener('pointerdown', event => event.stopPropagation());
  document.body.appendChild(panel);

  const title = document.createElement('h3');
  title.textContent = 'Mira · Ember Market';
  title.style.cssText = 'margin:0 0 6px;font-size:22px;color:#ffe3b2;font-weight:normal;letter-spacing:0.5px;';
  panel.appendChild(title);

  const coinLine = document.createElement('div');
  coinLine.style.cssText = 'font-size:15px;margin-bottom:4px;';
  panel.appendChild(coinLine);

  const note = document.createElement('div');
  note.textContent = 'Waktu berhenti saat berdagang.';
  note.style.cssText = 'font-size:13px;font-style:italic;opacity:0.75;margin-bottom:10px;';
  panel.appendChild(note);

  const handlerFor = { 'trade-time': 'onTime', 'trade-hint': 'onHint', 'trade-oil': 'onOil', 'trade-close': 'onClose' };
  function makeButton(id, label) {
    const button = document.createElement('button');
    button.id = id;
    button.textContent = label;
    button.style.cssText = [
      'display:block', 'width:100%', 'box-sizing:border-box', 'margin:10px 0', 'padding:12px',
      'background:#243a3d', 'color:#f2e5c8', 'border:2px solid #8a6d2f', 'border-radius:4px',
      'font-family:Georgia,serif', 'font-size:15px', 'text-align:center', 'cursor:pointer',
      'transition:background 0.15s,color 0.15s,border-color 0.15s',
    ].join(';');
    button.onmouseenter = () => {
      if (button.disabled) return;
      button.style.background = '#c9a24d'; button.style.color = '#182c2e'; button.style.borderColor = '#c9a24d';
    };
    button.onmouseleave = () => {
      if (button.disabled) return;
      button.style.background = '#243a3d'; button.style.color = '#f2e5c8'; button.style.borderColor = '#8a6d2f';
    };
    button.addEventListener('click', () => {
      if (button.disabled) return;
      if (handlers[handlerFor[id]]) handlers[handlerFor[id]]();
    });
    panel.appendChild(button);
    return button;
  }

  const timeButton = makeButton('trade-time', 'Beli +15 detik dusk — 1 koin');
  makeButton('trade-hint', 'Petunjuk route aman — gratis');
  const oilButton = makeButton('trade-oil', 'Minyak lentera: sprint +40% 20 detik — 1 koin');
  const closeButton = makeButton('trade-close', 'Tutup (Esc)');
  closeButton.style.cssText += 'margin-top:14px;background:transparent;opacity:0.85;';

  let isOpen = false, coins = 0;
  function setCoins(value) {
    coins = value;
    coinLine.textContent = `Koin lentera: ${coins}`;
    const afford = coins >= 1;
    for (const button of [timeButton, oilButton]) {
      button.disabled = !afford;
      button.style.opacity = afford ? '1' : '0.45';
      button.style.cursor = afford ? 'pointer' : 'not-allowed';
    }
  }
  function open(startCoins) { setCoins(startCoins); isOpen = true; panel.style.display = 'block'; }
  function close() { isOpen = false; panel.style.display = 'none'; }
  setCoins(0);

  return { open, close, setCoins, get isOpen() { return isOpen; } };
}
