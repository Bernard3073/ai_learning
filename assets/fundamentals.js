/* ============================================================
   Interactive graphics for the Fundamentals chapters (F1–F8).
   Each demo looks for its own canvas and quietly skips if absent.
   Text drawn on canvas goes through L(en, zh) and every demo
   redraws on the "langchange" event fired by site.js.
   ============================================================ */

const COL = {
  text: "#d6dde6", dim: "#9aa7b4", grid: "#2b3340", card: "#1b222c", bg: "#0b0f14",
  blue: "#6ea8fe", green: "#7ee7c7", orange: "#f0a36b", yellow: "#f0c674", red: "#f47067", purple: "#c49cff",
};
const $ = (id) => document.getElementById(id);
const onLang = (fn) => document.addEventListener("langchange", fn);
const FONT = "12px -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', sans-serif";

function bindRange(id, fmt, fn) {
  const el = $(id), out = $(id + "Out");
  const upd = () => { if (out) out.textContent = fmt(+el.value); };
  el.addEventListener("input", () => { upd(); fn(); });
  upd();
  return el;
}
function toggleGroup(ids, fn) { // radio-style buttons
  ids.forEach((id) => $(id).addEventListener("click", () => {
    ids.forEach((j) => $(j).classList.toggle("on", j === id)); fn(id);
  }));
}
/* linear map helper: data -> pixels */
function scaler(x0, x1, p0, p1) { return (v) => p0 + ((v - x0) / (x1 - x0)) * (p1 - p0); }
function axes(ctx, X, Y, x0, x1, y0, y1, xt, yt, fmtx = (v) => v, fmty = (v) => v) {
  ctx.strokeStyle = COL.grid; ctx.lineWidth = 1; ctx.fillStyle = COL.dim; ctx.font = FONT;
  for (const v of xt) { ctx.beginPath(); ctx.moveTo(X(v), Y(y0)); ctx.lineTo(X(v), Y(y1)); ctx.stroke(); ctx.fillText(fmtx(v), X(v) - 8, Y(y0) + 15); }
  for (const v of yt) { ctx.beginPath(); ctx.moveTo(X(x0), Y(v)); ctx.lineTo(X(x1), Y(v)); ctx.stroke(); ctx.fillText(fmty(v), X(x0) - 34, Y(v) + 4); }
}
function curve(ctx, X, Y, xs, f, color, width = 2, dash = []) {
  ctx.strokeStyle = color; ctx.lineWidth = width; ctx.setLineDash(dash); ctx.beginPath();
  let started = false;
  for (const x of xs) {
    const y = f(x);
    if (!isFinite(y)) { started = false; continue; }
    if (!started) { ctx.moveTo(X(x), Y(y)); started = true; } else ctx.lineTo(X(x), Y(y));
  }
  ctx.stroke(); ctx.setLineDash([]);
}
const linspace = (a, b, n) => Array.from({ length: n }, (_, i) => a + ((b - a) * i) / (n - 1));
function legend(ctx, items, x, y) {
  ctx.font = FONT;
  items.forEach(([label, color, dash], i) => {
    const yy = y + i * 18;
    ctx.strokeStyle = color; ctx.lineWidth = 2.5; ctx.setLineDash(dash || []);
    ctx.beginPath(); ctx.moveTo(x, yy); ctx.lineTo(x + 22, yy); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.text; ctx.fillText(label, x + 28, yy + 4);
  });
}
/* seeded RNG so "random" demos are repeatable */
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }
const erf = (x) => { const s = Math.sign(x); x = Math.abs(x); const t = 1 / (1 + 0.3275911 * x); const y = 1 - (((((1.061405429 * t - 1.453152027) * t) + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t * Math.exp(-x * x); return s * y; };
const Phi = (x) => 0.5 * (1 + erf(x / Math.SQRT2));
const phi = (x) => Math.exp(-0.5 * x * x) / Math.sqrt(2 * Math.PI);
const sigm = (x) => 1 / (1 + Math.exp(-x));
/* least squares with a tiny ridge: solve (AᵀA + λI) c = Aᵀy by Gaussian elimination */
function lstsq(A, y, ridge = 1e-9) {
  const n = A[0].length, M = Array.from({ length: n }, () => new Float64Array(n + 1));
  for (let r = 0; r < A.length; r++) for (let i = 0; i < n; i++) { M[i][n] += A[r][i] * y[r]; for (let j = 0; j < n; j++) M[i][j] += A[r][i] * A[r][j]; }
  for (let i = 0; i < n; i++) M[i][i] += ridge;
  for (let i = 0; i < n; i++) {
    let p = i; for (let r = i + 1; r < n; r++) if (Math.abs(M[r][i]) > Math.abs(M[p][i])) p = r;
    [M[i], M[p]] = [M[p], M[i]];
    for (let r = 0; r < n; r++) if (r !== i) { const f = M[r][i] / M[i][i]; for (let c = i; c <= n; c++) M[r][c] -= f * M[i][c]; }
  }
  return Array.from({ length: n }, (_, i) => M[i][n] / M[i][i]);
}

/* ------------------------------------------------------------------
   F1 · Loss shapes
------------------------------------------------------------------ */
(function lossDemo() {
  const cv = $("lossCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H);
  let mode = "reg";
  const delta = bindRange("lossDelta", (v) => v.toFixed(1), draw);
  const gamma = bindRange("lossGamma", (v) => v.toFixed(1), draw);
  toggleGroup(["lossReg", "lossCls"], (id) => { mode = id === "lossReg" ? "reg" : "cls"; draw(); });
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const d = +delta.value, g = +gamma.value;
    if (mode === "reg") {
      const X = scaler(-3, 3, 60, W - 200), Y = scaler(0, 4.5, H - 34, 16);
      axes(ctx, X, Y, -3, 3, 0, 4.5, [-3, -2, -1, 0, 1, 2, 3], [0, 1, 2, 3, 4]);
      const xs = linspace(-3, 3, 400);
      curve(ctx, X, Y, xs, (e) => (e * e <= 4.5 ? e * e : NaN), COL.blue, 2.5);
      curve(ctx, X, Y, xs, (e) => Math.abs(e), COL.green, 2.5);
      curve(ctx, X, Y, xs, (e) => (Math.abs(e) <= d ? 0.5 * e * e : d * (Math.abs(e) - 0.5 * d)), COL.orange, 2.5);
      ctx.fillStyle = COL.dim; ctx.fillText(L("error  y − ŷ", "誤差  y − ŷ"), X(3) - 60, H - 4);
      legend(ctx, [[L("MSE: e²  (outliers dominate)", "MSE：e²（離群值主導）"), COL.blue], [L("L1: |e|  (robust)", "L1：|e|（穩健）"), COL.green], [`Huber, δ = ${d.toFixed(1)}`, COL.orange]], W - 185, 30);
    } else {
      const X = scaler(0, 1, 60, W - 200), Y = scaler(0, 4.6, H - 34, 16);
      axes(ctx, X, Y, 0, 1, 0, 4.6, [0, 0.2, 0.4, 0.6, 0.8, 1], [0, 1, 2, 3, 4], (v) => v.toFixed(1));
      const xs = linspace(0.01, 1, 400);
      curve(ctx, X, Y, xs, (p) => -Math.log(p), COL.blue, 2.5);
      curve(ctx, X, Y, xs, (p) => -Math.pow(1 - p, g) * Math.log(p), COL.orange, 2.5);
      ctx.fillStyle = COL.dim; ctx.fillText(L("p of the true class", "正確類別的機率 p"), X(1) - 110, H - 4);
      ctx.fillStyle = COL.green; ctx.fillText(L("easy, confident →", "簡單、有把握 →"), X(0.72), Y(0.35));
      legend(ctx, [[L("cross-entropy: −log p", "cross-entropy：−log p"), COL.blue], [L(`focal: −(1−p)^${g.toFixed(1)} log p`, `focal：−(1−p)^${g.toFixed(1)} log p`), COL.orange]], W - 185, 30);
    }
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F1 · Gradient descent on a rotated, elongated bowl
------------------------------------------------------------------ */
(function gdDemo() {
  const cv = $("gdCanvas"); if (!cv) return;
  const W = 720, H = 380, ctx = setupCanvas(cv, W, H);
  const a = 1, b = 12, th = (25 * Math.PI) / 180, c = Math.cos(th), s = Math.sin(th);
  const f = (x, y) => { const u = c * x + s * y, v = -s * x + c * y; return 0.5 * (a * u * u + b * v * v); };
  const grad = (x, y) => { const u = c * x + s * y, v = -s * x + c * y; return [a * u * c - b * v * s, a * u * s + b * v * c]; };
  const X = scaler(-3.6, 3.6, 0, W), Y = scaler(-1.9, 1.9, H, 0);
  const Xi = (px) => -3.6 + (px / W) * 7.2, Yi = (py) => 1.9 - (py / H) * 3.8;
  let start = [-3.0, 1.3], anim = 0, raf = 0;
  const lr = bindRange("gdLr", (v) => v.toFixed(3), restart);
  const beta = bindRange("gdBeta", (v) => v.toFixed(2), restart);
  const steps = bindRange("gdSteps", (v) => v, restart);
  $("gdRun").addEventListener("click", restart);
  cv.addEventListener("click", (e) => {
    const r = cv.getBoundingClientRect();
    start = [Xi(((e.clientX - r.left) / r.width) * W), Yi(((e.clientY - r.top) / r.height) * H)];
    restart();
  });
  // background: banded heat map of log-loss, cached once
  const bg = document.createElement("canvas"); bg.width = W; bg.height = H;
  (function paint() {
    const g = bg.getContext("2d"), step = 3;
    for (let py = 0; py < H; py += step) for (let px = 0; px < W; px += step) {
      const v = Math.log(f(Xi(px), Yi(py)) + 0.02), band = Math.floor(v * 2.2);
      const t = Math.min(1, Math.max(0, (v + 4) / 7));
      g.fillStyle = cmap(0.08 + 0.55 * t); g.globalAlpha = band % 2 ? 0.85 : 1; g.fillRect(px, py, step, step);
    }
    g.globalAlpha = 1;
  })();
  function path() {
    const pts = [start.slice()]; let [x, y] = start, vx = 0, vy = 0, diverged = false;
    for (let k = 0; k < +steps.value; k++) {
      const [gx, gy] = grad(x, y);
      vx = +beta.value * vx + gx; vy = +beta.value * vy + gy;
      x -= +lr.value * vx; y -= +lr.value * vy;
      if (!isFinite(x) || Math.abs(x) > 60 || Math.abs(y) > 60) { diverged = true; break; }
      pts.push([x, y]);
    }
    return { pts, diverged };
  }
  function restart() { cancelAnimationFrame(raf); anim = 0; tick(); }
  function tick() {
    const { pts, diverged } = path();
    anim = Math.min(pts.length, anim + 2);
    ctx.clearRect(0, 0, W, H); ctx.drawImage(bg, 0, 0, W, H);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X(0), Y(0), 4, 0, 7); ctx.fill();
    ctx.strokeStyle = COL.orange; ctx.lineWidth = 2; ctx.beginPath();
    pts.slice(0, anim).forEach(([x, y], i) => (i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke();
    pts.slice(0, anim).forEach(([x, y], i) => { ctx.fillStyle = i ? COL.orange : COL.green; ctx.beginPath(); ctx.arc(X(x), Y(y), i ? 2.5 : 5, 0, 7); ctx.fill(); });
    const last = pts[anim - 1];
    ctx.fillStyle = "rgba(11,15,20,.82)"; ctx.fillRect(10, 10, 300, 46);
    ctx.font = FONT; ctx.fillStyle = COL.text;
    ctx.fillText(L(`step ${anim - 1} / ${+steps.value}   loss = ${f(...last).toExponential(2)}`, `第 ${anim - 1} / ${+steps.value} 步   loss = ${f(...last).toExponential(2)}`), 20, 28);
    ctx.fillStyle = diverged ? COL.red : COL.dim;
    ctx.fillText(diverged ? L("diverged: η too large for the steep direction", "發散：η 對陡峭方向來說太大") : L("● start (click to move)   ● minimum", "● 起點（點擊可移動）   ● 最低點"), 20, 46);
    if (anim < pts.length) raf = requestAnimationFrame(tick);
  }
  onLang(() => { anim = 1e9; tick(); }); restart();
})();

/* ------------------------------------------------------------------
   F2 · Sum of ReLUs approximating a curve
------------------------------------------------------------------ */
(function reluSumDemo() {
  const cv = $("reluSumCanvas"); if (!cv) return;
  const W = 720, H = 280, ctx = setupCanvas(cv, W, H);
  const target = (x) => Math.sin(1.6 * x) + 0.25 * x;
  const xs = linspace(-3, 3, 241), ys = xs.map(target);
  const K = bindRange("reluSumK", (v) => v, draw);
  function draw() {
    const k = +K.value, knots = Array.from({ length: k }, (_, i) => -3 + (6 * (i + 0.5)) / k);
    const feats = (x) => [1, x, ...knots.map((b) => Math.max(0, x - b))];
    const coef = lstsq(xs.map(feats), ys, 1e-6);
    const yhat = (x) => feats(x).reduce((t, v, i) => t + v * coef[i], 0);
    const mse = xs.reduce((t, x, i) => t + (yhat(x) - ys[i]) ** 2, 0) / xs.length;
    ctx.clearRect(0, 0, W, H);
    const X = scaler(-3, 3, 50, W - 20), Y = scaler(-2, 2, H - 30, 14);
    axes(ctx, X, Y, -3, 3, -2, 2, [-3, -2, -1, 0, 1, 2, 3], [-2, -1, 0, 1, 2]);
    knots.forEach((bk) => { ctx.strokeStyle = "rgba(240,163,107,.35)"; ctx.setLineDash([3, 4]); ctx.beginPath(); ctx.moveTo(X(bk), Y(-2)); ctx.lineTo(X(bk), Y(2)); ctx.stroke(); ctx.setLineDash([]); });
    curve(ctx, X, Y, xs, target, COL.dim, 2, [6, 5]);
    curve(ctx, X, Y, xs, yhat, COL.green, 3);
    ctx.font = FONT; ctx.fillStyle = COL.text;
    ctx.fillText(k === 0 ? L("0 units: only a straight line is possible", "0 個單元：只能是一條直線") : L(`${k} ReLU units → ${k} kinks (orange)`, `${k} 個 ReLU 單元 → ${k} 個轉折點（橘色）`), 60, 30);
    ctx.fillStyle = COL.dim; ctx.fillText(`MSE = ${mse.toFixed(4)}`, 60, 48);
    legend(ctx, [[L("target", "目標"), COL.dim, [6, 5]], [L("network fit", "網路擬合"), COL.green]], W - 150, 30);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F2 · Activation explorer
------------------------------------------------------------------ */
(function actDemo() {
  const cv = $("actCanvas"); if (!cv) return;
  const W = 720, H = 320, ctx = setupCanvas(cv, W, H);
  const FN = [
    { n: "Sigmoid", c: COL.yellow, f: sigm, d: (x) => sigm(x) * (1 - sigm(x)) },
    { n: "Tanh", c: COL.purple, f: Math.tanh, d: (x) => 1 - Math.tanh(x) ** 2 },
    { n: "ReLU", c: COL.blue, f: (x) => Math.max(0, x), d: (x) => (x > 0 ? 1 : 0), on: true },
    { n: "Leaky ReLU (α=0.1)", c: "#9ad0ff", f: (x) => (x > 0 ? x : 0.1 * x), d: (x) => (x > 0 ? 1 : 0.1) },
    { n: "ELU", c: COL.red, f: (x) => (x > 0 ? x : Math.exp(x) - 1), d: (x) => (x > 0 ? 1 : Math.exp(x)) },
    { n: "GELU", c: COL.green, f: (x) => x * Phi(x), d: (x) => Phi(x) + x * phi(x), on: true },
    { n: "SiLU / Swish", c: COL.orange, f: (x) => x * sigm(x), d: (x) => sigm(x) * (1 + x * (1 - sigm(x))) },
  ];
  const box = $("actBtns");
  FN.forEach((fn) => {
    const b = document.createElement("button"); b.className = "btn" + (fn.on ? " on" : ""); b.textContent = fn.n;
    b.style.borderLeft = `4px solid ${fn.c}`;
    b.onclick = () => { fn.on = !fn.on; b.classList.toggle("on", fn.on); draw(); };
    box.appendChild(b);
  });
  if (!FN.some((f) => f.on)) FN[2].on = true;
  $("actDeriv").addEventListener("input", draw);
  let hx = null;
  const X = scaler(-5, 5, 50, W - 20), Y = scaler(-1.5, 3.5, H - 30, 12);
  cv.addEventListener("mousemove", (e) => { const r = cv.getBoundingClientRect(); const px = ((e.clientX - r.left) / r.width) * W; hx = -5 + ((px - 50) / (W - 70)) * 10; draw(); });
  cv.addEventListener("mouseleave", () => { hx = null; draw(); });
  function draw() {
    ctx.clearRect(0, 0, W, H);
    axes(ctx, X, Y, -5, 5, -1.5, 3.5, [-4, -2, 0, 2, 4], [-1, 0, 1, 2, 3]);
    ctx.strokeStyle = "#4a5566"; ctx.beginPath(); ctx.moveTo(X(-5), Y(0)); ctx.lineTo(X(5), Y(0)); ctx.moveTo(X(0), Y(-1.5)); ctx.lineTo(X(0), Y(3.5)); ctx.stroke();
    const xs = linspace(-5, 5, 500), on = FN.filter((f) => f.on);
    on.forEach((fn) => {
      curve(ctx, X, Y, xs, fn.f, fn.c, 2.6);
      if ($("actDeriv").checked) curve(ctx, X, Y, xs, fn.d, fn.c, 1.6, [5, 4]);
    });
    if (hx !== null && hx >= -5 && hx <= 5) {
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.moveTo(X(hx), Y(-1.5)); ctx.lineTo(X(hx), Y(3.5)); ctx.stroke();
      const lines = on.map((fn) => [`${fn.n}:  f = ${fn.f(hx).toFixed(3)}   f′ = ${fn.d(hx).toFixed(3)}`, fn.c]);
      const bx = X(hx) > W / 2 ? X(hx) - 290 : X(hx) + 10;
      ctx.fillStyle = "rgba(11,15,20,.9)"; ctx.fillRect(bx, 16, 280, 22 + lines.length * 17);
      ctx.font = FONT; ctx.fillStyle = COL.text; ctx.fillText(`x = ${hx.toFixed(2)}`, bx + 10, 32);
      lines.forEach(([t, c], i) => { ctx.fillStyle = c; ctx.fillText(t, bx + 10, 50 + i * 17); });
    } else {
      ctx.font = FONT; ctx.fillStyle = COL.dim;
      ctx.fillText(L("solid = f(x)   dashed = f′(x)   (toggle functions with the buttons)", "實線 = f(x)   虛線 = f′(x)   （用按鈕切換函數）"), 60, 28);
    }
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F3 · Learning rate on a parabola
------------------------------------------------------------------ */
(function lrDemo() {
  const cv = $("lrCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H);
  const eta = bindRange("lrEta", (v) => v.toFixed(2), draw);
  const presets = { lrSmall: 0.03, lrGood: 0.3, lrOsc: 0.85, lrBig: 1.05 };
  Object.entries(presets).forEach(([id, v]) => $(id).addEventListener("click", () => { eta.value = v; eta.dispatchEvent(new Event("input")); }));
  function draw() {
    const e = +eta.value, N = 12, ws = [1.8];
    for (let k = 0; k < N; k++) ws.push(ws[k] * (1 - 2 * e));
    ctx.clearRect(0, 0, W, H);
    // left: the bowl
    const X = scaler(-2.4, 2.4, 40, 400), Y = scaler(0, 5.8, H - 30, 18);
    axes(ctx, X, Y, -2.4, 2.4, 0, 5.8, [-2, -1, 0, 1, 2], [0, 2, 4]);
    curve(ctx, X, Y, linspace(-2.4, 2.4, 200), (w) => w * w, COL.dim, 2);
    ctx.strokeStyle = COL.orange; ctx.lineWidth = 1.6; ctx.beginPath();
    ws.forEach((w, i) => { const cw = Math.max(-2.4, Math.min(2.4, w)), y = Math.min(5.8, w * w); i ? ctx.lineTo(X(cw), Y(y)) : ctx.moveTo(X(cw), Y(y)); }); ctx.stroke();
    ws.forEach((w, i) => { if (Math.abs(w) > 2.4) return; ctx.fillStyle = i ? COL.orange : COL.green; ctx.beginPath(); ctx.arc(X(w), Y(w * w), i ? 3.5 : 5, 0, 7); ctx.fill(); });
    ctx.font = FONT; ctx.fillStyle = COL.dim; ctx.fillText("w", X(2.4) - 4, H - 4); ctx.fillText("L(w) = w²", X(-2.4), 14);
    // right: loss per step
    const X2 = scaler(0, N, 460, W - 16), lmax = 6, Y2 = scaler(0, lmax, H - 30, 18);
    axes(ctx, X2, Y2, 0, N, 0, lmax, [0, 3, 6, 9, 12], [0, 2, 4, 6]);
    ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.4; ctx.beginPath();
    ws.forEach((w, i) => { const l = Math.min(lmax, w * w); i ? ctx.lineTo(X2(i), Y2(l)) : ctx.moveTo(X2(i), Y2(l)); }); ctx.stroke();
    ctx.fillStyle = COL.dim; ctx.fillText(L("loss per step", "每一步的 loss"), X2(0), 14); ctx.fillText(L("step", "步數"), X2(N) - 26, H - 4);
    const r = Math.abs(1 - 2 * e);
    const [msg, col] = e > 1 ? [L(`diverges: |1 − 2η| = ${r.toFixed(2)} > 1`, `發散：|1 − 2η| = ${r.toFixed(2)} > 1`), COL.red]
      : e > 0.5 ? [L(`oscillates: overshoots, but |1 − 2η| = ${r.toFixed(2)} < 1`, `震盪：會越過，但 |1 − 2η| = ${r.toFixed(2)} < 1`), COL.yellow]
      : e < 0.08 ? [L(`too low: shrinks only ${(100 * (1 - r)).toFixed(0)}% per step`, `太低：每步只縮小 ${(100 * (1 - r)).toFixed(0)}%`), COL.yellow]
      : [L(`converges fast: w × ${r.toFixed(2)} each step`, `快速收斂：每步 w × ${r.toFixed(2)}`), COL.green];
    ctx.fillStyle = col; ctx.fillText(msg, 60, 36);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F3 · Learning-rate schedules
------------------------------------------------------------------ */
(function schedDemo() {
  const cv = $("schedCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H), T = 1000;
  const warm = bindRange("schedWarm", (v) => v + "%", draw);
  const mn = bindRange("schedMin", (v) => v.toFixed(2), draw);
  const cyc = bindRange("schedCycles", (v) => v, draw);
  const cos = (t, T0, lo) => lo + 0.5 * (1 - lo) * (1 + Math.cos((Math.PI * t) / T0));
  const S = [
    { en: "Constant", zh: "固定", c: COL.dim, f: () => 1 },
    { en: "Step decay (÷10 at 50%, 75%)", zh: "Step decay（50%、75% 時 ÷10）", c: COL.yellow, f: (t) => (t < 0.5 * T ? 1 : t < 0.75 * T ? 0.1 : 0.01) },
    { en: "Cosine", zh: "Cosine", c: COL.blue, on: true, f: (t) => cos(t, T, +mn.value) },
    { en: "Warmup + cosine", zh: "Warmup + cosine", c: COL.green, on: true, f: (t) => { const w = (+warm.value / 100) * T; return t < w ? t / w : cos(t - w, T - w, +mn.value); } },
    { en: "Cosine restarts (SGDR)", zh: "餘弦重啟（SGDR）", c: COL.orange, f: (t) => { const L0 = T / +cyc.value; return cos(t % L0, L0, +mn.value); } },
  ];
  const box = $("schedBtns"), btns = [];
  S.forEach((s) => {
    const b = document.createElement("button"); b.className = "btn" + (s.on ? " on" : ""); b.style.borderLeft = `4px solid ${s.c}`;
    b.onclick = () => { s.on = !s.on; b.classList.toggle("on", s.on); draw(); };
    box.appendChild(b); btns.push(b);
  });
  let hx = null;
  const X = scaler(0, T, 56, W - 20), Y = scaler(0, 1.05, H - 30, 14);
  cv.addEventListener("mousemove", (e) => { const r = cv.getBoundingClientRect(); hx = Math.round(((((e.clientX - r.left) / r.width) * W - 56) / (W - 76)) * T); draw(); });
  cv.addEventListener("mouseleave", () => { hx = null; draw(); });
  function draw() {
    btns.forEach((b, i) => (b.textContent = L(S[i].en, S[i].zh)));
    ctx.clearRect(0, 0, W, H);
    axes(ctx, X, Y, 0, T, 0, 1.05, [0, 250, 500, 750, 1000], [0, 0.25, 0.5, 0.75, 1], (v) => v, (v) => v.toFixed(2));
    const ts = linspace(0, T, 1001);
    S.filter((s) => s.on).forEach((s) => {
      ctx.strokeStyle = s.c; ctx.lineWidth = 2.5; ctx.beginPath();
      ts.forEach((t, i) => (i ? ctx.lineTo(X(t), Y(s.f(t))) : ctx.moveTo(X(t), Y(s.f(t))))); ctx.stroke();
    });
    ctx.font = FONT; ctx.fillStyle = COL.dim; ctx.fillText("η / η_max", 6, 12); ctx.fillText(L("training step", "訓練步數"), W - 100, H - 4);
    if (hx !== null && hx >= 0 && hx <= T) {
      ctx.strokeStyle = "rgba(255,255,255,.35)"; ctx.beginPath(); ctx.moveTo(X(hx), Y(0)); ctx.lineTo(X(hx), Y(1.05)); ctx.stroke();
      const on = S.filter((s) => s.on), bx = X(hx) > W / 2 ? X(hx) - 250 : X(hx) + 10;
      ctx.fillStyle = "rgba(11,15,20,.9)"; ctx.fillRect(bx, 20, 240, 22 + on.length * 17);
      ctx.fillStyle = COL.text; ctx.fillText(L(`step ${hx}`, `第 ${hx} 步`), bx + 10, 36);
      on.forEach((s, i) => { ctx.fillStyle = s.c; ctx.fillText(`${L(s.en, s.zh)}: ${s.f(hx).toFixed(3)}`, bx + 10, 54 + i * 17); });
    }
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F4 · Effective decay: Adam + L2 vs AdamW
------------------------------------------------------------------ */
(function decayDemo() {
  const cv = $("decayCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H), eta = 1e-3, eps = 1e-8;
  const G = [1e-4, 1e-3, 1e-2, 1e-1, 1, 10];
  const lam = bindRange("decayLam", (v) => v.toFixed(3), draw);
  const steps = bindRange("decaySteps", (v) => v, draw);
  function draw() {
    const l = +lam.value, T = +steps.value;
    const res = G.map((g) => {
      let w = 1; // Adam + L2: the decay term is divided by sqrt(v), v ≈ (g + λw)² on average
      for (let t = 0; t < T; t++) { const v = g * g + (l * w) ** 2; w -= (eta * l * w) / (Math.sqrt(v) + eps); }
      return [w, Math.pow(1 - eta * l, T)];
    });
    ctx.clearRect(0, 0, W, H);
    const x0 = 70, gw = (W - x0 - 20) / G.length, Y = scaler(0, 1, H - 46, 62);
    ctx.font = FONT;
    [0, 0.25, 0.5, 0.75, 1].forEach((v) => { ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(x0, Y(v)); ctx.lineTo(W - 20, Y(v)); ctx.stroke(); ctx.fillStyle = COL.dim; ctx.fillText(v.toFixed(2), x0 - 36, Y(v) + 4); });
    res.forEach(([wa, ww], i) => {
      const cx = x0 + gw * i + gw / 2, bw = gw * 0.3;
      [[wa, COL.orange, -1], [ww, COL.green, 1]].forEach(([v, c, side]) => {
        const xx = cx + (side < 0 ? -bw - 3 : 3);
        ctx.fillStyle = c; ctx.fillRect(xx, Y(v), bw, Y(0) - Y(v));
        ctx.fillStyle = COL.text; ctx.fillText(v.toFixed(2), xx, Y(v) - 4);
      });
      ctx.fillStyle = COL.dim; ctx.fillText(`|g| = ${G[i] >= 1 ? G[i] : G[i].toExponential(0)}`, cx - 30, H - 26);
    });
    ctx.fillStyle = COL.dim; ctx.fillText(L(`weight left after ${T} steps of decay (started at 1.00)`, `衰減 ${T} 步後剩下的權重（初始為 1.00）`), x0, 18);
    ctx.fillText(L("← weights with tiny gradients            weights with big gradients →", "← 梯度很小的權重                              梯度很大的權重 →"), x0 + 40, H - 8);
    legend(ctx, [["Adam + L2", COL.orange], ["AdamW", COL.green]], W - 150, 16);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F5 · Activation std through a deep random MLP
------------------------------------------------------------------ */
(function initDemo() {
  const cv = $("initCanvas"); if (!cv) return;
  const W = 720, H = 336, ctx = setupCanvas(cv, W, H), D = 128, B = 32, MAXL = 40;
  let act = "relu"; const cache = {};
  const depth = bindRange("initDepth", (v) => v, draw);
  toggleGroup(["initRelu", "initTanh"], (id) => { act = id === "initRelu" ? "relu" : "tanh"; draw(); });
  const INITS = [
    { en: "too small (std 0.01)", zh: "太小（std 0.01）", c: COL.dim, std: () => 0.01 },
    { en: "Xavier: √(1/n)", zh: "Xavier：√(1/n)", c: COL.blue, std: () => Math.sqrt(2 / (D + D)) },
    { en: "He: √(2/n)", zh: "He：√(2/n)", c: COL.green, std: () => Math.sqrt(2 / D) },
    { en: "too large (2 × He)", zh: "太大（2 × He）", c: COL.red, std: () => 2 * Math.sqrt(2 / D) },
  ];
  function simulate(kind) {
    return INITS.map((init, k) => {
      const r = mulberry32(1234 + k), sd = init.std();
      let h = Array.from({ length: B }, () => Float64Array.from({ length: D }, () => gauss(r)));
      const stds = [];
      for (let l = 0; l < MAXL; l++) {
        const Wm = Array.from({ length: D }, () => Float64Array.from({ length: D }, () => gauss(r) * sd));
        const nh = h.map((row) => {
          const o = new Float64Array(D);
          for (let i = 0; i < D; i++) { const ri = row[i]; if (ri === 0) continue; const wi = Wm[i]; for (let j = 0; j < D; j++) o[j] += ri * wi[j]; }
          for (let j = 0; j < D; j++) o[j] = kind === "relu" ? Math.max(0, o[j]) : Math.tanh(o[j]);
          return o;
        });
        h = nh;
        let s = 0, s2 = 0, n = B * D; for (const row of h) for (const v of row) { s += v; s2 += v * v; }
        stds.push(Math.sqrt(Math.max(0, s2 / n - (s / n) ** 2)));
      }
      return stds;
    });
  }
  function draw() {
    if (!cache[act]) cache[act] = simulate(act);
    const n = +depth.value, data = cache[act];
    ctx.clearRect(0, 0, W, H);
    const X = scaler(1, n, 64, W - 170), lo = -8, hi = 6, Y = scaler(lo, hi, H - 46, 14);
    axes(ctx, X, Y, 1, n, lo, hi, linspace(1, n, Math.min(n, 8)).map(Math.round), [-8, -6, -4, -2, 0, 2, 4, 6], (v) => v, (v) => "1e" + v);
    data.forEach((stds, k) => {
      ctx.strokeStyle = INITS[k].c; ctx.lineWidth = 2.6; ctx.beginPath();
      for (let l = 0; l < n; l++) { const v = Math.max(lo, Math.min(hi, Math.log10(stds[l] + 1e-12))); l ? ctx.lineTo(X(l + 1), Y(v)) : ctx.moveTo(X(l + 1), Y(v)); }
      ctx.stroke();
    });
    ctx.font = FONT; ctx.fillStyle = COL.dim; ctx.fillText(L("std of activations (log scale)", "激活值標準差（對數尺度）"), 70, 12); ctx.fillText(L("layer", "層"), X(n) + 8, H - 30);
    legend(ctx, INITS.map((i) => [L(i.en, i.zh), i.c]), W - 160, 30);
    if (act === "tanh") { ctx.fillStyle = COL.yellow; ctx.fillText(L("tanh: Xavier is the right scale; large weights saturate near ±1", "tanh：Xavier 才是正確尺度；權重太大會在 ±1 附近飽和"), 64, H - 6); }
    else { ctx.fillStyle = COL.yellow; ctx.fillText(L("ReLU zeroes half the signal, so He doubles the variance to compensate", "ReLU 會把一半訊號歸零，所以 He 把變異數加倍來補償"), 64, H - 6); }
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F5 · Normalization axes (BatchNorm / LayerNorm / InstanceNorm / GroupNorm)
------------------------------------------------------------------ */
(function normDemo() {
  const cv = $("normCanvas"); if (!cv) return;
  const W = 720, H = 270, ctx = setupCanvas(cv, W, H), Nn = 4, Cc = 6, Dd = 3, s = 16;
  const groups = bindRange("normGroups", (v) => v, draw);
  function cube(x, y, fill) {
    const dx = s * 0.55, dy = s * 0.45;
    const face = (pts, color) => { ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.strokeStyle = "#0d1117"; ctx.lineWidth = 1; ctx.stroke(); };
    face([[x, y], [x + s, y], [x + s, y + s], [x, y + s]], fill[0]);
    face([[x, y], [x + dx, y - dy], [x + s + dx, y - dy], [x + s, y]], fill[1]);
    face([[x + s, y], [x + s + dx, y - dy], [x + s + dx, y + s - dy], [x + s, y + s]], fill[2]);
  }
  function panel(ox, title, hit) {
    const on = ["#6ea8fe", "#9cc4ff", "#4f86d6"], off = ["#2b3340", "#36404f", "#232a35"];
    for (let d = Dd - 1; d >= 0; d--) for (let n = 0; n < Nn; n++) for (let c = 0; c < Cc; c++) {
      const x = ox + c * s + d * s * 0.55, y = 70 + n * s - d * s * 0.45;
      cube(x, y, hit(n, c) ? on : off);
    }
    ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(title, ox, 28);
    ctx.font = FONT; ctx.fillStyle = COL.dim;
    ctx.fillText("C →", ox + Cc * s / 2 - 8, 70 + Nn * s + 18);
    ctx.save(); ctx.translate(ox - 10, 70 + (Nn * s) / 2 + 10); ctx.rotate(-Math.PI / 2); ctx.fillText("N →", 0, 0); ctx.restore();
    ctx.fillText("H·W ↗", ox + Cc * s + 4, 52);
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const G = +groups.value, gs = Math.max(1, Math.round(Cc / Math.max(1, Math.min(Cc, G))));
    const P = [
      ["BatchNorm", (n, c) => c === 1, L("one channel, all samples", "一個通道、所有樣本")],
      ["LayerNorm", (n, c) => n === 1, L("one sample, all channels", "一個樣本、所有通道")],
      ["InstanceNorm", (n, c) => n === 1 && c === 1, L("one sample, one channel", "一個樣本、一個通道")],
      [`GroupNorm (G=${Math.ceil(Cc / gs)})`, (n, c) => n === 1 && Math.floor(c / gs) === 0, L(`one sample, ${gs} of ${Cc} channels`, `一個樣本、${gs}/${Cc} 個通道`)],
    ];
    P.forEach(([t, hit, sub], i) => {
      const ox = 22 + i * 176; panel(ox, t, hit);
      ctx.fillStyle = COL.text; ctx.font = FONT; ctx.fillText(sub, ox, 70 + Nn * s + 40);
    });
    ctx.fillStyle = COL.dim; ctx.fillText(L("LLMs use RMSNorm: LayerNorm's grouping without subtracting the mean.", "LLM 使用 RMSNorm：與 LayerNorm 相同的分組方式，但不減去平均值。"), 22, H - 10);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F6 · Polynomial fits: underfit / good / overfit, and variance
------------------------------------------------------------------ */
(function polyDemo() {
  const cv = $("polyCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H), MAXD = 15;
  let seed = 7;
  const deg = bindRange("polyDeg", (v) => v, draw);
  $("polyVar").addEventListener("input", draw);
  $("polyNew").addEventListener("click", () => { seed++; data = make(seed); errs = errorCurve(); draw(); });
  const truth = (x) => Math.sin(2 * Math.PI * x);
  function make(sd) {
    const r = mulberry32(sd);
    const pts = (n) => Array.from({ length: n }, () => { const x = r(); return [x, truth(x) + 0.28 * gauss(r)]; });
    return { train: pts(20), val: pts(20) };
  }
  const legendre = (x, d) => { const P = [1, x]; for (let k = 1; k < d; k++) P.push(((2 * k + 1) * x * P[k] - k * P[k - 1]) / (k + 1)); return P.slice(0, d + 1); };
  const feats = (x, d) => legendre(2 * x - 1, d);
  function fit(pts, d) { const c = lstsq(pts.map(([x]) => feats(x, d)), pts.map(([, y]) => y), 1e-7); return (x) => feats(x, d).reduce((t, v, i) => t + v * c[i], 0); }
  const mse = (f, pts) => pts.reduce((t, [x, y]) => t + (f(x) - y) ** 2, 0) / pts.length;
  let data = make(seed), errs = errorCurve();
  function errorCurve() { return Array.from({ length: MAXD + 1 }, (_, d) => { const f = fit(data.train, d); return [mse(f, data.train), mse(f, data.val)]; }); }
  function draw() {
    const d = +deg.value, f = fit(data.train, d);
    ctx.clearRect(0, 0, W, H);
    const X = scaler(0, 1, 40, 440), Y = scaler(-2, 2, H - 26, 14);
    axes(ctx, X, Y, 0, 1, -2, 2, [0, 0.25, 0.5, 0.75, 1], [-2, -1, 0, 1, 2], (v) => v.toFixed(2));
    const xs = linspace(0, 1, 300);
    if ($("polyVar").checked) for (let k = 1; k <= 8; k++) { const alt = make(seed * 100 + k); curve(ctx, X, Y, xs, (x) => { const y = fit(alt.train, d)(x); return Math.abs(y) < 2 ? y : NaN; }, "rgba(196,156,255,.45)", 1.4); }
    curve(ctx, X, Y, xs, truth, COL.dim, 1.6, [6, 5]);
    curve(ctx, X, Y, xs, (x) => { const y = f(x); return Math.abs(y) < 2 ? y : NaN; }, COL.green, 2.8);
    data.train.forEach(([x, y]) => { ctx.fillStyle = COL.blue; ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, 7); ctx.fill(); });
    data.val.forEach(([x, y]) => { ctx.strokeStyle = COL.orange; ctx.lineWidth = 1.6; ctx.beginPath(); ctx.arc(X(x), Y(y), 4, 0, 7); ctx.stroke(); });
    const [tr, va] = errs[d], best = errs.reduce((bi, e, i) => (e[1] < errs[bi][1] ? i : bi), 0);
    const near = va <= 1.35 * errs[best][1];
    const verdict = near ? [L("good fit: validation error near its minimum", "擬合良好：驗證誤差接近最低點"), COL.green]
      : d < best ? [L("underfitting: both errors high", "欠擬合：兩個誤差都高"), COL.yellow]
      : [L("overfitting: train ≪ validation", "過擬合：訓練誤差 ≪ 驗證誤差"), COL.red];
    ctx.fillStyle = "rgba(11,15,20,.85)"; ctx.fillRect(44, 16, 330, 38);
    ctx.font = FONT; ctx.fillStyle = verdict[1]; ctx.fillText(L(`degree ${d}: `, `${d} 次：`) + verdict[0], 50, 30);
    ctx.fillStyle = COL.dim; ctx.fillText(L(`train MSE ${tr.toFixed(3)} · val MSE ${va.toFixed(3)}`, `訓練 MSE ${tr.toFixed(3)} · 驗證 MSE ${va.toFixed(3)}`), 50, 47);
    // right: error vs degree (log)
    const X2 = scaler(0, MAXD, 490, W - 14), Y2 = scaler(-3, 1, H - 26, 30);
    axes(ctx, X2, Y2, 0, MAXD, -3, 1, [0, 5, 10, 15], [-3, -2, -1, 0, 1], (v) => v, (v) => "1e" + v);
    [[0, COL.blue], [1, COL.orange]].forEach(([k, c]) => {
      ctx.strokeStyle = c; ctx.lineWidth = 2.2; ctx.beginPath();
      errs.forEach((e, i) => { const v = Math.max(-3, Math.min(1, Math.log10(e[k]))); i ? ctx.lineTo(X2(i), Y2(v)) : ctx.moveTo(X2(i), Y2(v)); }); ctx.stroke();
    });
    ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.setLineDash([3, 3]); ctx.beginPath(); ctx.moveTo(X2(d), Y2(-3)); ctx.lineTo(X2(d), Y2(1)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.green; ctx.beginPath(); ctx.arc(X2(best), Y2(Math.log10(errs[best][1])), 5, 0, 7); ctx.fill();
    ctx.fillStyle = COL.dim; ctx.fillText(L("error vs degree", "誤差與次數"), 490, 16); ctx.fillText(L("degree", "次數"), W - 50, H - 4);
    legend(ctx, [[L("train", "訓練"), COL.blue], [L("validation", "驗證"), COL.orange]], W - 110, 44);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F7 · L1 vs L2 constraint geometry
------------------------------------------------------------------ */
(function geoDemo() {
  const cv = $("geoCanvas"); if (!cv) return;
  const W = 720, H = 340, ctx = setupCanvas(cv, W, H);
  const ws = [1.4, 0.6], th = 0.6, c = Math.cos(th), s = Math.sin(th), a = 1, b = 5;
  const Q = (x, y) => { const dx = x - ws[0], dy = y - ws[1], u = c * dx + s * dy, v = -s * dx + c * dy; return a * u * u + b * v * v; };
  const t = bindRange("geoT", (v) => v.toFixed(2), draw);
  function solve(kind, r) {
    const inside = kind === "l2" ? Math.hypot(...ws) <= r : Math.abs(ws[0]) + Math.abs(ws[1]) <= r;
    if (inside) return ws.slice();
    let best = null, bq = Infinity;
    for (let i = 0; i < 4000; i++) {
      let p;
      if (kind === "l2") { const ang = (2 * Math.PI * i) / 4000; p = [r * Math.cos(ang), r * Math.sin(ang)]; }
      else { const u = (4 * i) / 4000, k = Math.floor(u), f = u - k, C = [[r, 0], [0, r], [-r, 0], [0, -r]], A = C[k], B2 = C[(k + 1) % 4]; p = [A[0] + (B2[0] - A[0]) * f, A[1] + (B2[1] - A[1]) * f]; }
      const q = Q(...p); if (q < bq) { bq = q; best = p; }
    }
    return best;
  }
  function panel(ox, kind, title) {
    const S = 128, X = (x) => ox + 120 + x * S * 0.62, Y = (y) => 190 - y * S * 0.62, r = +t.value;
    ctx.save(); ctx.beginPath(); ctx.rect(ox + 4, 34, 352, H - 64); ctx.clip();
    ctx.strokeStyle = COL.grid; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(X(-2.5), Y(0)); ctx.lineTo(X(4), Y(0)); ctx.moveTo(X(0), Y(-2.1)); ctx.lineTo(X(0), Y(2.5)); ctx.stroke();
    ctx.fillStyle = COL.dim; ctx.font = FONT; ctx.fillText("w₁", X(3.5), Y(0) - 6); ctx.fillText("w₂", X(0) + 6, Y(2.2));
    // constraint region
    ctx.beginPath();
    if (kind === "l2") ctx.arc(X(0), Y(0), r * S * 0.62, 0, 7);
    else { ctx.moveTo(X(r), Y(0)); ctx.lineTo(X(0), Y(r)); ctx.lineTo(X(-r), Y(0)); ctx.lineTo(X(0), Y(-r)); ctx.closePath(); }
    ctx.fillStyle = "rgba(126,231,199,.18)"; ctx.fill(); ctx.strokeStyle = COL.green; ctx.lineWidth = 2; ctx.stroke();
    const sol = solve(kind, r), qs = Q(...sol);
    // loss contours (ellipses) around w*
    const levels = [0.03, 0.1, 0.25, 0.5, 0.8];
    levels.forEach((lv) => drawLevel(X, Y, lv, "rgba(110,168,254,.45)", 1.2));
    if (qs > 1e-9) drawLevel(X, Y, qs, COL.blue, 2.2);
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X(ws[0]), Y(ws[1]), 4, 0, 7); ctx.fill(); ctx.fillText("w*", X(ws[0]) + 7, Y(ws[1]) - 6);
    ctx.fillStyle = COL.orange; ctx.beginPath(); ctx.arc(X(sol[0]), Y(sol[1]), 6, 0, 7); ctx.fill();
    ctx.restore();
    ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(title, ox + 20, 26);
    ctx.font = FONT; const sparse = Math.abs(sol[1]) < 1e-3 || Math.abs(sol[0]) < 1e-3;
    ctx.fillStyle = sparse ? COL.orange : COL.text;
    ctx.fillText(`w = (${sol[0].toFixed(2)}, ${sol[1].toFixed(2)})` + (sparse ? L("  ← w₂ = 0: sparse!", "  ← w₂ = 0：稀疏！") : ""), ox + 20, H - 14);
  }
  function drawLevel(X, Y, lv, color, width) {
    // ellipse a u² + b v² = lv in the rotated frame around w*
    ctx.strokeStyle = color; ctx.lineWidth = width; ctx.beginPath();
    for (let i = 0; i <= 100; i++) {
      const ang = (2 * Math.PI * i) / 100, u = Math.sqrt(lv / a) * Math.cos(ang), v = Math.sqrt(lv / b) * Math.sin(ang);
      const x = ws[0] + c * u - s * v, y = ws[1] + s * u + c * v;
      i ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y));
    }
    ctx.stroke();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    panel(0, "l2", L("L2 (ridge): ‖w‖₂ ≤ t", "L2（ridge）：‖w‖₂ ≤ t"));
    panel(360, "l1", L("L1 (lasso): ‖w‖₁ ≤ t", "L1（lasso）：‖w‖₁ ≤ t"));
    ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(360, 10); ctx.lineTo(360, H - 10); ctx.stroke();
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F7 · Dropout masks
------------------------------------------------------------------ */
(function dropDemo() {
  const cv = $("dropCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H), layers = [4, 6, 6, 2];
  let seed = 3, train = true, mask = [];
  const p = bindRange("dropP", (v) => v.toFixed(2), () => { resample(); draw(); });
  $("dropResample").addEventListener("click", () => { seed++; resample(); draw(); });
  toggleGroup(["dropTrain", "dropEval"], (id) => { train = id === "dropTrain"; draw(); });
  function resample() { const r = mulberry32(seed * 7919); mask = layers.map((n, li) => Array.from({ length: n }, () => (li === 0 || li === layers.length - 1 ? true : r() >= +p.value))); }
  resample();
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const xs = layers.map((_, i) => 110 + i * 170), pos = layers.map((n, li) => Array.from({ length: n }, (_, j) => [xs[li], 40 + ((H - 90) * (j + 0.5)) / n]));
    const alive = (li, j) => !train || mask[li][j];
    for (let li = 0; li < layers.length - 1; li++) for (let i = 0; i < layers[li]; i++) for (let j = 0; j < layers[li + 1]; j++) {
      const on = alive(li, i) && alive(li + 1, j);
      ctx.strokeStyle = on ? "rgba(110,168,254,.55)" : "rgba(43,51,64,.5)"; ctx.lineWidth = on ? 1.3 : 0.7;
      ctx.beginPath(); ctx.moveTo(...pos[li][i]); ctx.lineTo(...pos[li + 1][j]); ctx.stroke();
    }
    let kept = 0, total = 0;
    pos.forEach((col, li) => col.forEach(([x, y], j) => {
      const hidden = li > 0 && li < layers.length - 1, on = alive(li, j);
      if (hidden) { total++; if (on) kept++; }
      ctx.beginPath(); ctx.arc(x, y, 13, 0, 7); ctx.fillStyle = on ? (hidden ? COL.green : COL.blue) : "#1b222c"; ctx.fill();
      ctx.strokeStyle = on ? "#0d1117" : "#4a5566"; ctx.lineWidth = 1.5; ctx.stroke();
      if (!on) { ctx.strokeStyle = COL.red; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(x - 6, y - 6); ctx.lineTo(x + 6, y + 6); ctx.moveTo(x + 6, y - 6); ctx.lineTo(x - 6, y + 6); ctx.stroke(); }
      else if (hidden && train && +p.value > 0) { ctx.fillStyle = COL.text; ctx.font = FONT; ctx.fillText(`×${(1 / (1 - +p.value)).toFixed(2)}`, x + 16, y + 4); }
    }));
    ctx.font = FONT; ctx.fillStyle = COL.dim;
    [L("input", "輸入"), L("hidden 1", "隱藏層 1"), L("hidden 2", "隱藏層 2"), L("output", "輸出")].forEach((t, i) => ctx.fillText(t, xs[i] - 22, H - 22));
    ctx.fillStyle = COL.text;
    ctx.fillText(train ? L(`train mode: ${kept} of ${total} hidden units kept, survivors scaled by 1/(1−p)`, `訓練模式：保留 ${total} 個隱藏單元中的 ${kept} 個，存活者乘上 1/(1−p)`) : L("eval mode: every unit is used, no scaling (dropout is off)", "推論模式：使用所有單元、不做縮放（dropout 關閉）"), 20, 20);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F8 · Threshold, confusion matrix, ROC and PR curves
------------------------------------------------------------------ */
(function thrDemo() {
  const cv = $("thrCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H), NTOT = 1000;
  const thr = bindRange("thrT", (v) => v.toFixed(2), draw);
  const sep = bindRange("thrSep", (v) => v.toFixed(1), draw);
  const pos = bindRange("thrPos", (v) => v + "%", draw);
  const logit = (p) => Math.log(p / (1 - p));
  function stats(t, d, P, N) { // scores are sigmoid(z), z ~ N(±d/2, 1)
    const tp = P * (1 - Phi(logit(t) - d / 2)), fp = N * (1 - Phi(logit(t) + d / 2));
    return { tp, fp, fn: P - tp, tn: N - fp };
  }
  function draw() {
    const t = +thr.value, d = +sep.value, P = Math.round((NTOT * +pos.value) / 100), N = NTOT - P;
    const S = stats(t, d, P, N), prec = S.tp / Math.max(1e-9, S.tp + S.fp), rec = S.tp / P, f1 = (2 * S.tp) / (2 * S.tp + S.fp + S.fn), acc = (S.tp + S.tn) / NTOT, fpr = S.fp / N;
    ctx.clearRect(0, 0, W, H);
    // score densities (scaled by class counts)
    const X = scaler(0, 1, 40, 380), dens = (s, mu, n) => (n * phi(logit(s) - mu)) / (s * (1 - s));
    const xs = linspace(0.005, 0.995, 300), ymax = Math.max(...xs.map((s) => Math.max(dens(s, -d / 2, N), dens(s, d / 2, P)))) * 1.08;
    const Y = scaler(0, ymax, H - 30, 30);
    const fillUnder = (mu, n, from, to, color) => { ctx.beginPath(); ctx.moveTo(X(from), Y(0)); xs.filter((s) => s >= from && s <= to).forEach((s) => ctx.lineTo(X(s), Y(dens(s, mu, n)))); ctx.lineTo(X(to), Y(0)); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); };
    fillUnder(-d / 2, N, 0.005, t, "rgba(154,167,180,.25)"); fillUnder(-d / 2, N, t, 0.995, "rgba(244,112,103,.45)");
    fillUnder(d / 2, P, 0.005, t, "rgba(240,198,116,.45)"); fillUnder(d / 2, P, t, 0.995, "rgba(126,231,199,.5)");
    curve(ctx, X, Y, xs, (s) => dens(s, -d / 2, N), COL.dim, 2); curve(ctx, X, Y, xs, (s) => dens(s, d / 2, P), COL.green, 2);
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(t), Y(0)); ctx.lineTo(X(t), 24); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = COL.grid; ctx.beginPath(); ctx.moveTo(X(0), Y(0)); ctx.lineTo(X(1), Y(0)); ctx.stroke();
    ctx.font = FONT; ctx.fillStyle = COL.dim; ctx.fillText(L("model score", "模型分數"), X(1) - 60, H - 8); ctx.fillText("0", X(0) - 3, H - 14); ctx.fillText("1", X(1) - 3, H - 14);
    ctx.fillStyle = COL.text; ctx.fillText(`t = ${t.toFixed(2)}`, X(t) + 5, 20);
    legend(ctx, [[L(`negatives (${N})`, `負樣本（${N}）`), COL.dim], [L(`positives (${P})`, `正樣本（${P}）`), COL.green]], 48, 16);
    // ROC and PR curves
    const ts = linspace(0.001, 0.999, 240).reverse(), roc = [], pr = [];
    ts.forEach((tt) => { const s = stats(tt, d, P, N); roc.push([s.fp / N, s.tp / P]); pr.push([s.tp / P, s.tp / Math.max(1e-9, s.tp + s.fp)]); });
    const auc = Phi(d / Math.SQRT2);
    let ap = 0; for (let i = 1; i < pr.length; i++) ap += (pr[i][0] - pr[i - 1][0]) * pr[i][1];
    const small = (ox, pts, cur, title, base) => {
      const sz = 130, x0 = ox, y0 = 40, Xs = (v) => x0 + v * sz, Ys = (v) => y0 + sz - v * sz;
      ctx.fillStyle = "#0b0f14"; ctx.fillRect(x0, y0, sz, sz); ctx.strokeStyle = COL.grid; ctx.strokeRect(x0, y0, sz, sz);
      if (base !== undefined) { ctx.strokeStyle = "rgba(154,167,180,.5)"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(Xs(0), Ys(base)); ctx.lineTo(Xs(1), Ys(base)); ctx.stroke(); ctx.setLineDash([]); }
      else { ctx.strokeStyle = "rgba(154,167,180,.5)"; ctx.setLineDash([4, 4]); ctx.beginPath(); ctx.moveTo(Xs(0), Ys(0)); ctx.lineTo(Xs(1), Ys(1)); ctx.stroke(); ctx.setLineDash([]); }
      ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.2; ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(Xs(a), Ys(b)) : ctx.moveTo(Xs(a), Ys(b)))); ctx.stroke();
      ctx.fillStyle = COL.orange; ctx.beginPath(); ctx.arc(Xs(cur[0]), Ys(cur[1]), 5, 0, 7); ctx.fill();
      ctx.fillStyle = COL.text; ctx.font = FONT; ctx.fillText(title, x0, y0 - 8);
    };
    small(408, roc, [fpr, rec], `ROC · AUC = ${auc.toFixed(3)}`);
    small(570, pr, [rec, prec], `PR · AP = ${ap.toFixed(3)}`, P / NTOT);
    ctx.fillStyle = COL.dim; ctx.font = FONT;
    ctx.fillText(L("x: FPR   y: TPR (recall)", "x：FPR   y：TPR（召回率）"), 408, 192); ctx.fillText(L("x: recall   y: precision", "x：召回率   y：精確率"), 570, 192);
    ctx.fillText(L("dashed: chance / base rate", "虛線：隨機猜 / 正樣本比例"), 408, 212);
    // confusion matrix and metrics (DOM)
    const r0 = (v) => Math.round(v);
    $("thrCM").innerHTML = `<table class="cm"><tr><th></th><th>${L("Pred +", "預測 +")}</th><th>${L("Pred −", "預測 −")}</th></tr>
      <tr><th>${L("Actual +", "實際 +")}</th><td class="tp">TP ${r0(S.tp)}</td><td class="fn">FN ${r0(S.fn)}</td></tr>
      <tr><th>${L("Actual −", "實際 −")}</th><td class="fp">FP ${r0(S.fp)}</td><td class="tn">TN ${r0(S.tn)}</td></tr></table>`;
    const m = (k, v, hint) => `<div><span>${k}</span><b>${v.toFixed(3)}</b><i>${hint}</i></div>`;
    $("thrMetrics").innerHTML = m(L("Accuracy", "準確率"), acc, "(TP+TN)/all") + m(L("Precision", "精確率"), prec, "TP/(TP+FP)") + m(L("Recall", "召回率"), rec, "TP/(TP+FN)") + m("F1", f1, "2TP/(2TP+FP+FN)") + m("FPR", fpr, "FP/(FP+TN)");
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F9 · LR range test (simulated sweep, log-x)
------------------------------------------------------------------ */
(function lrfDemo() {
  const cv = $("lrfCanvas"); if (!cv) return;
  const W = 720, H = 320, ctx = setupCanvas(cv, W, H), N = 300;
  let seed = 7;
  const beta = bindRange("lrfBeta", (v) => v.toFixed(2), draw);
  const noise = bindRange("lrfNoise", (v) => v.toFixed(2), draw);
  $("lrfNew").addEventListener("click", () => { seed++; draw(); });
  // expected loss as a function of u = log10(lr)
  const base = (u) => 0.55 + 1.75 * (1 - sigm(2.2 * (u + 4.3))) + Math.exp(2.6 * (u + 1.2));
  const fmtLr = (u) => { const e = Math.floor(u), m = Math.pow(10, u - e); return `${m.toFixed(1)}e${e}`; };
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const r = mulberry32(seed), b = +beta.value, nz = +noise.value;
    const X = scaler(-7, 1, 64, W - 24), Y = scaler(0, 3, H - 34, 18);
    axes(ctx, X, Y, -7, 1, 0, 3, [-7, -6, -5, -4, -3, -2, -1, 0, 1], [0, 1, 2, 3], (v) => `1e${v}`);
    const raw = [], sm = []; let avg = 0, best = Infinity, stopAt = N;
    for (let i = 0; i < N; i++) {
      const u = -7 + (8 * i) / (N - 1);
      const l = base(u) * (1 + nz * gauss(r));
      raw.push([u, l]);
      avg = b * avg + (1 - b) * l; const s = avg / (1 - Math.pow(b, i + 1));
      sm.push([u, s]); best = Math.min(best, s);
      if (s > 4 * best && i > 20) { stopAt = i + 1; break; }
    }
    const clipY = (v) => Y(Math.min(v, 3));
    ctx.strokeStyle = "rgba(154,167,180,.55)"; ctx.lineWidth = 1; ctx.beginPath();
    raw.forEach(([u, l], i) => (i ? ctx.lineTo(X(u), clipY(l)) : ctx.moveTo(X(u), clipY(l)))); ctx.stroke();
    ctx.strokeStyle = COL.blue; ctx.lineWidth = 2.5; ctx.beginPath();
    sm.forEach(([u, s], i) => (i ? ctx.lineTo(X(u), clipY(s)) : ctx.moveTo(X(u), clipY(s)))); ctx.stroke();
    // minimum of the smoothed curve, and the suggestion one decade below it
    let im = 0; sm.forEach(([, s], i) => { if (s < sm[im][1]) im = i; });
    const uMin = sm[im][0], uSug = uMin - 1;
    const sAt = (u) => { let k = 0; sm.forEach(([uu], i) => { if (Math.abs(uu - u) < Math.abs(sm[k][0] - u)) k = i; }); return sm[k][1]; };
    ctx.setLineDash([5, 4]); ctx.strokeStyle = COL.green; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.moveTo(X(uSug), Y(0)); ctx.lineTo(X(uSug), Y(3)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.red; ctx.beginPath(); ctx.arc(X(uMin), Y(sm[im][1]), 5, 0, 7); ctx.fill();
    ctx.fillStyle = COL.green; ctx.beginPath(); ctx.arc(X(uSug), Y(sAt(uSug)), 5, 0, 7); ctx.fill();
    ctx.font = FONT;
    ctx.fillStyle = COL.dim; ctx.fillText(L("learning rate (log scale)", "學習率（對數尺度）"), X(1) - 150, H - 4);
    ctx.fillText(L("too small: loss barely moves", "太小：loss 幾乎不動"), X(-6.9), Y(2.75));
    ctx.fillStyle = COL.red; ctx.fillText(L(`min ≈ ${fmtLr(uMin)}`, `最低點 ≈ ${fmtLr(uMin)}`), X(uMin) + 8, Y(sm[im][1]) + 18);
    ctx.fillStyle = COL.green; ctx.fillText(L(`suggested lr ≈ ${fmtLr(uSug)}`, `建議 lr ≈ ${fmtLr(uSug)}`), X(uSug) - 150, Y(2.75));
    if (stopAt < N) { ctx.fillStyle = COL.orange; ctx.fillText(L("exploded → stop", "發散 → 停止"), Math.min(X(sm[sm.length - 1][0]) + 6, W - 100), Y(2.4)); }
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F9 · Diagnose train / val curves
------------------------------------------------------------------ */
(function curveDemo() {
  const cv = $("curveCanvas"); if (!cv) return;
  const W = 720, H = 330, ctx = setupCanvas(cv, W, H), E = 60;
  const ids = ["cvGood", "cvHigh", "cvLow", "cvUnder", "cvOver", "cvNoisy"];
  let mode = "cvGood";
  toggleGroup(ids, (id) => { mode = id; draw(); });
  const ex = Math.exp;
  const S = {
    cvGood: { tr: (e) => 0.22 + 2 * ex(-e / 9), va: (e) => 0.34 + 1.95 * ex(-e / 9), n: 0.015,
      d: ["Healthy: both fall and level off, small gap", "健康：兩者都下降並趨於平穩，差距小"],
      f: ["Keep it; try a slightly higher lr or longer schedule for a bit more", "保持；可試稍高的 lr 或更長的排程再擠一點"] },
    cvHigh: { tr: (e) => 1.25 + 0.25 * Math.sin(e * 1.7) + (e > 34 ? 0.12 * (e - 34) : 0), va: (e) => 1.4 + 0.3 * Math.sin(e * 1.3 + 1) + (e > 34 ? 0.14 * (e - 34) : 0), n: 0.12, spikes: true,
      d: ["LR too high: stuck high, spiky, then diverges", "LR 太大：卡在高處、劇烈跳動，最後發散"],
      f: ["Lower lr 3–10×, add warmup, clip gradients", "lr 降 3–10 倍、加 warmup、梯度裁剪"] },
    cvLow: { tr: (e) => 2.3 - 0.016 * e, va: (e) => 2.36 - 0.015 * e, n: 0.012,
      d: ["LR too low: slow, almost straight decline", "LR 太小：下降緩慢，幾乎是直線"],
      f: ["Raise lr 3–10× (run an LR range test)", "lr 提高 3–10 倍（做一次 LR range test）"] },
    cvUnder: { tr: (e) => 1.15 + 1.1 * ex(-e / 5), va: (e) => 1.22 + 1.1 * ex(-e / 5), n: 0.015,
      d: ["Underfitting: both plateau high, tiny gap", "欠擬合：兩者都停在高處，差距很小"],
      f: ["Bigger model, train longer, less regularization", "加大模型、訓練更久、減少正則化"] },
    cvOver: { tr: (e) => 0.04 + 2.2 * ex(-e / 8), va: (e) => 0.58 + 1.75 * ex(-e / 7) + 0.018 * Math.max(0, e - 14), n: 0.015, best: true,
      d: ["Overfitting: train keeps falling, val turns up", "過擬合：訓練持續下降，驗證反轉上升"],
      f: ["Early-stop at the val minimum; more data/augmentation, weight decay, dropout", "在驗證最低點 early stop；更多資料／增強、權重衰減、dropout"] },
    cvNoisy: { tr: (e) => 0.3 + 1.95 * ex(-e / 9), va: (e) => 0.42 + 1.9 * ex(-e / 9), n: 0.2,
      d: ["Very noisy: batch too small (or lr a bit high)", "雜訊很大：batch 太小（或 lr 略大）"],
      f: ["Larger batch or gradient accumulation; lower lr slightly", "加大 batch 或梯度累積；稍微降低 lr"] },
  };
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const sc = S[mode], r = mulberry32(11 + ids.indexOf(mode));
    const X = scaler(0, E, 60, W - 24), Y = scaler(0, 2.6, H - 74, 16);
    axes(ctx, X, Y, 0, E, 0, 2.6, [0, 10, 20, 30, 40, 50, 60], [0, 0.5, 1, 1.5, 2, 2.5], (v) => v, (v) => v.toFixed(1));
    const series = (f) => Array.from({ length: E + 1 }, (_, e) => {
      let v = f(e) * (1 + sc.n * gauss(r));
      if (sc.spikes && r() < 0.12) v += 0.6 * r();
      return v;
    });
    const tr = series(sc.tr), va = series(sc.va);
    const line = (arr, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
      arr.forEach((v, e) => { const y = Y(Math.min(v, 2.6)); e ? ctx.lineTo(X(e), y) : ctx.moveTo(X(e), y); }); ctx.stroke();
    };
    line(tr, COL.blue); line(va, COL.orange);
    ctx.font = FONT; ctx.fillStyle = COL.dim; ctx.fillText(L("epoch", "epoch"), X(E) - 40, Y(0) - 8);
    legend(ctx, [[L("train loss", "訓練 loss"), COL.blue], [L("validation loss", "驗證 loss"), COL.orange]], W - 170, 30);
    if (sc.best) {
      let b = 0; va.forEach((v, e) => { if (v < va[b]) b = e; });
      ctx.setLineDash([4, 4]); ctx.strokeStyle = COL.green; ctx.beginPath(); ctx.moveTo(X(b), Y(0)); ctx.lineTo(X(b), Y(2.6)); ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = COL.green; ctx.fillText(L(`best checkpoint (epoch ${b})`, `最佳 checkpoint（第 ${b} epoch）`), X(b) + 6, Y(2.35));
    }
    if (mode === "cvHigh") { ctx.fillStyle = COL.red; ctx.fillText(L("→ NaN", "→ NaN"), X(52), Y(2.45)); }
    ctx.fillStyle = "rgba(27,34,44,.95)"; ctx.fillRect(60, H - 50, W - 84, 46);
    ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(L(...sc.d), 72, H - 30);
    ctx.font = FONT; ctx.fillStyle = COL.green; ctx.fillText(L("Try: ", "嘗試：") + L(...sc.f), 72, H - 12);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F9 · Grid vs random search (one important, one unimportant hp)
------------------------------------------------------------------ */
(function searchDemo() {
  const cv = $("searchCanvas"); if (!cv) return;
  const W = 720, H = 380, ctx = setupCanvas(cv, W, H);
  let mode = "srGrid", seed = 3;
  const kEl = bindRange("srK", (v) => `${v * v}`, draw);
  toggleGroup(["srGrid", "srRand"], (id) => { mode = id; draw(); });
  $("srNew").addEventListener("click", () => { seed++; draw(); });
  // validation accuracy: sharp peak in x (log lr), almost flat in y (dropout)
  const acc = (x, y) => 62 + 30 * Math.exp(-0.5 * ((x - 0.68) / 0.075) ** 2) + 3 * (1 - (y - 0.35) ** 2);
  const P = { x0: 60, y0: 92, s: 270 }, PX = (x) => P.x0 + x * P.s, PY = (y) => P.y0 + (1 - y) * P.s;
  const shade = (a) => { const t = Math.max(0, Math.min(1, (a - 60) / 36)); return `rgb(${Math.round(20 + 90 * t)},${Math.round(30 + 190 * t)},${Math.round(45 + 140 * t)})`; };
  let bg = null;
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const k = +kEl.value, n = k * k, r = mulberry32(seed);
    if (!bg) { bg = []; for (let i = 0; i < 54; i++) for (let j = 0; j < 54; j++) bg.push([i, j, acc((i + 0.5) / 54, (j + 0.5) / 54)]); }
    const c = P.s / 54; bg.forEach(([i, j, a]) => { ctx.fillStyle = shade(a); ctx.fillRect(P.x0 + i * c, P.y0 + P.s - (j + 1) * c, c + 0.6, c + 0.6); });
    const pts = mode === "srGrid"
      ? Array.from({ length: n }, (_, q) => [(Math.floor(q / k) + 0.5) / k, ((q % k) + 0.5) / k])
      : Array.from({ length: n }, () => [r(), r()]);
    // top strip: accuracy as a function of lr alone, with each run's lr marked
    const SY = scaler(62, 96, 80, 14);
    ctx.strokeStyle = COL.grid; ctx.strokeRect(P.x0, 10, P.s, 72);
    curve(ctx, PX, SY, linspace(0, 1, 200), (x) => acc(x, 0.35), COL.green, 2);
    let best = pts[0]; pts.forEach((p) => { if (acc(...p) > acc(...best)) best = p; });
    pts.forEach((p) => {
      ctx.strokeStyle = COL.orange; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(PX(p[0]), 82); ctx.lineTo(PX(p[0]), 70); ctx.stroke();
      ctx.fillStyle = p === best ? COL.yellow : "#fff"; ctx.strokeStyle = "#0b0f14"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.arc(PX(p[0]), PY(p[1]), p === best ? 6 : 4.5, 0, 7); ctx.fill(); ctx.stroke();
    });
    ctx.font = FONT; ctx.fillStyle = COL.dim;
    ctx.fillText(L("learning rate (log scale) → matters a lot", "學習率（對數尺度）→ 非常重要"), P.x0, P.y0 + P.s + 18);
    ctx.save(); ctx.translate(P.x0 - 12, P.y0 + P.s); ctx.rotate(-Math.PI / 2); ctx.fillText(L("dropout → barely matters", "dropout → 影響很小"), 0, 0); ctx.restore();
    ctx.fillText(L("accuracy vs lr", "準確率 vs lr"), P.x0 + 6, 24);
    // summary on the right
    const distinct = new Set(pts.map((p) => p[0].toFixed(4))).size, top = Math.max(...bg.map((b) => b[2]));
    const xR = 380; ctx.font = "bold 14px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = "#fff";
    ctx.fillText(mode === "srGrid" ? L(`Grid search: ${k} × ${k} = ${n} runs`, `網格搜尋：${k} × ${k} = ${n} 次實驗`) : L(`Random search: ${n} runs`, `隨機搜尋：${n} 次實驗`), xR, 120);
    ctx.font = FONT; ctx.fillStyle = COL.text;
    ctx.fillText(L(`distinct learning rates tried: ${distinct}`, `試過的不同學習率：${distinct} 個`), xR, 152);
    ctx.fillText(L(`best accuracy found: ${acc(...best).toFixed(1)} %`, `找到的最佳準確率：${acc(...best).toFixed(1)} %`), xR, 176);
    ctx.fillText(L(`best possible: ${top.toFixed(1)} %`, `理論最佳：${top.toFixed(1)} %`), xR, 200);
    const BX = scaler(60, 96, xR, xR + 300);
    ctx.fillStyle = COL.card; ctx.fillRect(xR, 216, 300, 16);
    ctx.fillStyle = COL.yellow; ctx.fillRect(xR, 216, BX(acc(...best)) - xR, 16);
    ctx.strokeStyle = COL.green; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(BX(top), 210); ctx.lineTo(BX(top), 238); ctx.stroke();
    ctx.fillStyle = COL.dim;
    const tip = mode === "srGrid"
      ? [L("A grid spends its budget re-testing the same", "網格把預算花在重複測試同樣幾個"), L(`${k} lr values while varying dropout,`, `lr 值（${k} 個），同時變動 dropout，`), L("which hardly changes the score.", "而 dropout 幾乎不影響分數。")]
      : [L("Every random run tries a new lr, so the same", "每次隨機實驗都試一個新的 lr，"), L("budget covers the important axis far more", "所以相同預算下對重要的軸"), L("densely. Try a few new draws.", "覆蓋得密得多。多抽幾次看看。")];
    tip.forEach((t, i) => ctx.fillText(t, xR, 270 + i * 18));
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F6 toolbox · Data augmentation gallery (procedural "photo")
------------------------------------------------------------------ */
(function augDemo() {
  const cv = $("augCanvas"); if (!cv) return;
  const W = 720, H = 320, ctx = setupCanvas(cv, W, H), TW = 160, TH = 112, GX = 16, GY = 44;
  let seed = 5;
  const ops = ["augFlip", "augCrop", "augRot", "augColor", "augCut", "augMix"];
  ops.forEach((id) => $(id).addEventListener("input", draw));
  $("augNew").addEventListener("click", () => { seed++; draw(); });
  const hsl = ([h, s, l], j) => `hsl(${(h + j.h + 360) % 360},${Math.max(0, Math.min(100, s * j.s))}%,${Math.max(0, Math.min(100, l * j.l))}%)`;
  // a car on a road, facing right, sun on the right: asymmetric so flips are visible
  function car(c, j) {
    c.fillStyle = hsl([205, 70, 72], j); c.fillRect(0, 0, TW, TH);
    c.fillStyle = hsl([45, 95, 60], j); c.beginPath(); c.arc(128, 24, 13, 0, 7); c.fill();
    c.fillStyle = hsl([110, 35, 45], j); c.fillRect(0, 74, TW, 10);
    c.fillStyle = hsl([220, 8, 32], j); c.fillRect(0, 84, TW, 28);
    c.fillStyle = "#e8e8e8"; for (let x = 6; x < TW; x += 30) c.fillRect(x, 97, 16, 3);
    c.fillStyle = hsl([0, 75, 50], j);
    c.beginPath(); c.moveTo(26, 82); c.lineTo(26, 66); c.lineTo(50, 64); c.lineTo(64, 48); c.lineTo(100, 48); c.lineTo(116, 64); c.lineTo(136, 68); c.lineTo(136, 82); c.closePath(); c.fill();
    c.fillStyle = hsl([200, 40, 85], j); c.beginPath(); c.moveTo(68, 52); c.lineTo(98, 52); c.lineTo(110, 64); c.lineTo(58, 64); c.closePath(); c.fill();
    c.fillStyle = "#fff6b0"; c.fillRect(130, 70, 6, 5);
    c.fillStyle = "#1b1b1b"; [[48, 84], [114, 84]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 10, 0, 7); c.fill(); });
    c.fillStyle = "#9a9a9a"; [[48, 84], [114, 84]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y, 4, 0, 7); c.fill(); });
  }
  function tree(c) {
    c.fillStyle = "#cfe8c4"; c.fillRect(0, 0, TW, TH);
    c.fillStyle = "#5d8a3a"; c.fillRect(0, 84, TW, 28);
    c.fillStyle = "#7a4e2b"; c.fillRect(72, 50, 16, 40);
    c.fillStyle = "#2f7d32"; c.beginPath(); c.arc(80, 42, 30, 0, 7); c.fill();
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const on = Object.fromEntries(ops.map((id) => [id, $(id).checked])), r = mulberry32(seed);
    for (let k = 0; k < 8; k++) {
      const x0 = 12 + (k % 4) * (TW + GX), y0 = 8 + Math.floor(k / 4) * (TH + GY);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, TW, TH); ctx.clip();
      ctx.fillStyle = "#000"; ctx.fillRect(x0, y0, TW, TH);
      const j = { h: 0, s: 1, l: 1 };
      let label = L("car", "汽車");
      if (k === 0) { ctx.translate(x0, y0); car(ctx, j); label = L("original · car", "原圖 · 汽車"); }
      else {
        ctx.translate(x0 + TW / 2, y0 + TH / 2);
        if (on.augRot) ctx.rotate(((r() - 0.5) * 30 * Math.PI) / 180);
        if (on.augCrop) { const sc = 1 + r() * 0.7; ctx.scale(sc, sc); ctx.translate((r() - 0.5) * TW * (1 - 1 / sc), (r() - 0.5) * TH * (1 - 1 / sc)); }
        if (on.augFlip && r() < 0.5) ctx.scale(-1, 1);
        if (on.augColor) { j.h = (r() - 0.5) * 60; j.s = 0.5 + r(); j.l = 0.7 + 0.6 * r(); }
        ctx.translate(-TW / 2, -TH / 2);
        car(ctx, j);
        if (on.augMix) {
          const lam = 0.55 + 0.35 * r();
          ctx.globalAlpha = 1 - lam; tree(ctx); ctx.globalAlpha = 1;
          label = L(`car ${lam.toFixed(2)} · tree ${(1 - lam).toFixed(2)}`, `汽車 ${lam.toFixed(2)} · 樹 ${(1 - lam).toFixed(2)}`);
        }
      }
      ctx.restore();
      if (k > 0 && on.augCut && r() < 0.8) { ctx.fillStyle = "#000"; ctx.fillRect(x0 + r() * TW * 0.65, y0 + r() * TH * 0.6, TW * 0.32, TH * 0.36); }
      ctx.strokeStyle = k === 0 ? COL.yellow : COL.grid; ctx.lineWidth = k === 0 ? 2 : 1; ctx.strokeRect(x0 + 0.5, y0 + 0.5, TW - 1, TH - 1);
      ctx.font = FONT; ctx.fillStyle = k === 0 ? COL.yellow : COL.text; ctx.fillText(label, x0 + 4, y0 + TH + 17);
    }
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F6 toolbox · Early stopping with patience
------------------------------------------------------------------ */
(function esDemo() {
  const cv = $("esCanvas"); if (!cv) return;
  const W = 720, H = 320, ctx = setupCanvas(cv, W, H), E = 100;
  let seed = 4;
  const pat = bindRange("esPat", (v) => v, draw), noise = bindRange("esNoise", (v) => v.toFixed(2), draw);
  $("esNew").addEventListener("click", () => { seed++; draw(); });
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const r = mulberry32(seed), P = +pat.value, nz = +noise.value;
    const tr = [], va = [];
    for (let e = 0; e <= E; e++) {
      tr.push(0.05 + 1.9 * Math.exp(-e / 12) + 0.01 * gauss(r));
      va.push(0.42 + 1.7 * Math.exp(-e / 10) + 0.006 * Math.max(0, e - 28) + nz * gauss(r));
    }
    let best = 0, stop = E;
    for (let e = 1; e <= E; e++) { if (va[e] < va[best]) best = e; else if (e - best >= P) { stop = e; break; } }
    const trueBest = va.reduce((b, v, e) => (v < va[b] ? e : b), 0);
    const X = scaler(0, E, 56, W - 20), Y = scaler(0, 2.2, H - 78, 16);
    axes(ctx, X, Y, 0, E, 0, 2.2, [0, 20, 40, 60, 80, 100], [0, 0.5, 1, 1.5, 2], (v) => v, (v) => v.toFixed(1));
    const line = (arr, color, from, to, alpha) => {
      ctx.globalAlpha = alpha; ctx.strokeStyle = color; ctx.lineWidth = 2.2; ctx.beginPath();
      for (let e = from; e <= to; e++) { const y = Y(Math.min(arr[e], 2.2)); e === from ? ctx.moveTo(X(e), y) : ctx.lineTo(X(e), y); }
      ctx.stroke(); ctx.globalAlpha = 1;
    };
    line(tr, COL.blue, 0, stop, 1); line(va, COL.orange, 0, stop, 1);
    if (stop < E) { line(tr, COL.blue, stop, E, 0.25); line(va, COL.orange, stop, E, 0.25); }
    ctx.fillStyle = "rgba(240,163,107,.12)"; ctx.fillRect(X(best), Y(2.2), X(stop) - X(best), Y(0) - Y(2.2));
    ctx.strokeStyle = COL.red; ctx.lineWidth = 1.5; ctx.setLineDash([5, 4]); ctx.beginPath(); ctx.moveTo(X(stop), Y(0)); ctx.lineTo(X(stop), Y(2.2)); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = COL.green; ctx.beginPath(); ctx.arc(X(best), Y(va[best]), 6, 0, 7); ctx.fill();
    ctx.strokeStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.arc(X(trueBest), Y(va[trueBest]), 9, 0, 7); ctx.stroke();
    ctx.font = FONT; ctx.fillStyle = COL.red; ctx.fillText(stop < E ? L(`stop (epoch ${stop})`, `停止（第 ${stop} epoch）`) : L("never triggered", "未觸發"), Math.min(X(stop) + 5, W - 120), Y(2.05));
    ctx.fillStyle = COL.dim; ctx.fillText(L("epoch", "epoch"), X(E) - 40, Y(0) - 8);
    ctx.fillText(L(`${stop - best} epochs waiting`, `等待 ${stop - best} 個 epoch`), X(best) + 4, Y(1.85));
    legend(ctx, [[L("train loss", "訓練 loss"), COL.blue], [L("validation loss", "驗證 loss"), COL.orange]], W - 170, 30);
    const gap = va[best] - va[trueBest];
    const verdict = gap > 0.03 ? [L("Stopped too early: a noisy bump fooled it. Raise the patience.", "停得太早：被雜訊的波動騙了。請加大 patience。"), COL.red]
      : stop - best > 15 ? [L("Found the best epoch, but wasted many epochs waiting.", "找到了最佳 epoch，但等待浪費了很多 epoch。"), COL.yellow]
      : [L("Good: restored a checkpoint at (or near) the true best.", "良好：還原的 checkpoint 就在（或接近）真正的最佳點。"), COL.green];
    ctx.fillStyle = "rgba(27,34,44,.95)"; ctx.fillRect(56, H - 56, W - 76, 50);
    ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = verdict[1]; ctx.fillText(verdict[0], 68, H - 36);
    ctx.font = FONT; ctx.fillStyle = COL.text;
    ctx.fillText(L(`restored epoch ${best} (val ${va[best].toFixed(3)}) · white ring = best over all ${E} epochs: epoch ${trueBest} (val ${va[trueBest].toFixed(3)})`,
      `還原第 ${best} epoch（驗證 ${va[best].toFixed(3)}）· 白圈 = 全部 ${E} 個 epoch 中的最佳：第 ${trueBest} epoch（驗證 ${va[trueBest].toFixed(3)}）`), 68, H - 16);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F6 toolbox · Transfer learning: freeze / fine-tune strategies
------------------------------------------------------------------ */
(function tlDemo() {
  const cv = $("tlCanvas"); if (!cv) return;
  const W = 720, H = 384, ctx = setupCanvas(cv, W, H);
  const B = [["Stem", "Stem", 0.01], ["Layer 1", "Layer 1", 0.22], ["Layer 2", "Layer 2", 1.22], ["Layer 3", "Layer 3", 7.1], ["Layer 4", "Layer 4", 14.96], ["Head (new)", "Head（新）", 0.02]];
  const S = {
    tlProbe: { lr: [0, 0, 0, 0, 0, 1e-3], name: ["Linear probe", "Linear probe"],
      why: [["Only the new head learns; the backbone is a fixed", "只有新的 head 在學習；骨幹是固定的"], ["feature extractor. Fast, needs very little data,", "特徵擷取器。快、只需要極少資料，"], ["and cannot overfit the backbone.", "而且骨幹不會過擬合。"]] },
    tlPartial: { lr: [0, 0, 0, 0, 1e-5, 1e-3], name: ["Partial fine-tune", "部分 fine-tune"],
      why: [["The last block adapts its task-specific features", "最後一個 block 以小的 lr 調整任務特定的特徵，"], ["with a small lr; generic early layers stay frozen.", "前面的通用層保持凍結。"], ["Use strong augmentation if data is scarce.", "資料少時搭配強的資料增強。"]] },
    tlFull: { lr: [1e-6, 2e-6, 5e-6, 1e-5, 3e-5, 1e-3], name: ["Full fine-tune", "完整 fine-tune"],
      why: [["Everything trains, with discriminative learning", "全部都訓練，搭配分層學習率："], ["rates: tiny for early layers, larger near the head.", "前面的層很小，越接近 head 越大。"], ["Best with plenty of data or a different domain.", "資料充足或領域差異大時最好。"]] },
  };
  // dataset size (row 0 = large) × similarity to pretraining (col 0 = similar)
  const Q = [["tlFull", "tlFull"], ["tlProbe", "tlPartial"]];
  let mode = "tlProbe";
  const ids = Object.keys(S);
  toggleGroup(ids, (id) => { mode = id; draw(); });
  const QX = 70, QY = 226, QW = 120, QH = 56;
  cv.addEventListener("click", (ev) => {
    const b = cv.getBoundingClientRect(), x = ((ev.clientX - b.left) / b.width) * W, y = ((ev.clientY - b.top) / b.height) * H;
    const c = Math.floor((x - QX) / QW), rr = Math.floor((y - QY) / QH);
    if (c >= 0 && c < 2 && rr >= 0 && rr < 2) { mode = Q[rr][c]; ids.forEach((id) => $(id).classList.toggle("on", id === mode)); draw(); }
  });
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const sc = S[mode], bw = 104, gap = 12, x0 = 20;
    ctx.font = FONT; ctx.fillStyle = COL.dim;
    ctx.fillText(L("pretrained on ImageNet (generic → task-specific features)", "在 ImageNet 上預訓練（通用 → 任務特定特徵）"), x0, 18);
    let trainable = 0, total = 0;
    B.forEach(([en, zh, mp], i) => {
      const x = x0 + i * (bw + gap), lr = sc.lr[i], on = lr > 0; total += mp; if (on) trainable += mp;
      ctx.fillStyle = on ? "rgba(126,231,199,.16)" : "#232a34"; ctx.strokeStyle = on ? COL.green : "#3a4350"; ctx.lineWidth = on ? 2 : 1;
      ctx.beginPath(); ctx.roundRect(x, 28, bw, 70, 9); ctx.fill(); ctx.stroke();
      ctx.fillStyle = on ? "#fff" : COL.dim; ctx.font = "bold 13px -apple-system, 'PingFang TC', sans-serif"; ctx.fillText(L(en, zh), x + 10, 48);
      ctx.font = FONT; ctx.fillStyle = on ? COL.green : COL.dim; ctx.fillText(on ? L("trainable", "可訓練") : L("🔒 frozen", "🔒 凍結"), x + 10, 67);
      ctx.fillStyle = COL.dim; ctx.fillText(L(`${mp < 0.1 ? mp.toFixed(2) : mp.toFixed(1)} M params`, `${mp < 0.1 ? mp.toFixed(2) : mp.toFixed(1)} M 參數`), x + 10, 86);
      if (i < B.length - 1) { ctx.fillStyle = COL.dim; ctx.fillText("›", x + bw + 4, 66); }
      // lr bar (log scale 1e-7 .. 1e-2); frozen blocks get none
      if (on) {
        const hgt = ((Math.log10(lr) + 7) / 5) * 50;
        ctx.fillStyle = COL.card; ctx.fillRect(x + 22, 122, bw - 44, 50);
        ctx.fillStyle = COL.blue; ctx.fillRect(x + 22, 172 - hgt, bw - 44, hgt); ctx.fillStyle = COL.text; ctx.fillText(`lr ${lr.toExponential(0)}`, x + 30, 190);
      } else { ctx.fillStyle = "#3a4350"; ctx.fillText("—", x + bw / 2 - 5, 152); }
    });
    ctx.fillStyle = COL.dim; ctx.fillText(L("learning rate of each block (log scale)", "每個區塊的學習率（對數尺度）"), x0, 114);
    // data-size × similarity chart
    ctx.fillStyle = COL.dim; ctx.fillText(L("which strategy for your data?", "你的資料適合哪種策略？"), QX, QY - 10);
    const lab = { tlProbe: L("linear probe", "linear probe"), tlPartial: L("partial", "部分"), tlFull: L("full", "完整") };
    for (let rr = 0; rr < 2; rr++) for (let c = 0; c < 2; c++) {
      const m = Q[rr][c], x = QX + c * QW, y = QY + rr * QH;
      ctx.fillStyle = m === mode ? "rgba(110,168,254,.28)" : COL.card; ctx.fillRect(x + 1, y + 1, QW - 2, QH - 2);
      ctx.fillStyle = m === mode ? "#fff" : COL.text; ctx.fillText(lab[m], x + 12, y + 34);
    }
    ctx.fillStyle = COL.dim;
    ctx.fillText(L("similar", "相似"), QX + 40, QY + 2 * QH + 16); ctx.fillText(L("different", "不同"), QX + QW + 34, QY + 2 * QH + 16);
    ctx.fillText(L("task vs pretraining →", "任務與預訓練的差異 →"), QX + 40, QY + 2 * QH + 34);
    ctx.fillText(L("large", "大"), QX - 34, QY + 34); ctx.fillText(L("small", "小"), QX - 34, QY + QH + 34);
    ctx.save(); ctx.translate(QX - 46, QY + 2 * QH - 10); ctx.rotate(-Math.PI / 2); ctx.fillText(L("dataset size →", "資料量 →"), 0, 0); ctx.restore();
    // summary
    const xR = 350;
    ctx.font = "bold 14px -apple-system, 'PingFang TC', sans-serif"; ctx.fillStyle = "#fff"; ctx.fillText(L(...sc.name), xR, QY + 6);
    ctx.font = FONT; ctx.fillStyle = COL.green;
    ctx.fillText(L(`trainable: ${trainable.toFixed(2)} M of ${total.toFixed(1)} M parameters (${((100 * trainable) / total).toFixed(1)} %)`,
      `可訓練：${total.toFixed(1)} M 個參數中的 ${trainable.toFixed(2)} M（${((100 * trainable) / total).toFixed(1)} %）`), xR, QY + 30);
    ctx.fillStyle = COL.text; sc.why.forEach((t, i) => ctx.fillText(L(...t), xR, QY + 58 + i * 19));
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F6 toolbox · Bagging ensemble of overfit polynomials
------------------------------------------------------------------ */
(function ensDemo() {
  const cv = $("ensCanvas"); if (!cv) return;
  const W = 720, H = 300, ctx = setupCanvas(cv, W, H), D = 9, KMAX = 25;
  let seed = 21;
  const kEl = bindRange("ensK", (v) => v, draw);
  $("ensNew").addEventListener("click", () => { seed++; build(); draw(); });
  const truth = (x) => Math.sin(2 * Math.PI * x);
  const legendre = (x, d) => { const P = [1, x]; for (let k = 1; k < d; k++) P.push(((2 * k + 1) * x * P[k] - k * P[k - 1]) / (k + 1)); return P.slice(0, d + 1); };
  const feats = (x) => legendre(2 * x - 1, D);
  const grid = linspace(0.03, 0.97, 200);
  let pts, members, errK, errSingle;
  function build() {
    const r = mulberry32(seed);
    pts = Array.from({ length: 25 }, () => { const x = r(); return [x, truth(x) + 0.28 * gauss(r)]; });
    members = Array.from({ length: KMAX }, () => {
      const bs = Array.from({ length: pts.length }, () => pts[Math.floor(r() * pts.length)]);
      const c = lstsq(bs.map(([x]) => feats(x)), bs.map(([, y]) => y), 1e-2);
      return grid.map((x) => feats(x).reduce((t, v, i) => t + v * c[i], 0));
    });
    const mse = (pred) => pred.reduce((t, y, i) => t + (y - truth(grid[i])) ** 2, 0) / grid.length;
    errSingle = members.reduce((t, m) => t + mse(m), 0) / KMAX;
    errK = Array.from({ length: KMAX }, (_, k) => mse(grid.map((_, i) => { let s = 0; for (let j = 0; j <= k; j++) s += members[j][i]; return s / (k + 1); })));
  }
  build();
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const K = +kEl.value, X = scaler(0, 1, 40, 440), Y = scaler(-2, 2, H - 26, 14);
    axes(ctx, X, Y, 0, 1, -2, 2, [0, 0.25, 0.5, 0.75, 1], [-2, -1, 0, 1, 2], (v) => v.toFixed(2));
    const path = (arr, color, w) => { ctx.strokeStyle = color; ctx.lineWidth = w; ctx.beginPath(); let on = false;
      arr.forEach((y, i) => { if (Math.abs(y) > 2.2) { on = false; return; } on ? ctx.lineTo(X(grid[i]), Y(y)) : ctx.moveTo(X(grid[i]), Y(y)); on = true; }); ctx.stroke(); };
    for (let j = 0; j < K; j++) path(members[j], "rgba(196,156,255,.35)", 1.2);
    curve(ctx, X, Y, grid, truth, COL.dim, 1.6, [6, 5]);
    path(grid.map((_, i) => { let s = 0; for (let j = 0; j < K; j++) s += members[j][i]; return s / K; }), COL.green, 3);
    pts.forEach(([x, y]) => { ctx.fillStyle = COL.blue; ctx.beginPath(); ctx.arc(X(x), Y(y), 3.5, 0, 7); ctx.fill(); });
    ctx.fillStyle = "rgba(11,15,20,.85)"; ctx.fillRect(44, 16, 300, 22);
    ctx.font = FONT; ctx.fillStyle = COL.text; ctx.fillText(L(`${K} model${K > 1 ? "s" : ""}: test MSE ${errK[K - 1].toFixed(3)}`, `${K} 個模型：測試 MSE ${errK[K - 1].toFixed(3)}`), 50, 31);
    // right: error vs K
    const top = Math.max(errSingle, ...errK) * 1.1, X2 = scaler(1, KMAX, 500, W - 16), Y2 = scaler(0, top, H - 26, 30);
    const st = [0.01, 0.02, 0.05, 0.1, 0.2, 0.5, 1].find((v) => v * 4 >= top) || 1, yt = [0, st, 2 * st, 3 * st].filter((v) => v <= top);
    axes(ctx, X2, Y2, 1, KMAX, 0, top, [1, 5, 10, 15, 20, 25], yt, (v) => v, (v) => v.toFixed(2));
    ctx.strokeStyle = COL.purple; ctx.setLineDash([5, 4]); ctx.lineWidth = 1.8; ctx.beginPath(); ctx.moveTo(X2(1), Y2(errSingle)); ctx.lineTo(X2(KMAX), Y2(errSingle)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = COL.green; ctx.lineWidth = 2.2; ctx.beginPath(); errK.forEach((e, k) => (k ? ctx.lineTo(X2(k + 1), Y2(e)) : ctx.moveTo(X2(k + 1), Y2(e)))); ctx.stroke();
    ctx.fillStyle = COL.yellow; ctx.beginPath(); ctx.arc(X2(K), Y2(errK[K - 1]), 5, 0, 7); ctx.fill();
    ctx.fillStyle = COL.dim; ctx.fillText(L("test MSE vs ensemble size", "測試 MSE vs ensemble 大小"), 500, 16); ctx.fillText("K", W - 24, H - 4);
    ctx.fillStyle = COL.purple; ctx.fillText(L("average single model", "單一模型平均"), X2(9), Y2(errSingle) - 6);
  }
  onLang(draw); draw();
})();

/* ------------------------------------------------------------------
   F6 toolbox · EMA of weights under noisy SGD
------------------------------------------------------------------ */
(function emaDemo() {
  const cv = $("emaCanvas"); if (!cv) return;
  const W = 720, H = 320, ctx = setupCanvas(cv, W, H), N = 500, eta = 0.08;
  let seed = 9;
  const beta = bindRange("emaBeta", (v) => v.toFixed(3), draw), noise = bindRange("emaNoise", (v) => v.toFixed(1), draw);
  $("emaNew").addEventListener("click", () => { seed++; draw(); });
  const a = 1, b = 6, th = Math.PI / 6, c = Math.cos(th), s = Math.sin(th);
  const f = (x, y) => { const u = c * x + s * y, v = -s * x + c * y; return 0.5 * (a * u * u + b * v * v); };
  const grad = (x, y) => { const u = c * x + s * y, v = -s * x + c * y; return [a * u * c - b * v * s, a * u * s + b * v * c]; };
  function draw() {
    ctx.clearRect(0, 0, W, H);
    const r = mulberry32(seed), bt = +beta.value, sg = +noise.value;
    let w = [-2.6, 1.3], e = w.slice();
    const raw = [w.slice()], ema = [e.slice()];
    for (let t = 0; t < N; t++) {
      const g = grad(...w); w = [w[0] - eta * (g[0] + sg * gauss(r)), w[1] - eta * (g[1] + sg * gauss(r))];
      e = [bt * e[0] + (1 - bt) * w[0], bt * e[1] + (1 - bt) * w[1]];
      raw.push(w.slice()); ema.push(e.slice());
    }
    const X = scaler(-3, 3, 10, 410), Y = scaler(-2, 2, H - 10, 10);
    ctx.save(); ctx.beginPath(); ctx.rect(10, 10, 400, H - 20); ctx.clip();
    ctx.fillStyle = "#10161e"; ctx.fillRect(10, 10, 400, H - 20);
    [0.02, 0.1, 0.3, 0.7, 1.4, 2.4, 3.6].forEach((lv, i) => {
      ctx.strokeStyle = `rgba(110,168,254,${0.55 - i * 0.06})`; ctx.lineWidth = 1; ctx.beginPath();
      for (let k = 0; k <= 80; k++) { const q = (2 * Math.PI * k) / 80, u = Math.sqrt((2 * lv) / a) * Math.cos(q), v = Math.sqrt((2 * lv) / b) * Math.sin(q); const x = c * u - s * v, y = s * u + c * v; k ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)); }
      ctx.stroke();
    });
    ctx.fillStyle = "rgba(240,163,107,.55)"; raw.forEach(([x, y], t) => { if (t > 40) { ctx.beginPath(); ctx.arc(X(x), Y(y), 1.8, 0, 7); ctx.fill(); } });
    ctx.strokeStyle = "rgba(240,163,107,.5)"; ctx.lineWidth = 1; ctx.beginPath(); raw.slice(0, 41).forEach(([x, y], t) => (t ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke();
    ctx.strokeStyle = COL.green; ctx.lineWidth = 2.5; ctx.beginPath(); ema.forEach(([x, y], t) => (t ? ctx.lineTo(X(x), Y(y)) : ctx.moveTo(X(x), Y(y)))); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(X(0), Y(0), 4, 0, 7); ctx.fill();
    ctx.restore();
    // right: loss over steps (log)
    const lo = -3, hi = 1, X2 = scaler(0, N, 470, W - 16), Y2 = scaler(lo, hi, H - 30, 26);
    axes(ctx, X2, Y2, 0, N, lo, hi, [0, 100, 200, 300, 400, 500], [-3, -2, -1, 0, 1], (v) => v, (v) => "1e" + v);
    const lg = (p) => Math.max(lo, Math.min(hi, Math.log10(f(...p) + 1e-9)));
    ctx.strokeStyle = "rgba(240,163,107,.7)"; ctx.lineWidth = 1; ctx.beginPath(); raw.forEach((p, t) => (t ? ctx.lineTo(X2(t), Y2(lg(p))) : ctx.moveTo(X2(t), Y2(lg(p))))); ctx.stroke();
    ctx.strokeStyle = COL.green; ctx.lineWidth = 2.2; ctx.beginPath(); ema.forEach((p, t) => (t ? ctx.lineTo(X2(t), Y2(lg(p))) : ctx.moveTo(X2(t), Y2(lg(p))))); ctx.stroke();
    const tail = (arr) => arr.slice(N - 200).reduce((t, p) => t + f(...p), 0) / 200;
    ctx.font = FONT; ctx.fillStyle = COL.dim; ctx.fillText(L("loss per step (log scale)", "每一步的 loss（對數尺度）"), 470, 16); ctx.fillText(L("step", "步數"), W - 40, H - 4);
    legend(ctx, [[L("SGD weights", "SGD 權重"), COL.orange], [L(`EMA, β = ${bt.toFixed(3)}`, `EMA，β = ${bt.toFixed(3)}`), COL.green]], 560, 44);
    ctx.fillStyle = "rgba(11,15,20,.85)"; ctx.fillRect(14, 14, 300, 40);
    ctx.fillStyle = COL.orange; ctx.fillText(L(`SGD loss, last 200 steps: ${tail(raw).toFixed(4)}`, `SGD loss（最後 200 步）：${tail(raw).toFixed(4)}`), 20, 30);
    ctx.fillStyle = COL.green; ctx.fillText(L(`EMA loss, last 200 steps: ${tail(ema).toFixed(4)}`, `EMA loss（最後 200 步）：${tail(ema).toFixed(4)}`), 20, 47);
  }
  onLang(draw); draw();
})();
