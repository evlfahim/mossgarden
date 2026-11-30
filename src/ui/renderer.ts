import type { GameState, GrowthStage, Pest } from '../engine/types';

export interface RenderOptions {
  width: number;
  height: number;
  time?: number; // animation clock (seconds) for sway/pulse
}

const STAGE_COLORS: Record<GrowthStage, string> = {
  sprout: '#7ed957',
  leaf: '#3fae4a',
  bloom: '#ff7eb6',
  fruit: '#ffb347',
};

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPlant(ctx: CanvasRenderingContext2D, x: number, y: number, stage: GrowthStage, growth: number, sway: number) {
  const size = 14 + growth * 6;
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(sway);
  // stem
  ctx.strokeStyle = '#2d7a3a';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(0, -size);
  ctx.stroke();
  if (stage === 'sprout') {
    ctx.fillStyle = STAGE_COLORS.sprout;
    ctx.beginPath(); ctx.ellipse(-5, -size, 6, 3, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(5, -size, 6, 3, 0.6, 0, Math.PI * 2); ctx.fill();
  } else if (stage === 'leaf') {
    ctx.fillStyle = STAGE_COLORS.leaf;
    for (const [dx, dy, rot] of [[-8, -size * 0.6, -0.7], [8, -size * 0.6, 0.7], [0, -size, 0]] as const) {
      ctx.save(); ctx.translate(dx, dy); ctx.rotate(rot);
      ctx.beginPath(); ctx.ellipse(0, 0, 9, 4, 0, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  } else if (stage === 'bloom') {
    ctx.fillStyle = STAGE_COLORS.leaf;
    ctx.beginPath(); ctx.ellipse(-7, -size * 0.5, 8, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -size * 0.5, 8, 4, 0.6, 0, Math.PI * 2); ctx.fill();
    // flower
    ctx.fillStyle = STAGE_COLORS.bloom;
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      ctx.beginPath(); ctx.ellipse(Math.cos(a) * 6, -size + Math.sin(a) * 6, 5, 3, a, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = '#ffe066';
    ctx.beginPath(); ctx.arc(0, -size, 4, 0, Math.PI * 2); ctx.fill();
  } else {
    ctx.fillStyle = STAGE_COLORS.leaf;
    ctx.beginPath(); ctx.ellipse(-7, -size * 0.5, 8, 4, -0.6, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(7, -size * 0.5, 8, 4, 0.6, 0, Math.PI * 2); ctx.fill();
    // fruit cluster
    ctx.fillStyle = STAGE_COLORS.fruit;
    ctx.beginPath(); ctx.arc(-5, -size, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(5, -size - 2, 5, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, -size - 7, 4, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

function drawPest(ctx: CanvasRenderingContext2D, pest: Pest, x: number, y: number, t: number) {
  const bob = Math.sin(t * 4 + pest.id) * 2;
  ctx.save();
  ctx.translate(x, y + bob);
  const colors: Record<Pest['kind'], string> = { aphid: '#8bc34a', slug: '#9e7bb5', moth: '#e0a458' };
  ctx.fillStyle = colors[pest.kind];
  ctx.beginPath(); ctx.ellipse(0, 0, 7, 5, 0, 0, Math.PI * 2); ctx.fill();
  // wings / antennae
  ctx.strokeStyle = 'rgba(0,0,0,0.35)';
  ctx.lineWidth = 1;
  ctx.beginPath(); ctx.moveTo(-3, -4); ctx.lineTo(-6, -9); ctx.moveTo(3, -4); ctx.lineTo(6, -9); ctx.stroke();
  // hp bar
  const w = 18;
  ctx.fillStyle = 'rgba(0,0,0,0.4)';
  ctx.fillRect(-w / 2, -16, w, 3);
  ctx.fillStyle = '#ff5252';
  ctx.fillRect(-w / 2, -16, w * Math.max(0, pest.hp / pest.maxHp), 3);
  ctx.restore();
}


export interface PlotRect { index: number; x: number; y: number; w: number; h: number }

export function plotRects(state: GameState, width: number, height: number): PlotRect[] {
  const cols = 2;
  const rows = Math.ceil(state.plots.length / cols);
  const meterY = 12;
  const gridTop = meterY + 18 + 56;
  const gridBottom = height - 12;
  const cellW = (width - 24) / cols;
  const cellH = (gridBottom - gridTop) / rows;
  const rects: PlotRect[] = [];
  for (let i = 0; i < state.plots.length; i++) {
    const col = i % cols;
    const row = Math.floor(i / cols);
    rects.push({ index: i, x: 12 + col * cellW + 8, y: gridTop + row * cellH + 8, w: cellW - 16, h: cellH - 16 });
  }
  return rects;
}

export function render(ctx: CanvasRenderingContext2D, state: GameState, opts: RenderOptions): void {
  const { width, height } = opts;
  const t = opts.time ?? state.time;

  // background
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, '#0e2418');
  bg.addColorStop(1, '#1b3a24');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // vitality meter (top bar)
  const meterH = 18;
  const meterX = 16, meterY = 12, meterW = width - 32, meterH2 = meterH;
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  roundRect(ctx, meterX, meterY, meterW, meterH2, 9); ctx.fill();
  const frac = state.maxVitality > 0 ? state.vitality / state.maxVitality : 0;
  const vColor = frac > 0.5 ? '#4ade80' : frac > 0.25 ? '#facc15' : '#f87171';
  if (frac > 0) {
    ctx.fillStyle = vColor;
    roundRect(ctx, meterX + 2, meterY + 2, (meterW - 4) * frac, meterH2 - 4, 7); ctx.fill();
  }
  ctx.fillStyle = '#e8f5e9';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(`Vitality ${Math.ceil(state.vitality)} / ${state.maxVitality}`, meterX + meterW / 2, meterY + meterH2 / 2);

  // event banners
  if (state.droughtRemaining > 0) {
    ctx.fillStyle = 'rgba(255,180,60,0.9)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('☀ DROUGHT — income halved', width / 2, meterY + meterH2 + 16);
  }
  if (state.blightRemaining > 0) {
    ctx.fillStyle = 'rgba(200,80,220,0.9)';
    ctx.font = 'bold 13px system-ui, sans-serif';
    ctx.fillText('☣ BLIGHT — vitality draining', width / 2, meterY + meterH2 + 36);
  }

  // plot grid
  const cols = 2;
  const rows = Math.ceil(state.plots.length / cols);
  const gridTop = meterY + meterH2 + 56;
  const gridBottom = height - 12;
  const cellW = (width - 24) / cols;
  const cellH = (gridBottom - gridTop) / rows;

  for (let i = 0; i < state.plots.length; i++) {
    const plot = state.plots[i];
    const col = i % cols;
    const row = Math.floor(i / cols);
    const x = 12 + col * cellW + 8;
    const y = gridTop + row * cellH + 8;
    const w = cellW - 16;
    const h = cellH - 16;

    // soil
    ctx.fillStyle = plot.unlocked ? '#3a2a1a' : '#241d14';
    roundRect(ctx, x, y, w, h, 12); ctx.fill();
    ctx.strokeStyle = plot.unlocked ? '#5a4028' : '#33291c';
    ctx.lineWidth = 2;
    roundRect(ctx, x, y, w, h, 12); ctx.stroke();

    if (!plot.unlocked) {
      ctx.fillStyle = '#6b5b45';
      ctx.font = '13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('🔒 locked', x + w / 2, y + h / 2);
      continue;
    }

    // soil mound
    ctx.fillStyle = '#2c2013';
    ctx.beginPath(); ctx.ellipse(x + w / 2, y + h - 18, w * 0.32, 10, 0, 0, Math.PI * 2); ctx.fill();

    if (plot.plant) {
      const sway = Math.sin(t * 1.5 + plot.index * 1.3) * 0.06;
      drawPlant(ctx, x + w / 2, y + h - 22, plot.plant.stage, plot.plant.growth, sway);
      // growth progress bar
      const bw = w * 0.6;
      ctx.fillStyle = 'rgba(0,0,0,0.4)';
      ctx.fillRect(x + w / 2 - bw / 2, y + h - 12, bw, 4);
      ctx.fillStyle = STAGE_COLORS[plot.plant.stage];
      ctx.fillRect(x + w / 2 - bw / 2, y + h - 12, bw * plot.plant.growth, 4);
    } else {
      ctx.fillStyle = '#7a6a52';
      ctx.font = '12px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('empty — click to plant', x + w / 2, y + h / 2);
    }

    // pests on this plot
    const plotPests = state.pests.filter(p => p.plotIndex === plot.index);
    plotPests.forEach((pest, k) => {
      const px = x + w / 2 + (k - (plotPests.length - 1) / 2) * 26;
      const py = y + 26 + (k % 2) * 10;
      drawPest(ctx, pest, px, py, t);
    });

    // plot label
    ctx.fillStyle = '#a08b6d';
    ctx.font = '10px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(`Plot ${plot.index + 1}`, x + 8, y + 14);
  }

  // currency / time footer
  ctx.fillStyle = '#e8f5e9';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`🪙 ${Math.floor(state.currency)}`, 16, height - 18);
  ctx.textAlign = 'right';
  ctx.fillText(`t=${Math.floor(state.time)}s  prestige ${state.prestige}`, width - 16, height - 18);
}
