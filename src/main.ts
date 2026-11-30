import { createGame, tick } from './engine';
import { render } from './ui/renderer';

const app = document.getElementById('app');
if (app) {
  app.innerHTML = `
    <div class="wrap">
      <h1>MossGarden</h1>
      <canvas id="garden" width="800" height="600"></canvas>
    </div>`;
  const canvas = document.getElementById('garden') as HTMLCanvasElement;
  const ctx = canvas.getContext('2d');
  const state = createGame(1);
  let last = performance.now();
  function frame(now: number) {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    tick(state, dt);
    if (ctx) render(ctx, state, { width: canvas.width, height: canvas.height, time: now / 1000 });
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
