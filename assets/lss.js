/* ============ LSS page demos ============ */
const DMIN = 4, DMAX = 45, DBINS = 41;
const binDepth = (i) => DMIN + i * (DMAX - DMIN) / (DBINS - 1);

function gaussDist(mu, sig, bimodal) {
  const a = [];
  const mu2 = mu > 25 ? mu - 14 : mu + 14;
  for (let i = 0; i < DBINS; i++) {
    const d = binDepth(i);
    let v = Math.exp(-((d - mu) ** 2) / (2 * sig * sig));
    if (bimodal) v = 0.55 * v + 0.45 * Math.exp(-((d - mu2) ** 2) / (2 * sig * sig));
    a.push(v + 1e-6);
  }
  const s = a.reduce((x, y) => x + y, 0);
  return a.map((v) => v / s);
}

/* ---------- Lift explorer ---------- */
(function liftDemo() {
  const cv = document.getElementById("liftCanvas");
  if (!cv) return;
  const W = 760, H = 365, ctx = setupCanvas(cv, W, H);
  const mu = document.getElementById("liftMu"), sig = document.getElementById("liftSig"), bi = document.getElementById("liftBimodal");
  const ctxVec = [0.9, 0.3, 0.7, 0.15, 1.0, 0.55, 0.4, 0.8]; // 8 of the C context channels
  const X0 = 80, X1 = 730;
  const xOf = (d) => X0 + (d - DMIN) / (DMAX - DMIN) * (X1 - X0);

  function draw() {
    const m = +mu.value, s = +sig.value;
    document.getElementById("liftMuOut").textContent = m.toFixed(1) + " m";
    document.getElementById("liftSigOut").textContent = s.toFixed(1) + " m";
    const a = gaussDist(m, s, bi.checked), amax = Math.max(...a);
    const ent = -a.reduce((t, p) => t + p * Math.log(p), 0);
    document.getElementById("liftEnt").textContent = ent.toFixed(2);
    document.getElementById("liftPeak").textContent = amax.toFixed(3);

    ctx.clearRect(0, 0, W, H);
    ctx.font = "12px -apple-system, sans-serif";
    // --- side view: camera + ray
    const ry = 70;
    ctx.fillStyle = "#9aa7b4"; ctx.fillText(L("Side view of the ray through one pixel", "通過單一像素的射線側視圖"), 16, 20);
    ctx.fillStyle = "#6ea8fe";
    ctx.beginPath(); ctx.moveTo(30, ry - 14); ctx.lineTo(58, ry); ctx.lineTo(30, ry + 14); ctx.closePath(); ctx.fill();
    ctx.fillStyle = "#d6dde6"; ctx.fillText(L("cam", "相機"), 22, ry + 32);
    ctx.strokeStyle = "rgba(154,167,180,.35)"; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(58, ry - 6); ctx.lineTo(X1 + 10, ry - 30); ctx.moveTo(58, ry + 6); ctx.lineTo(X1 + 10, ry + 30); ctx.stroke();
    ctx.strokeStyle = "#2b3340"; ctx.beginPath(); ctx.moveTo(58, ry); ctx.lineTo(X1 + 10, ry); ctx.stroke();
    for (let i = 0; i < DBINS; i++) {
      const t = a[i] / amax, x = xOf(binDepth(i));
      ctx.fillStyle = `rgba(126,231,199,${0.15 + 0.85 * t})`;
      ctx.beginPath(); ctx.arc(x, ry, 1.5 + 11 * t, 0, Math.PI * 2); ctx.fill();
    }
    ctx.fillStyle = "#9aa7b4";
    for (let d = 5; d <= 45; d += 5) ctx.fillText(d + "m", xOf(d) - 10, ry + 46);

    // --- bar chart α
    const bx = 40, by = 155, bw = 420, bh = 180;
    ctx.fillStyle = "#9aa7b4"; ctx.fillText(L("α = softmax(depth logits) over D = 41 bins", "α = softmax(深度 logits)，共 D = 41 個區間"), bx, by - 6);
    ctx.strokeStyle = "#2b3340"; ctx.strokeRect(bx, by, bw, bh);
    const cw = bw / DBINS;
    for (let i = 0; i < DBINS; i++) {
      const h = (a[i] / Math.max(amax, 0.05)) * (bh - 14);
      ctx.fillStyle = "#7ee7c7";
      ctx.fillRect(bx + i * cw + 1, by + bh - h, cw - 2, h);
    }
    ctx.fillStyle = "#9aa7b4";
    for (let d = 5; d <= 45; d += 10) ctx.fillText(d + "m", bx + ((d - DMIN) / (DMAX - DMIN)) * (bw - cw) + 2, by + bh + 16);

    // --- outer-product heatmap
    const hx = 520, hy = 155, hw = 220, hh = 180, rh = hh / DBINS, colw = hw / ctxVec.length;
    ctx.fillStyle = "#9aa7b4"; ctx.fillText(L("c_d = α_d · c   (D × C slice)", "c_d = α_d · c   （D × C 切片）"), hx, hy - 6);
    const vmax = amax * Math.max(...ctxVec);
    for (let i = 0; i < DBINS; i++) for (let k = 0; k < ctxVec.length; k++) {
      ctx.fillStyle = cmap((a[i] * ctxVec[k]) / vmax);
      ctx.fillRect(hx + k * colw, hy + i * rh, colw - 1, rh + 0.3);
    }
    ctx.strokeStyle = "#2b3340"; ctx.strokeRect(hx, hy, hw, hh);
    ctx.fillStyle = "#9aa7b4";
    ctx.fillText("4m", hx - 26, hy + 8); ctx.fillText("45m", hx - 30, hy + hh);
    ctx.fillText(L("channels →", "通道 →"), hx + hw - 70, hy + hh + 16);
  }
  [mu, sig, bi].forEach((el) => el.addEventListener("input", draw));
  document.addEventListener("langchange", draw);
  draw();
})();

/* ---------- Splat simulator ---------- */
(function splatDemo() {
  const cv = document.getElementById("splatCanvas");
  if (!cv) return;
  const W = 560, H = 560, ctx = setupCanvas(cv, W, H);
  const RANGE = 50, S = W / (2 * RANGE), CELLS = 100;           // 1 m sim cells
  const deg = Math.PI / 180;
  const cams = [
    { name: "FRONT", x: 1.5, y: 0, yaw: 0, fov: 70, on: true },
    { name: "FRONT_L", x: 1.2, y: 0.8, yaw: 55, fov: 70, on: true },
    { name: "FRONT_R", x: 1.2, y: -0.8, yaw: -55, fov: 70, on: true },
    { name: "BACK_L", x: -0.6, y: 0.9, yaw: 110, fov: 70, on: true },
    { name: "BACK_R", x: -0.6, y: -0.9, yaw: -110, fov: 70, on: true },
    { name: "BACK", x: -1.2, y: 0, yaw: 180, fov: 110, on: true },
  ];
  const objs = [
    { x: 15, y: 2, r: 2 }, { x: 24, y: -7, r: 2 }, { x: 9, y: 13, r: 2 }, { x: -14, y: -4, r: 2 },
    { x: 32, y: 12, r: 2.5 }, { x: -26, y: 9, r: 2 }, { x: 4, y: -19, r: 2 }, { x: 40, y: -1, r: 2 },
  ];
  const sig = document.getElementById("splatSig"), showRays = document.getElementById("splatRays"), showGT = document.getElementById("splatGT");
  const tg = document.getElementById("camToggles");
  cams.forEach((c) => {
    const b = document.createElement("button"); b.className = "btn on"; b.textContent = c.name;
    b.onclick = () => { c.on = !c.on; b.classList.toggle("on", c.on); draw(); };
    tg.appendChild(b);
  });
  const toScr = (x, y) => [W / 2 - y * S, H / 2 - x * S];   // x forward = up, y left = left

  function hit(ox, oy, dx, dy) {
    let best = Infinity;
    for (const o of objs) {
      const fx = ox - o.x, fy = oy - o.y, b = fx * dx + fy * dy, c = fx * fx + fy * fy - o.r * o.r, disc = b * b - c;
      if (disc < 0) continue;
      const t = -b - Math.sqrt(disc);
      if (t > 0.5 && t < best) best = t;
    }
    return best;
  }

  function draw() {
    const s = +sig.value;
    document.getElementById("splatSigOut").textContent = s.toFixed(1) + " m";
    const grid = new Float32Array(CELLS * CELLS), rays = [];
    for (const c of cams) {
      if (!c.on) continue;
      const NR = 60;
      for (let r = 0; r < NR; r++) {
        const ang = (c.yaw + (r / (NR - 1) - 0.5) * c.fov) * deg, dx = Math.cos(ang), dy = Math.sin(ang);
        const t = hit(c.x, c.y, dx, dy), isHit = t <= DMAX;
        const a = isHit ? gaussDist(t, s, false) : gaussDist(25, 14, false);
        const mag = isHit ? 1 : 0.12;
        for (let i = 0; i < DBINS; i++) {
          const d = binDepth(i), px = c.x + dx * d, py = c.y + dy * d;
          const gi = Math.floor(px + RANGE), gj = Math.floor(py + RANGE);
          if (gi < 0 || gj < 0 || gi >= CELLS || gj >= CELLS) continue;
          grid[gi * CELLS + gj] += mag * a[i];
        }
        rays.push([c.x, c.y, c.x + dx * (isHit ? t : DMAX), c.y + dy * (isHit ? t : DMAX), isHit]);
      }
    }
    let gmax = 0; for (const v of grid) gmax = Math.max(gmax, v);
    ctx.fillStyle = "#0b0f14"; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < CELLS; i++) for (let j = 0; j < CELLS; j++) {
      const v = grid[i * CELLS + j]; if (v <= 0) continue;
      ctx.fillStyle = cmap(Math.pow(v / gmax, 0.55));
      const [sx, sy] = toScr(i - RANGE + 1, j - RANGE + 1);
      ctx.fillRect(sx, sy, S + 0.4, S + 0.4);
    }
    // range rings
    ctx.strokeStyle = "rgba(154,167,180,.18)"; ctx.lineWidth = 1;
    for (const rr of [10, 20, 30, 40]) { ctx.beginPath(); ctx.arc(W / 2, H / 2, rr * S, 0, Math.PI * 2); ctx.stroke(); }
    ctx.fillStyle = "rgba(154,167,180,.7)"; ctx.font = "11px -apple-system, sans-serif";
    for (const rr of [10, 20, 30, 40]) ctx.fillText(rr + "m", W / 2 + 3, H / 2 - rr * S - 3);
    if (showRays.checked) {
      for (const [x0, y0, x1, y1, h] of rays) {
        const [a, b] = toScr(x0, y0), [c2, d] = toScr(x1, y1);
        ctx.strokeStyle = h ? "rgba(240,163,107,.35)" : "rgba(110,168,254,.12)";
        ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(c2, d); ctx.stroke();
      }
    }
    if (showGT.checked) {
      ctx.strokeStyle = "#f0a36b"; ctx.lineWidth = 1.8;
      for (const o of objs) { const [x, y] = toScr(o.x, o.y); ctx.beginPath(); ctx.arc(x, y, o.r * S, 0, Math.PI * 2); ctx.stroke(); }
    }
    // ego car
    const [ex, ey] = toScr(2.3, 1);
    ctx.fillStyle = "#6ea8fe"; ctx.fillRect(ex, ey, 2 * S, 4.6 * S);
    ctx.fillStyle = "#d6dde6"; ctx.fillText(L("ego ↑ forward", "自車 ↑ 前方"), W / 2 + 14, H / 2 + 4);
  }
  [sig, showRays, showGT].forEach((el) => el.addEventListener("input", draw));
  document.addEventListener("langchange", draw);
  draw();
})();

/* ---------- Cumsum stepper ---------- */
(function cumsumDemo() {
  const el = document.getElementById("cumsumTbl");
  if (!el) return;
  const raw = { id: [2, 0, 2, 1, 0, 2, 1], v: [3, 1, 4, 1, 5, 9, 2] };
  const order = raw.id.map((_, i) => i).sort((a, b) => raw.id[a] - raw.id[b] || a - b);
  const sid = order.map((i) => raw.id[i]), sv = order.map((i) => raw.v[i]);
  const cs = []; sv.reduce((t, x, i) => (cs[i] = t + x), 0);
  const keep = sid.map((r, i) => i === sid.length - 1 || sid[i + 1] !== r);
  const kept = cs.filter((_, i) => keep[i]), diff = kept.map((x, i) => (i ? x - kept[i - 1] : x));
  const msgs = [
    ["Raw frustum points: each has a pillar id (which BEV cell it falls in) and a feature (1-D here).", "原始視錐點：每個點都有一個柱體 id（落在哪個 BEV 單元）和一個特徵（這裡是 1 維）。"],
    ["1 · Sort points by pillar id so that points in the same pillar are contiguous.", "1 · 依柱體 id 排序，讓同一個柱體的點相鄰排列。"],
    ["2 · Take the cumulative sum of features over the sorted list.", "2 · 對排序後的列表計算特徵的累積和。"],
    ["3 · Keep only the last point of every pillar (where the next id differs).", "3 · 只保留每個柱體的最後一個點（下一個 id 不同的位置）。"],
    ["4 · Subtract consecutive kept cumsums. The result is each pillar's sum: no scatter or atomics needed.", "4 · 將相鄰保留下來的累積和相減，結果就是每個柱體的總和：不需要 scatter 或原子操作。"],
  ];
  let step = 0;
  const row = (h, arr, cls = () => "") => `<tr><th class="rowh">${h}</th>${arr.map((x, i) => `<td class="${cls(i)}">${x}</td>`).join("")}</tr>`;
  function render() {
    let h = '<table class="steptbl">';
    if (step === 0) { h += row(L("pillar id", "柱體 id"), raw.id) + row(L("feature", "特徵"), raw.v); }
    else {
      h += row(L("pillar id", "柱體 id"), sid) + row(L("feature", "特徵"), sv);
      if (step >= 2) h += row(L("cumsum", "累積和"), cs, (i) => (step >= 3 ? (keep[i] ? "hl" : "dim") : ""));
    }
    h += "</table>";
    if (step === 4) h += '<table class="steptbl">' + row(L("pillar", "柱體"), [0, 1, 2]) + row(L("sum", "總和"), diff, () => "hl") + "</table>";
    el.innerHTML = h;
    document.getElementById("csMsg").textContent = L(...msgs[step]);
  }
  document.getElementById("csNext").onclick = () => { step = Math.min(4, step + 1); render(); };
  document.getElementById("csPrev").onclick = () => { step = Math.max(0, step - 1); render(); };
  document.addEventListener("langchange", render);
  render();
})();
