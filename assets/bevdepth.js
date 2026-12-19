/* ============ BEVDepth page demos ============ */
const BD = { min: 2, max: 58, step: 0.5 };
const NB = Math.round((BD.max - BD.min) / BD.step); // 112
const bdDepth = (i) => BD.min + (i + 0.5) * BD.step;
const norm = (a) => { const s = a.reduce((x, y) => x + y, 0); return a.map((v) => v / s); };
const g = (d, m, s) => Math.exp(-((d - m) ** 2) / (2 * s * s));

/* ---------- implicit vs supervised ---------- */
(function cmpDemo() {
  const cv = document.getElementById("cmpCanvas");
  if (!cv) return;
  const W = 760, H = 230, ctx = setupCanvas(cv, W, H);
  const z = document.getElementById("cmpZ"), bi = document.getElementById("cmpImp"), be = document.getElementById("cmpExp");
  const st = { imp: true, exp: true };
  bi.onclick = () => { st.imp = !st.imp; bi.classList.toggle("on", st.imp); draw(); };
  be.onclick = () => { st.exp = !st.exp; be.classList.toggle("on", st.exp); draw(); };
  const X0 = 40, X1 = 740, Y0 = 20, Y1 = 190;
  const xOf = (d) => X0 + (d - BD.min) / (BD.max - BD.min) * (X1 - X0);
  function draw() {
    const Z = +z.value;
    document.getElementById("cmpZOut").textContent = Z.toFixed(1) + " m";
    const imp = norm([...Array(NB)].map((_, i) => { const d = bdDepth(i); return 0.5 * g(d, Z * 0.78 + 3, 6) + 0.3 * g(d, Z * 1.3 + 2, 8) + 0.04; }));
    const exp = norm([...Array(NB)].map((_, i) => g(bdDepth(i), Z, 0.7) + 0.002));
    const ymax = Math.max(...exp) * 1.05;
    ctx.clearRect(0, 0, W, H);
    ctx.strokeStyle = "#2b3340"; ctx.strokeRect(X0, Y0, X1 - X0, Y1 - Y0);
    ctx.font = "11px -apple-system, sans-serif"; ctx.fillStyle = "#9aa7b4";
    for (let d = 5; d <= 55; d += 5) ctx.fillText(d + "m", xOf(d) - 9, Y1 + 15);
    ctx.fillText(L("P(depth)", "P(深度)"), X0 + 4, Y0 + 12);
    const curve = (a, col, fill) => {
      ctx.beginPath(); ctx.moveTo(xOf(BD.min), Y1);
      a.forEach((p, i) => ctx.lineTo(xOf(bdDepth(i)), Y1 - (p / ymax) * (Y1 - Y0)));
      ctx.lineTo(xOf(BD.max), Y1); ctx.closePath();
      ctx.fillStyle = fill; ctx.fill(); ctx.strokeStyle = col; ctx.lineWidth = 1.6; ctx.stroke();
    };
    if (st.imp) curve(imp, "#f0a36b", "rgba(240,163,107,.25)");
    if (st.exp) curve(exp, "#7ee7c7", "rgba(126,231,199,.25)");
    ctx.strokeStyle = "#fff"; ctx.setLineDash([4, 3]); ctx.beginPath(); ctx.moveTo(xOf(Z), Y0); ctx.lineTo(xOf(Z), Y1); ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle = "#fff"; ctx.fillText("LiDAR GT", xOf(Z) + 4, Y0 + 26);
    ctx.fillStyle = "#f0a36b"; ctx.fillText(L("■ implicit", "■ 隱式"), X1 - 150, Y0 + 14);
    ctx.fillStyle = "#7ee7c7"; ctx.fillText(L("■ supervised", "■ 有監督"), X1 - 80, Y0 + 14);
  }
  z.addEventListener("input", draw); document.addEventListener("langchange", draw); draw();
})();

/* ---------- LiDAR → depth target ---------- */
(function gtDemo() {
  const cv = document.getElementById("gtCanvas");
  if (!cv) return;
  const W = 760, H = 450, ctx = setupCanvas(cv, W, H);
  const IX = 28, IY = 10, IW = 704, IH = 256, CS = 16, NC = IW / CS, NR = IH / CS, HOR = 110;
  const car = { u0: 300, u1: 410, v0: 78, v1: 150, z: 12 }, bld = { u1: 220, v0: 30 };
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const pts = [];
  for (let v = 40; v < IH; v += 6) for (let u = 2; u < IW; u += 4) {
    if (rnd() < 0.35) continue;
    let z = null;
    if (u >= car.u0 && u <= car.u1 && v >= car.v0 && v <= car.v1) z = car.z + (Math.abs(u - 355) / 55) * 1.2;
    else if (v > HOR) z = (1.6 * 400) / (v - HOR);
    else if (u < bld.u1 && v >= bld.v0) z = 38 + (u / bld.u1) * 6;
    if (z === null || z < BD.min || z >= BD.max) continue;
    pts.push({ u, v, z });
  }
  const cell = new Float32Array(NC * NR).fill(Infinity);
  for (const p of pts) { const k = Math.floor(p.v / CS) * NC + Math.floor(p.u / CS); cell[k] = Math.min(cell[k], p.z); }
  const labeled = cell.filter((x) => isFinite(x)).length;
  const zc = (z) => cmap(0.95 - 0.9 * Math.log(z / BD.min) / Math.log(BD.max / BD.min));  // log scale: near = bright
  let mode = 0, sel = null;
  document.querySelectorAll("#gtCanvas ~ .controls .btn").forEach((b) => b.addEventListener("click", () => {
    mode = +b.dataset.mode;
    document.querySelectorAll("#gtCanvas ~ .controls .btn").forEach((x) => x.classList.toggle("on", x === b));
    draw();
  }));
  cv.addEventListener("click", (e) => {
    const r = cv.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * W - IX, y = ((e.clientY - r.top) / r.height) * H - IY;
    if (x < 0 || y < 0 || x >= IW || y >= IH) return;
    sel = [Math.floor(x / CS), Math.floor(y / CS)]; draw();
  });
  function scene() {
    ctx.fillStyle = "#121a26"; ctx.fillRect(IX, IY, IW, HOR);
    ctx.fillStyle = "#161b22"; ctx.fillRect(IX, IY + HOR, IW, IH - HOR);
    ctx.fillStyle = "#222b38"; ctx.fillRect(IX, IY + bld.v0, bld.u1, HOR - bld.v0);
    ctx.fillStyle = "#2a3446"; ctx.fillRect(IX + car.u0, IY + car.v0, car.u1 - car.u0, car.v1 - car.v0);
    ctx.fillStyle = "#9aa7b4"; ctx.font = "11px -apple-system, sans-serif";
    ctx.fillText(L("building", "建築物"), IX + 80, IY + 70); ctx.fillText(L("car (12 m)", "車輛（12 m）"), IX + 330, IY + 118); ctx.fillText(L("road", "道路"), IX + 600, IY + 200);
  }
  function draw() {
    ctx.clearRect(0, 0, W, H);
    scene();
    if (mode === 0) {
      for (const p of pts) { ctx.fillStyle = zc(p.z); ctx.fillRect(IX + p.u - 1, IY + p.v - 1, 2.4, 2.4); }
    } else {
      for (let r = 0; r < NR; r++) for (let c = 0; c < NC; c++) {
        const z = cell[r * NC + c], x = IX + c * CS, y = IY + r * CS;
        if (isFinite(z)) { ctx.fillStyle = mode === 1 ? zc(z) : "rgba(126,231,199,.55)"; ctx.fillRect(x, y, CS - 1, CS - 1); }
        else { ctx.strokeStyle = "rgba(154,167,180,.35)"; ctx.setLineDash([2, 2]); ctx.strokeRect(x + 0.5, y + 0.5, CS - 2, CS - 2); ctx.setLineDash([]); }
      }
    }
    ctx.strokeStyle = "rgba(43,51,64,.6)"; ctx.lineWidth = 1;
    if (mode === 0) { for (let c = 0; c <= NC; c++) { ctx.beginPath(); ctx.moveTo(IX + c * CS, IY); ctx.lineTo(IX + c * CS, IY + IH); ctx.stroke(); }
      for (let r = 0; r <= NR; r++) { ctx.beginPath(); ctx.moveTo(IX, IY + r * CS); ctx.lineTo(IX + IW, IY + r * CS); ctx.stroke(); } }
    ctx.fillStyle = "#9aa7b4"; ctx.font = "12px -apple-system, sans-serif";
    ctx.fillText(L(`image 256×704 → feature grid 16×44 · ${labeled}/${NC * NR} cells (${Math.round((100 * labeled) / (NC * NR))}%) have a depth label`, `影像 256×704 → 特徵網格 16×44 · ${labeled}/${NC * NR} 個單元（${Math.round((100 * labeled) / (NC * NR))}%）有深度標籤`), IX, IY + IH + 18);
    // bin panel
    const PX = IX, PY = 310, PW = IW, PH = 110;
    ctx.strokeStyle = "#2b3340"; ctx.strokeRect(PX, PY, PW, PH);
    const msg = document.getElementById("gtMsg");
    if (sel) {
      const [c, r] = sel, z = cell[r * NC + c];
      ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(IX + c * CS - 1, IY + r * CS - 1, CS + 1, CS + 1); ctx.lineWidth = 1;
      const bw = PW / NB;
      for (let i = 0; i < NB; i++) { ctx.fillStyle = "#1b222c"; ctx.fillRect(PX + i * bw + 0.5, PY + PH - 4, bw - 1, 3); }
      if (isFinite(z)) {
        const k = Math.min(NB - 1, Math.floor((z - BD.min) / BD.step));
        ctx.fillStyle = "#7ee7c7"; ctx.fillRect(PX + k * bw, PY + 8, Math.max(2, bw), PH - 12);
        msg.innerHTML = L(`Cell (row ${r}, col ${c}): min-pooled depth <b>${z.toFixed(2)} m</b> → bin <b>${k}</b> of 112. Target = one-hot at that bin.`, `單元（第 ${r} 列，第 ${c} 欄）：min-pool 後深度 <b>${z.toFixed(2)} m</b> → 112 個區間中的第 <b>${k}</b> 個。標籤 = 該區間的 one-hot。`);
      } else msg.innerHTML = L(`Cell (row ${r}, col ${c}): <b>no LiDAR point</b>, so this cell is masked out of the depth loss.`, `單元（第 ${r} 列，第 ${c} 欄）：<b>沒有 LiDAR 點</b>，因此這個單元不計入深度損失。`);
    }
    ctx.fillStyle = "#9aa7b4";
    ctx.fillText(L("one-hot depth target over 112 bins (2 m … 58 m)", "112 個區間（2 m … 58 m）上的 one-hot 深度標籤"), PX + 6, PY + 16);
    for (let d = 10; d <= 50; d += 10) ctx.fillText(d + "m", PX + ((d - BD.min) / (BD.max - BD.min)) * PW - 10, PY + PH + 16);
  }
  document.addEventListener("langchange", draw);
  draw();
})();

/* ---------- camera-aware ---------- */
(function camDemo() {
  const cv = document.getElementById("camCanvas");
  if (!cv) return;
  const W = 760, H = 230, ctx = setupCanvas(cv, W, H);
  const zEl = document.getElementById("camZ"), fEl = document.getElementById("camF"), F0 = 1266, OBJ = 1.5;
  function draw() {
    const Z = +zEl.value, f = +fEl.value;
    document.getElementById("camZOut").textContent = Z.toFixed(1) + " m";
    document.getElementById("camFOut").textContent = f + " px";
    const h = (f * OBJ) / Z, zhat = (F0 * OBJ) / h, err = ((zhat - Z) / Z) * 100;
    document.getElementById("camH").textContent = h.toFixed(1);
    document.getElementById("camZhat").textContent = zhat.toFixed(1);
    document.getElementById("camErr").textContent = (Math.round(err) > 0 ? "+" : "") + (Math.round(err) || 0) + "%";
    ctx.clearRect(0, 0, W, H);
    const cy = 115, plane = 50, ph = plane + f * 0.08, ox = ph + Z * 10, half = 34;
    ctx.strokeStyle = "#2b3340"; ctx.beginPath(); ctx.moveTo(20, cy); ctx.lineTo(W - 10, cy); ctx.stroke();
    // image plane
    ctx.strokeStyle = "#6ea8fe"; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(plane, cy - 80); ctx.lineTo(plane, cy + 80); ctx.stroke(); ctx.lineWidth = 1;
    // object
    ctx.fillStyle = "rgba(240,163,107,.8)"; ctx.fillRect(ox - 5, cy - half, 10, 2 * half);
    // rays through pinhole
    const yi = (half * (ph - plane)) / (ox - ph);
    ctx.strokeStyle = "rgba(126,231,199,.7)";
    ctx.beginPath(); ctx.moveTo(ox, cy - half); ctx.lineTo(plane, cy + yi); ctx.moveTo(ox, cy + half); ctx.lineTo(plane, cy - yi); ctx.stroke();
    ctx.strokeStyle = "#7ee7c7"; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(plane, cy - yi); ctx.lineTo(plane, cy + yi); ctx.stroke(); ctx.lineWidth = 1;
    ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(ph, cy, 4, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "#9aa7b4"; ctx.font = "11px -apple-system, sans-serif";
    ctx.fillText(L("image plane", "成像平面"), plane - 30, cy + 98); ctx.fillText(L("pinhole", "針孔"), ph - 18, cy - 10);
    ctx.fillText("f", (plane + ph) / 2 - 2, cy + 16); ctx.fillText("Z", (ph + ox) / 2, cy + 16);
    ctx.fillText(L("1.5 m object", "1.5 m 物體"), ox - 30, cy - half - 8);
    ctx.fillText("h = f·H / Z", 20, 20);
  }
  [zEl, fEl].forEach((el) => el.addEventListener("input", draw)); document.addEventListener("langchange", draw); draw();
})();
