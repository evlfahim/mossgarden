import {
  createGame, tick, plantAt, tendPlot, tendAll,
  cycleSpeed, togglePause, buyUpgrade, unlockPlot, unlockCost, prestigeReset, prestigeCost,
  UPGRADE_DEFS, getUpgrade, upgradeCost, SELL_VALUE, plantCost, requestSell, confirmSell,
} from './engine';
import { render, plotRects } from './ui/renderer';
import { saveGame, loadGame, applyOfflineProgress } from './engine/save';
import { createSfx, EVENT_SOUND } from './ui/sfx';

const app = document.getElementById('app');
if (app) {
  app.innerHTML = `
    <div class="wrap">
      <h1>MossGarden</h1>
      <canvas id="garden" width="800" height="600"></canvas>
      <div class="controls">
        <button id="btn-pause">⏸ Pause</button>
        <button id="btn-speed">Speed ×1</button>
        <button id="btn-tend">Tend all</button>
        <button id="btn-prestige">Prestige</button>
        <button id="btn-sfx">🔊 SFX</button>
      </div>
      <div class="panel">
        <h2>Upgrades</h2>
        <div id="upgrades"></div>
        <h2>Plots</h2>
        <div id="plots"></div>
        <h2>Events</h2>
        <ul id="events"></ul>
      </div>
    </div>`;
  const canvas = document.getElementById('garden') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const loaded = loadGame(localStorage);
  let state = loaded ? loaded.state : createGame(1);
  if (loaded && loaded.offlineSeconds > 5) {
    const applied = applyOfflineProgress(state, loaded.offlineSeconds);
    state.events.push({ type: 'welcome', time: state.time, message: `Welcome back! ${Math.floor(applied)}s of offline progress` });
  }

  // ---- canvas pointer input (mouse + touch via Pointer Events) ----
  const sfx = createSfx();
  const seenEvents = new Set<import('./engine/types').GameEvent>();
  function handlePointer(clientX: number, clientY: number) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);
    const rects = plotRects(state, canvas.width, canvas.height);
    for (const r of rects) {
      if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
        const plot = state.plots[r.index];
        if (!plot.unlocked) { unlockPlot(state, r.index); continue; }
        const plotPests = state.pests.filter(p => p.plotIndex === r.index);
        if (plotPests.length > 0) { tendPlot(state, r.index); continue; }
        if (!plot.plant) { plantAt(state, r.index); continue; }
        if (state.pendingSell === r.index) confirmSell(state, r.index);
        else requestSell(state, r.index);
        break;
      }
    }
  }
  canvas.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    handlePointer(e.clientX, e.clientY);
  });
  // touch-action handled via CSS; pointerdown covers mouse + touch

  // ---- SFX toggle ----
  const btnSfx = document.getElementById('btn-sfx') as HTMLButtonElement;
  function refreshSfxBtn() { btnSfx.textContent = sfx.isEnabled?.() ? '🔊 SFX' : '🔇 SFX'; }
  btnSfx.addEventListener('click', () => {
    sfx.setEnabled?.(!sfx.isEnabled?.());
    refreshSfxBtn();
  });
  refreshSfxBtn();

  // ---- buttons ----
  const btnPause = document.getElementById('btn-pause') as HTMLButtonElement;
  const btnSpeed = document.getElementById('btn-speed') as HTMLButtonElement;
  const btnTend = document.getElementById('btn-tend') as HTMLButtonElement;
  const btnPrestige = document.getElementById('btn-prestige') as HTMLButtonElement;
  btnPause.addEventListener('click', () => togglePause(state));
  btnSpeed.addEventListener('click', () => cycleSpeed(state));
  btnTend.addEventListener('click', () => tendAll(state));
  btnPrestige.addEventListener('click', () => prestigeReset(state));

  // ---- UI refresh ----
  const upgradesEl = document.getElementById('upgrades') as HTMLDivElement;
  const plotsEl = document.getElementById('plots') as HTMLDivElement;
  const eventsEl = document.getElementById('events') as HTMLUListElement;

  function refreshUI() {
    btnPause.textContent = state.paused ? '▶ Resume' : '⏸ Pause';
    btnSpeed.textContent = `Speed ×${state.speed}`;
    btnPrestige.textContent = `Prestige (${prestigeCost(state)})`;
    btnPrestige.disabled = state.currency < prestigeCost(state);

    upgradesEl.innerHTML = '';
    for (const def of UPGRADE_DEFS) {
      const up = getUpgrade(state, def.id);
      const lvl = up?.level ?? 0;
      const cost = upgradeCost(def, lvl);
      const btn = document.createElement('button');
      btn.className = 'upg';
      btn.textContent = `${def.name} Lv${lvl}/${def.maxLevel} — ${cost}🪙`;
      btn.disabled = lvl >= def.maxLevel || state.currency < cost;
      btn.title = def.description;
      btn.addEventListener('click', () => buyUpgrade(state, def.id));
      upgradesEl.appendChild(btn);
    }

    plotsEl.innerHTML = '';
    state.plots.forEach((plot, i) => {
      const btn = document.createElement('button');
      btn.className = 'plotbtn';
      if (!plot.unlocked) {
        btn.textContent = `Plot ${i + 1} 🔒 ${unlockCost(state)}🪙`;
        btn.disabled = state.currency < unlockCost(state);
        btn.addEventListener('click', () => unlockPlot(state, i));
      } else if (plot.plant) {
        const pending = state.pendingSell === i;
        btn.textContent = pending
          ? `Plot ${i + 1}: Confirm sell ${plot.plant.kind} (${plot.plant.stage}) for ${SELL_VALUE[plot.plant.stage]}🪙?`
          : `Plot ${i + 1}: ${plot.plant.kind} (${plot.plant.stage}) — sell ${SELL_VALUE[plot.plant.stage]}🪙`;
        btn.classList.toggle('pending', pending);
        btn.addEventListener('click', () => {
          if (state.pendingSell === i) confirmSell(state, i);
          else requestSell(state, i);
        });
      } else {
        const cost = plantCost();
        btn.textContent = `Plot ${i + 1}: empty — plant (${cost}🪙)`;
        btn.disabled = state.currency < cost;
        btn.addEventListener('click', () => plantAt(state, i));
      }
      plotsEl.appendChild(btn);
    });

    eventsEl.innerHTML = '';
    for (const ev of state.events.slice(-8).reverse()) {
      const li = document.createElement('li');
      if (ev.type === 'error') li.className = 'error';
      li.textContent = `[${Math.floor(ev.time)}s] ${ev.message}`;
      eventsEl.appendChild(li);
    }
  }

  let last = performance.now();
  let uiTimer = 0;
  let saveTimer = 0;
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    tick(state, dt);
    // play sounds for newly pushed events
    const current = new Set(state.events);
    for (const ev of state.events) {
      if (!seenEvents.has(ev)) {
        seenEvents.add(ev);
        const name = EVENT_SOUND[ev.type];
        if (name) sfx.play(name);
      }
    }
    for (const ev of seenEvents) if (!current.has(ev)) seenEvents.delete(ev);
    if (ctx) render(ctx, state, { width: canvas.width, height: canvas.height, time: now / 1000 });
    uiTimer += dt;
    if (uiTimer > 0.25) { uiTimer = 0; refreshUI(); }
    saveTimer += dt;
    if (saveTimer > 5) { saveTimer = 0; saveGame(state, localStorage); }
    requestAnimationFrame(frame);
  }
  window.addEventListener('beforeunload', () => saveGame(state, localStorage));
  document.addEventListener('visibilitychange', () => { if (document.hidden) saveGame(state, localStorage); });
  refreshUI();
  requestAnimationFrame(frame);
}
