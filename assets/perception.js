/* ============================================================
   Interactive graphics for the Foundations and 3D Perception
   chapters. Same conventions as fundamentals.js:
   each demo skips itself if its canvas is absent, canvas text goes
   through L(en, zh), and demos redraw on "langchange".
   Panels are ~360 px wide so they stay readable when stacked on phones.
   ============================================================ */

const COL = {
  text: "#d6dde6", dim: "#9aa7b4", grid: "#2b3340", card: "#1b222c", bg: "#0b0f14",
  blue: "#6ea8fe", green: "#7ee7c7", orange: "#f0a36b", yellow: "#f0c674", red: "#f47067", purple: "#c49cff",
};
const PW = 360;
const FONT = "12px -apple-system, BlinkMacSystemFont, 'Segoe UI', 'PingFang TC', 'Noto Sans TC', sans-serif";
const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;
const range = (n) => Array.from({ length: n }, (_, i) => i);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const dot = (a, b) => a.reduce((t, v, i) => t + v * b[i], 0);
const pct = (v) => (v * 100).toFixed(v > 0 && v < 0.0995 ? 1 : 0) + "%";
function softmax(a) {
  const m = Math.max(...a), e = a.map((v) => Math.exp(v - m)), s = sum(e);
  return e.map((v) => v / s);
}
function rng(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function gauss(r) { let u = 0; while (u === 0) u = r(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * r()); }

/* Slider + its <output>; returns a getter */
function slider(id, fmt, fn) {
  const el = $(id), out = $(id + "Out"), upd = () => { out.textContent = fmt(+el.value); };
  el.addEventListener("input", () => { upd(); fn(); });
  document.addEventListener("langchange", upd);
  upd();
  return () => +el.value;
}
/* Fill every <b data-out="id"> (one per language) */
function put(id, v) { document.querySelectorAll(`[data-out="${id}"]`).forEach((el) => { el.textContent = v; }); }
/* Radio-style buttons inside a container; returns a getter for the selected data-v */
function choice(id, fn) {
  const btns = [...$(id).querySelectorAll("button")];
  let v = btns.find((b) => b.classList.contains("on")).dataset.v;
  const set = (nv) => { v = nv; btns.forEach((b) => { const on = b.dataset.v === v; b.classList.toggle("on", on); b.setAttribute("aria-pressed", on); }); };
  btns.forEach((b) => b.addEventListener("click", () => { set(b.dataset.v); fn(); }));
  set(v);
  const get = () => v; get.set = set;
  return get;
}
function fillButtons(id, labels, sel) {
  $(id).innerHTML = labels.map((t, i) => `<button class="btn${i === sel ? " on" : ""}" data-v="${i}">${t}</button>`).join("");
}
/* Click / drag in logical canvas coordinates */
function onDrag(cv, w, h, fn) {
  const go = (e) => { const r = cv.getBoundingClientRect(); fn(((e.clientX - r.left) / r.width) * w, ((e.clientY - r.top) / r.height) * h); };
  cv.style.cursor = "crosshair"; cv.style.touchAction = "pan-y";
  cv.addEventListener("pointerdown", (e) => { cv.setPointerCapture(e.pointerId); go(e); });
  cv.addEventListener("pointermove", (e) => { if (e.buttons) go(e); });
}
function redraw(fn) { document.addEventListener("langchange", fn); fn(); }
function text(c, s, x, y, color = COL.dim, align = "left", font = FONT) { c.font = font; c.fillStyle = color; c.textAlign = align; c.fillText(s, x, y); c.textAlign = "left"; }
function disc(c, x, y, r, color) { c.fillStyle = color; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }
function ring(c, x, y, r, color, w = 2, dash = []) { c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); c.arc(x, y, r, 0, 7); c.stroke(); c.setLineDash([]); }
function line(c, pts, color, w = 1.5, dash = []) { c.strokeStyle = color; c.lineWidth = w; c.setLineDash(dash); c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.stroke(); c.setLineDash([]); }
function arrow(c, x0, y0, x1, y1, color, w = 2, dash = []) {
  const len = Math.hypot(x1 - x0, y1 - y0); if (len < 3) return;
  line(c, [[x0, y0], [x1, y1]], color, w, dash);
  const a = Math.atan2(y1 - y0, x1 - x0), s = Math.min(8, len);
  c.fillStyle = color; c.beginPath(); c.moveTo(x1, y1);
  c.lineTo(x1 - s * Math.cos(a - 0.45), y1 - s * Math.sin(a - 0.45)); c.lineTo(x1 - s * Math.cos(a + 0.45), y1 - s * Math.sin(a + 0.45)); c.fill();
}
/* sequential 0..1 (dark -> blue) and diverging -1..1 (blue - dark - orange) */
const mix = (a, b, t) => `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], t))).join(",")})`;
const seq = (t) => mix([20, 27, 36], [110, 168, 254], clamp(t, 0, 1));
const div = (t) => mix([20, 27, 36], t < 0 ? [110, 168, 254] : [240, 163, 107], clamp(Math.abs(t), 0, 1));
const inkOn = (t) => (t > 0.55 ? "#06121f" : COL.text);

/* ---------- path length: RNN vs attention ---------- */
(function pathDemo() {
  if (!$("pathRnn")) return;
  const H = 150, a = setupCanvas($("pathRnn"), PW, H), b = setupCanvas($("pathAttn"), PW, H), n = 10;
  const X = (i) => 27 + i * 34, y = 105;
  const d = slider("pathD", (v) => v, draw);
  function nodes(c, lit) {
    range(n).forEach((i) => { disc(c, X(i), y, 11, lit(i) ? COL.blue : COL.card); ring(c, X(i), y, 11, lit(i) ? COL.blue : COL.grid, 1.5); text(c, i + 1, X(i), y + 4, lit(i) ? "#06121f" : COL.dim, "center"); });
  }
  function draw() {
    const k = d(); a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L(`RNN: ${k} hop${k > 1 ? "s" : ""}, one after another`, `RNN：依序經過 ${k} 步`), 12, 22, COL.text);
    range(n - 1).forEach((i) => arrow(a, X(i) + 12, y, X(i + 1) - 12, y, i < k ? COL.orange : COL.grid, i < k ? 3 : 1.5));
    nodes(a, (i) => i <= k);
    text(b, L("Attention: always 1 hop", "注意力：永遠只要 1 步"), 12, 22, COL.text);
    const h = 25 + k * 5;
    b.strokeStyle = COL.green; b.lineWidth = 3; b.beginPath(); b.moveTo(X(0), y - 13); b.quadraticCurveTo((X(0) + X(k)) / 2, y - 13 - h * 1.5, X(k), y - 13); b.stroke();
    nodes(b, (i) => i === 0 || i === k);
    put("pathHops", k); put("pathKeep", pct(0.8 ** k));
  }
  redraw(draw);
})();

/* ---------- positional encoding ---------- */
(function peDemo() {
  if (!$("peMap")) return;
  const H = 290, a = setupCanvas($("peMap"), PW, H), b = setupCanvas($("peSim"), PW, H), N = 64;
  const pos = slider("pePos", (v) => v, draw), dim = slider("peDim", (v) => v, draw);
  const pe = (p, d) => range(d).map((j) => { const w = p / 10000 ** ((j - (j % 2)) / d); return j % 2 ? Math.cos(w) : Math.sin(w); });
  onDrag($("peMap"), PW, H, (x, y) => { $("pePos").value = clamp(Math.floor((y - 28) / 3.7), 0, N - 1); $("pePos").dispatchEvent(new Event("input")); });
  function draw() {
    const d = dim(), p = pos(), M = range(N).map((q) => pe(q, d)), x0 = 36, y0 = 28, ch = 3.7, cw = 312 / d;
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("Each row is one position's code", "每一列是一個位置的編碼"), 12, 18, COL.text);
    M.forEach((r, q) => r.forEach((v, j) => { a.fillStyle = div(v); a.fillRect(x0 + j * cw, y0 + q * ch, cw + 0.5, ch + 0.5); }));
    a.strokeStyle = "#fff"; a.lineWidth = 1.5; a.strokeRect(x0 - 1, y0 + p * ch - 1, 314, ch + 2);
    [0, 20, 40, 60].forEach((q) => text(a, q, x0 - 6, y0 + q * ch + 7, COL.dim, "right"));
    text(a, L("dimension → (fast waves left, slow waves right)", "維度 →（左側高頻，右側低頻）"), x0, H - 8);
    text(b, L(`Similarity of position ${p} to every other`, `位置 ${p} 與其他位置的相似度`), 12, 18, COL.text);
    const X = (q) => 40 + q * 4.85, Y = (v) => 235 - v * 185;
    [0, 0.5, 1].forEach((v) => { line(b, [[X(0), Y(v)], [X(63), Y(v)]], COL.grid, 1); text(b, v, 32, Y(v) + 4, COL.dim, "right"); });
    line(b, [[X(p), Y(1)], [X(p), 262]], COL.orange, 1.5, [4, 4]);
    line(b, M.map((r, q) => [X(q), Y(dot(r, M[p]) / (d / 2))]), COL.green, 2.5);
    disc(b, X(p), Y(1), 5, COL.orange);
    text(b, L("position →", "位置 →"), X(0), H - 8);
  }
  redraw(draw);
})();

/* ---------- walk through one (pre-norm) encoder layer, really computed ---------- */
(function layerDemo() {
  if (!$("layVal")) return;
  const H = 230, a = setupCanvas($("layVal"), PW, H), b = setupCanvas($("layDelta"), PW, H), n = 5, d = 8;
  const r = rng(11), mat = (h, w, s) => range(h).map(() => range(w).map(() => gauss(r) * s));
  const mul = (A, B) => A.map((row) => B[0].map((_, j) => row.reduce((t, v, i) => t + v * B[i][j], 0)));
  const add = (A, B) => A.map((row, i) => row.map((v, j) => v + B[i][j]));
  const ln = (A) => A.map((row) => { const m = sum(row) / d, s = Math.sqrt(sum(row.map((v) => (v - m) ** 2)) / d) + 1e-6; return row.map((v) => (v - m) / s); });
  const X0 = mat(n, d, 0.8), Wq = mat(d, d, 0.25), Wk = mat(d, d, 0.25), Wv = mat(d, d, 0.45), W1 = mat(d, 16, 0.4), W2 = mat(16, d, 0.3), bump = mat(1, d, 1.2)[0];
  const attn = (x) => { const q = mul(x, Wq), k = mul(x, Wk), v = mul(x, Wv); return mul(q.map((qi) => softmax(k.map((kj) => dot(qi, kj) / Math.sqrt(d)))), v); };
  const ffn = (x) => mul(mul(x, W1).map((row) => row.map((v) => Math.max(0, v))), W2);
  const poke = (A, t) => A.map((row, i) => (i === t ? row.map((v, j) => v + bump[j]) : row));
  function run(at, t) {
    const x = at === "in" ? poke(X0, t) : X0, n1 = ln(x), at1 = attn(n1);
    let h = add(x, at1); if (at === "ffn") h = poke(h, t);
    const n2 = ln(h), f = ffn(n2);
    return [x, n1, at1, h, n2, f, add(h, f)];
  }
  const NOTE = [
    ["Input X: one row per token, one column per feature.", "輸入 X：每列一個 token，每欄一個特徵。"],
    ["LayerNorm rescales each row on its own. No mixing between tokens.", "LayerNorm 各自縮放每一列，token 之間不混合。"],
    ["Attention output: every row is a weighted blend of all rows. This is the only step where tokens talk.", "注意力輸出：每一列都是所有列的加權混合。這是 token 之間唯一會交流的步驟。"],
    ["Residual add: the original row is kept and the attention output is added on top.", "殘差相加：保留原本那一列，再加上注意力輸出。"],
    ["Second LayerNorm, again row by row.", "第二次 LayerNorm，同樣逐列進行。"],
    ["FFN output: the same small MLP is applied to each row separately.", "FFN 輸出：同一個小型 MLP 分別套用在每一列。"],
    ["Layer output: second residual add. Same shape as the input, so layers can be stacked.", "層的輸出：第二次殘差相加。形狀與輸入相同，因此可以堆疊多層。"],
  ];
  const stage = choice("layStage", draw), at = choice("layAt", draw), tok = slider("layTok", (v) => v, draw);
  function grid(c, M, color, title, hl) {
    c.clearRect(0, 0, PW, H); text(c, title, 12, 20, COL.text);
    M.forEach((row, i) => {
      text(c, L("tok ", "tok ") + (i + 1), 52, 56 + i * 34, i === hl ? COL.yellow : COL.dim, "right");
      row.forEach((v, j) => { c.fillStyle = color(v); c.fillRect(62 + j * 35, 36 + i * 34, 33, 32); });
    });
  }
  function draw() {
    const s = +stage(), t = tok() - 1, base = run("none", 0)[s], alt = run(at(), t)[s];
    const D = alt.map((row, i) => row.map((v, j) => Math.abs(v - base[i][j]))), mx = Math.max(1e-9, ...D.flat());
    grid(a, base, (v) => div(v / 2), L("Values at this step", "此步驟的數值"), -1);
    grid(b, D, (v) => mix([20, 27, 36], [240, 198, 116], Math.sqrt(v / mx) * (mx > 1e-6 ? 1 : 0)), L("What changed after the poke", "擾動後改變的部分"), t);
    const cnt = D.filter((row) => Math.max(...row) > 1e-6).length;
    $("layNote").innerHTML = `${L(...NOTE[s])} <b>${L(`Rows changed by the poke: ${cnt} of ${n}.`, `受擾動影響的列：${cnt} / ${n}。`)}</b>`;
  }
  redraw(draw);
})();

/* ---------- quadratic cost ---------- */
(function costDemo() {
  if (!$("costPlot")) return;
  const H = 280, a = setupCanvas($("costPlot"), PW, H), b = setupCanvas($("costSq"), PW, H), K = 4;
  const nOf = () => Math.round(10 ** lg()), lg = slider("costN", (v) => Math.round(10 ** v).toLocaleString("en-US"), draw);
  document.querySelectorAll("#costPre button").forEach((btn) => btn.addEventListener("click", () => { $("costN").value = Math.log10(+btn.dataset.v); $("costN").dispatchEvent(new Event("input")); }));
  const big = (v) => (v >= 1e9 ? (v / 1e9).toFixed(2) + L(" billion", "e9") : v >= 1e6 ? (v / 1e6).toFixed(1) + L(" million", "e6") : Math.round(v).toLocaleString("en-US"));
  function draw() {
    const n = nOf(); a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    const X = (v) => 48 + ((Math.log10(v) - 2) / 2.7) * 296, Y = (v) => 244 - ((Math.log10(v) - 2) / 8) * 208;
    text(a, L("Query-key pairs (log-log)", "query-key 配對數（雙對數）"), 12, 18, COL.text);
    [2, 4, 6, 8, 10].forEach((e) => { line(a, [[48, Y(10 ** e)], [344, Y(10 ** e)]], COL.grid, 1); text(a, "1e" + e, 42, Y(10 ** e) + 4, COL.dim, "right"); });
    [100, 1000, 10000].forEach((v) => text(a, v.toLocaleString("en-US"), X(v), 262, COL.dim, "center"));
    text(a, L("tokens n", "token 數 n"), 344, 276, COL.dim, "right");
    const xs = range(28).map((i) => 10 ** (2 + i * 0.1));
    line(a, xs.map((v) => [X(v), Y(v * v)]), COL.red, 2.5); line(a, xs.map((v) => [X(v), Y(v * K)]), COL.green, 2.5);
    text(a, "n²", X(12000), Y(12000 ** 2) - 10, COL.red, "right"); text(a, "4n", X(12000), Y(12000 * K) - 9, COL.green, "right");
    disc(a, X(n), Y(n * n), 5, COL.red); disc(a, X(n), Y(n * K), 5, COL.green);
    text(b, L("Attention matrix, drawn to scale", "注意力矩陣（依比例繪製）"), 12, 18, COL.text);
    const s = Math.max(1.5, (n / 40000) * 240);
    b.fillStyle = "rgba(244,112,103,.4)"; b.fillRect(20, 268 - s, s, s); b.strokeStyle = COL.red; b.lineWidth = 1; b.strokeRect(20, 268 - s, s, s);
    b.fillStyle = COL.green; b.fillRect(300, 268 - s, 1.5, s);
    text(b, "n × 4", 301, Math.max(36, 262 - s), COL.green, "center");
    if (s > 60) text(b, "n × n", 20 + s / 2, 268 - s / 2, COL.text, "center");
    put("costPairs", big(n * n)); put("costDef", big(n * K));
    const mb = (n * n * 2) / 1e6; put("costMem", mb >= 1000 ? (mb / 1000).toFixed(2) + " GB" : mb.toFixed(mb < 10 ? 2 : 0) + " MB");
  }
  redraw(draw);
})();

/* ---------- Q, K, V by hand ---------- */
const TOK = ["The", "cat", "sat", "because", "it", "was", "tired"];
const TCOL = [COL.dim, COL.orange, COL.blue, "#6b7a90", COL.green, COL.purple, COL.yellow];
function heat(c, A, x0, y0, s, sel, opts = {}) {
  A.forEach((row, i) => row.forEach((v, j) => {
    c.fillStyle = opts.color ? opts.color(v, i, j) : seq(v); c.fillRect(x0 + j * s, y0 + i * s, s - 1.5, s - 1.5);
    if (opts.label) { const t = opts.label(v, i, j); if (t) text(c, t, x0 + (j + 0.5) * s - 1, y0 + (i + 0.5) * s + 3, inkOn(v), "center", FONT.replace("12px", "10px")); }
  }));
  if (sel >= 0) { c.strokeStyle = COL.yellow; c.lineWidth = 2; c.strokeRect(x0 - 2, y0 + sel * s - 2, A[0].length * s + 2, s + 2); }
}
(function qkvDemo() {
  if (!$("qkvBars")) return;
  const H = 320, a = setupCanvas($("qkvBars"), PW, H), b = setupCanvas($("qkvMap"), PW, H);
  const K = [[0, 0, 0, 1], [3, 0, 1, 0], [0, 3, 0, 0], [0, 0, 0, 2], [1, 0, 0, 1], [0, 1, 0, 1], [0, 0, 3, 0]];
  const Q = [[2, 0, 0, 0], [1, 1, 2, 0], [2, 1, 0, 0], [0, 1, 1, 0], [3, 0, 1, 0], [1, 0, 2, 0], [2, 0, 1, 0]];
  const S = Q.map((q) => K.map((k) => dot(q, k))), A = S.map((r) => softmax(r.map((v) => v / 2)));
  fillButtons("qkvTok", TOK, 4);
  const sel = choice("qkvTok", draw);
  onDrag($("qkvMap"), PW, H, (x, y) => { const i = Math.floor((y - 52) / 36); if (i >= 0 && i < 7) { sel.set(String(i)); draw(); } });
  function draw() {
    const i = +sel(); a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L(`“${TOK[i]}” asks every key:  q = [${Q[i]}]`, `「${TOK[i]}」詢問每個 key：q = [${Q[i]}]`), 12, 18, COL.text);
    ["key", "q·k", "÷√4", "softmax"].forEach((h, k) => text(a, h, [12, 96, 138, 180][k], 40));
    TOK.forEach((t, j) => {
      const y = 62 + j * 28;
      text(a, t, 12, y, TCOL[j]); text(a, S[i][j], 96, y, COL.text); text(a, (S[i][j] / 2).toFixed(1), 138, y, COL.text);
      a.fillStyle = COL.card; a.fillRect(180, y - 12, 125, 16); a.fillStyle = TCOL[j]; a.fillRect(180, y - 12, 125 * A[i][j], 16);
      text(a, pct(A[i][j]), 348, y, COL.text, "right");
    });
    text(a, L(`Output for “${TOK[i]}” = values mixed in this ratio:`, `「${TOK[i]}」的輸出 = 依此比例混合的 values：`), 12, 274, COL.text);
    let x = 12; A[i].forEach((w, j) => { a.fillStyle = TCOL[j]; a.fillRect(x, 284, w * 336, 22); if (w > 0.15) text(a, TOK[j], x + (w * 336) / 2, 299, "#06121f", "center"); x += w * 336; });
    text(b, L("All queries at once: the attention map", "所有 query 一起看：注意力圖"), 12, 18, COL.text);
    TOK.forEach((t, j) => { text(b, t.slice(0, 5), 92 + j * 36, 44, COL.dim, "center", FONT.replace("12px", "10px")); text(b, t, 68, 52 + j * 36 + 22, j === i ? COL.yellow : COL.dim, "right"); });
    heat(b, A, 75, 52, 36, i, { label: (v) => (v >= 0.05 ? v.toFixed(2) : "") });
  }
  redraw(draw);
})();

/* ---------- why divide by sqrt(d_k) ---------- */
(function scaleDemo() {
  if (!$("sclRaw")) return;
  const H = 210, a = setupCanvas($("sclRaw"), PW, H), b = setupCanvas($("sclFix"), PW, H), r = rng(5), M = 8;
  const q = range(1024).map(() => gauss(r)), ks = range(M).map(() => range(1024).map(() => gauss(r)));
  const dk = slider("sclD", (v) => 2 ** v, draw);
  function bars(c, w, title, color) {
    c.clearRect(0, 0, PW, H); text(c, title, 12, 20, COL.text);
    w.forEach((v, i) => { c.fillStyle = COL.card; c.fillRect(20 + i * 41, 48, 32, 130); c.fillStyle = color; c.fillRect(20 + i * 41, 178 - v * 130, 32, v * 130); text(c, pct(v), 36 + i * 41, 42, COL.dim, "center", FONT.replace("12px", "10px")); text(c, "k" + (i + 1), 36 + i * 41, 196, COL.dim, "center"); });
  }
  function draw() {
    const d = 2 ** dk(), s = ks.map((k) => { let t = 0; for (let i = 0; i < d; i++) t += k[i] * q[i]; return t; });
    const w1 = softmax(s), w2 = softmax(s.map((v) => v / Math.sqrt(d))), g = (w) => Math.max(...w.map((p) => p * (1 - p))).toFixed(3);
    bars(a, w1, L("softmax(q·k), not scaled", "softmax(q·k)，未縮放"), COL.red); bars(b, w2, L("softmax(q·k / √dₖ)", "softmax(q·k / √dₖ)"), COL.green);
    put("sclStd", Math.sqrt(d).toFixed(1)); put("sclG1", g(w1)); put("sclG2", g(w2));
  }
  redraw(draw);
})();

/* ---------- multi-head ---------- */
(function headDemo() {
  if (!$("head0")) return;
  const S = 170, cs = range(4).map((i) => setupCanvas($("head" + i), S, 196));
  const score = [
    (i, j) => (j === Math.max(0, i - 1) ? 4 : 0),
    (i, j) => ({ 4: 1, 6: 1 }[i] === j ? 4 : i === j ? 2 : 0),
    (i, j) => (j === 2 || j === 5 ? 3 : 0),
    (i, j) => -Math.abs(i - j) * 1.1,
  ].map((f) => range(7).map((i) => softmax(range(7).map((j) => f(i, j)))));
  const names = [["Previous word", "前一個字"], ["What does it refer to?", "指的是誰？"], ["Verbs", "動詞"], ["Neighbourhood", "鄰近的字"]];
  fillButtons("headTok", TOK, 4);
  const sel = choice("headTok", draw);
  function draw() {
    const i = +sel();
    cs.forEach((c, h) => {
      c.clearRect(0, 0, S, 196); text(c, L(...names[h]), 8, 16, COL.text);
      heat(c, score[h], 8, 26, 22, i);
      const row = score[h][i], top = row.indexOf(Math.max(...row));
      text(c, `${TOK[i]} → ${TOK[top]} ${pct(row[top])}`, 8, 192, COL.yellow, "left", FONT.replace("12px", "11px"));
    });
  }
  redraw(draw);
})();

/* ---------- causal mask ---------- */
(function maskDemo() {
  if (!$("mskScore")) return;
  const H = 300, a = setupCanvas($("mskScore"), PW, H), b = setupCanvas($("mskW"), PW, H), r = rng(21), n = 6, W = TOK.slice(0, n);
  const S = range(n).map(() => range(n).map(() => +(gauss(r) * 1.1).toFixed(1)));
  const pos = slider("mskPos", (v) => `${v} (${TOK[v - 1]})`, draw), on = $("mskOn"); on.addEventListener("input", draw);
  function frame(c, title, i) {
    c.clearRect(0, 0, PW, H); text(c, title, 12, 18, COL.text);
    W.forEach((t, j) => { text(c, t.slice(0, 5), 95 + j * 41, 44, COL.dim, "center", FONT.replace("12px", "10px")); text(c, t, 68, 76 + j * 41, j === i ? COL.yellow : COL.dim, "right"); });
  }
  function draw() {
    const i = pos() - 1, m = on.checked, A = S.map((row, y) => softmax(row.map((v, x) => (m && x > y ? -1e9 : v))));
    const lab = (f) => (v, y, x) => f(v, y, x);
    frame(a, L("Scores before softmax", "softmax 之前的分數"), i);
    heat(a, S, 75, 52, 41, i, { color: (v, y, x) => (m && x > y ? "#0f141b" : div(v / 2.5)), label: () => "" });
    S.forEach((row, y) => row.forEach((v, x) => text(a, m && x > y ? "−∞" : v.toFixed(1), 95 + x * 41, 76 + y * 41, m && x > y ? COL.red : COL.text, "center", FONT.replace("12px", "11px"))));
    frame(b, L("Weights after softmax", "softmax 之後的權重"), i);
    heat(b, A, 75, 52, 41, i, { color: (v, y, x) => (x > y ? mix([20, 27, 36], [244, 112, 103], v) : seq(v)), label: lab((v, y, x) => (m && x > y ? "0" : v.toFixed(2))) });
    const leak = sum(A[i].slice(i + 1));
    $("mskOut").innerHTML = i === n - 1
      ? L(`“${W[i]}” is the last token, so there is no future to hide.`, `「${W[i]}」是最後一個 token，沒有未來需要遮蔽。`)
      : L(`While predicting what follows “${W[i]}”, <b>${pct(leak)}</b> of its attention lands on words it should not have seen yet.`, `在預測「${W[i]}」的下一個字時，有 <b>${pct(leak)}</b> 的注意力落在它還不該看到的字上。`);
  }
  redraw(draw);
})();

/* ---------- deformable sampling + bilinear read ---------- */
(function deformDemo() {
  if (!$("defMap")) return;
  const H = 330, a = setupCanvas($("defMap"), PW, H), b = setupCanvas($("defZoom"), PW, H), N = 10, S = 28, x0 = 40, y0 = 34;
  const blobs = [[2.6, 2.8], [7.3, 6.7]];
  const F = range(N).map((y) => range(N).map((x) => +Math.min(1, 0.04 + sum(blobs.map(([bx, by]) => Math.exp(-((x + 0.5 - bx) ** 2 + (y + 0.5 - by) ** 2) / 2.2)))).toFixed(2)));
  let ref = [5.0, 4.6];
  const K = slider("defK", (v) => v, draw), tr = slider("defT", (v) => v + "%", draw);
  onDrag($("defMap"), PW, H, (x, y) => { ref = [clamp((x - x0) / S, 0.5, N - 0.5), clamp((y - y0) / S, 0.5, N - 0.5)]; draw(); });
  const cell = (y, x) => F[clamp(y, 0, N - 1)][clamp(x, 0, N - 1)];
  /* feature values live at cell centres, so subtract 0.5 before splitting into integer + fraction */
  function bil([x, y]) {
    const gx = x - 0.5, gy = y - 0.5, ix = Math.floor(gx), iy = Math.floor(gy), fx = gx - ix, fy = gy - iy;
    const n4 = [[iy, ix, (1 - fx) * (1 - fy)], [iy, ix + 1, fx * (1 - fy)], [iy + 1, ix, (1 - fx) * fy], [iy + 1, ix + 1, fx * fy]];
    return { n4, fx, fy, v: sum(n4.map(([r, c, w]) => cell(r, c) * w)) };
  }
  function draw() {
    const k = K(), t = tr() / 100, obj = blobs.slice().sort((p, q) => Math.hypot(p[0] - ref[0], p[1] - ref[1]) - Math.hypot(q[0] - ref[0], q[1] - ref[1]))[0];
    const raw = range(k).map((j) => 1 + 0.7 * Math.sin(j * 2.4 + 1)), A = raw.map((v) => v / sum(raw));
    const P = range(k).map((j) => { const an = (j / k) * 2 * Math.PI + 0.5; return [clamp(lerp(ref[0] + 1.3 * Math.cos(an), obj[0] + 0.8 * Math.cos(an), t), 0.1, N - 0.1), clamp(lerp(ref[1] + 1.3 * Math.sin(an), obj[1] + 0.8 * Math.sin(an), t), 0.1, N - 0.1)]; });
    const j0 = A.indexOf(Math.max(...A)), px = ([x, y]) => [x0 + x * S, y0 + y * S];
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("Feature map x (drag the reference point)", "特徵圖 x（拖曳參考點）"), 12, 20, COL.text);
    F.forEach((row, y) => row.forEach((v, x) => { a.fillStyle = seq(v * 0.75); a.fillRect(x0 + x * S, y0 + y * S, S - 1, S - 1); }));
    P.forEach((p, j) => { line(a, [px(ref), px(p)], "rgba(126,231,199,.7)", 1.5, [4, 3]); disc(a, ...px(p), 3 + 14 * A[j], COL.green); });
    ring(a, ...px(P[j0]), 7 + 14 * A[j0], COL.yellow, 2); disc(a, ...px(ref), 7, COL.orange); ring(a, ...px(ref), 7, "#fff", 1.5);
    const z = bil(P[j0]), s = 110, zx = 70, zy = 46;
    text(b, L("Zoom on the yellow-ringed sample", "放大黃色圈選的取樣點"), 12, 20, COL.text);
    const pos = [[0, 0], [1, 0], [0, 1], [1, 1]];
    z.n4.forEach(([r, c, w], i) => { const [cx, cy] = pos[i], v = cell(r, c); b.fillStyle = seq(v * 0.75); b.fillRect(zx + cx * s, zy + cy * s, s - 2, s - 2); text(b, `x = ${v.toFixed(2)}`, zx + cx * s + (cx ? s - 10 : 8), zy + cy * s + (cy ? s - 26 : 18), inkOn(v * 0.75), cx ? "right" : "left"); text(b, `w = ${w.toFixed(2)}`, zx + cx * s + (cx ? s - 10 : 8), zy + cy * s + (cy ? s - 10 : 34), inkOn(v * 0.75), cx ? "right" : "left"); });
    const cx = zx + s / 2 + z.fx * s, cy = zy + s / 2 + z.fy * s;
    pos.forEach(([u, v]) => line(b, [[cx, cy], [zx + (u + 0.5) * s, zy + (v + 0.5) * s]], "rgba(240,198,116,.55)", 1.5, [3, 3]));
    pos.forEach(([u, v]) => disc(b, zx + (u + 0.5) * s, zy + (v + 0.5) * s, 3, "#fff"));
    disc(b, cx, cy, 7, COL.green); ring(b, cx, cy, 10, COL.yellow, 2);
    text(b, L("closer centre → larger w; the four w sum to 1", "越近的中心 → w 越大；四個 w 總和為 1"), PW / 2, 292, COL.dim, "center");
    text(b, `x(p+Δp) = Σ w·x = ${z.v.toFixed(2)}`, PW / 2, 314, COL.yellow, "center");
    put("defOut", sum(P.map((p, j) => A[j] * bil(p).v)).toFixed(2)); put("defCnt", `${k} / ${N * N}`);
  }
  redraw(draw);
})();

/* ---------- who does one query look at? ---------- */
(function patDemo() {
  if (!$("patGrid")) return;
  const H = 320, a = setupCanvas($("patGrid"), PW, H), b = setupCanvas($("patCost"), PW, H), N = 16, S = 17.5, x0 = 40, y0 = 32, R = 4;
  let q = [6, 7]; const mode = choice("patMode", draw);
  onDrag($("patGrid"), PW, H, (x, y) => { q = [clamp(Math.floor((x - x0) / S), 0, N - 1), clamp(Math.floor((y - y0) / S), 0, N - 1)]; draw(); });
  const OFF = [[-2.2, -1.4], [2.6, -0.7], [1.2, 2.5], [-1.6, 1.8]];
  const NOTE = {
    full: ["Every query reads every token. Nothing is missed, but cost grows with n².", "每個 query 讀取所有 token。不會遺漏，但成本隨 n² 成長。"],
    win: ["The query sees only its own window. Neighbours just across a border are invisible.", "query 只看得到自己的視窗，邊界另一側的鄰居完全看不到。"],
    shift: ["The next layer shifts the windows by half a window, so tokens that were separated now meet.", "下一層把視窗平移半格，原本被隔開的 token 就能相遇。"],
    def: ["The query picks 4 locations itself. They can be far apart and need not sit on grid centres.", "query 自己挑選 4 個位置，可以相距很遠，也不必落在網格中心。"],
  };
  function draw() {
    const m = mode(), sh = m === "shift" ? R / 2 : 0, w = (v) => Math.floor((v + sh) / R);
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("One query (orange) and what it reads", "一個 query（橘色）與它讀取的位置"), 12, 20, COL.text);
    let cnt = 0;
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
      const on = m === "full" || ((m === "win" || m === "shift") && w(x) === w(q[0]) && w(y) === w(q[1])); if (on) cnt++;
      a.fillStyle = on ? "rgba(110,168,254,.65)" : COL.card; a.fillRect(x0 + x * S, y0 + y * S, S - 1, S - 1);
    }
    if (m === "win" || m === "shift") for (let k = sh ? R - sh : 0; k <= N; k += R) { line(a, [[x0 + k * S, y0], [x0 + k * S, y0 + N * S]], COL.yellow, 1.5); line(a, [[x0, y0 + k * S], [x0 + N * S, y0 + k * S]], COL.yellow, 1.5); }
    const c = [x0 + (q[0] + 0.5) * S, y0 + (q[1] + 0.5) * S];
    if (m === "def") { cnt = 4; OFF.forEach(([dx, dy]) => { const p = [clamp(c[0] + dx * S, x0 + 4, x0 + N * S - 4), clamp(c[1] + dy * S, y0 + 4, y0 + N * S - 4)]; line(a, [c, p], COL.green, 1.5, [4, 3]); disc(a, ...p, 5, COL.green); }); }
    a.fillStyle = COL.orange; a.fillRect(c[0] - S / 2, c[1] - S / 2, S - 1, S - 1);
    text(b, L("Reads per query on a real camera image", "真實相機影像上每個 query 的讀取數"), 12, 20, COL.text);
    text(b, L("1600×900 at stride 16 → 5,600 tokens (log scale)", "1600×900、stride 16 → 5,600 個 token（對數）"), 12, 40);
    [["full", L("Global", "全域"), 5600, COL.red], ["win", L("Window 7×7 (Swin)", "視窗 7×7（Swin）"), 49, COL.blue], ["def", L("Deformable, K = 4", "Deformable，K = 4"), 4, COL.green]].forEach(([id, name, v, col], i) => {
      const y = 80 + i * 74, on = id === m || (id === "win" && m === "shift");
      text(b, name, 14, y, on ? "#fff" : COL.dim); b.fillStyle = COL.card; b.fillRect(14, y + 9, 270, 24);
      b.globalAlpha = on ? 1 : 0.35; b.fillStyle = col; b.fillRect(14, y + 9, (Math.log10(v) / 4) * 270, 24); b.globalAlpha = 1;
      text(b, v.toLocaleString("en-US"), 346, y + 26, COL.text, "right");
    });
    $("patNote").innerHTML = `${L(...NOTE[m])} <b>${L(`Reads here: ${cnt} of ${N * N}.`, `此處讀取：${cnt} / ${N * N}。`)}</b>`;
  }
  redraw(draw);
})();

/* ---------- spatial cross-attention: real pinhole projection into 6 cameras ---------- */
(function scaDemo() {
  if (!$("scaBev")) return;
  const H = 366, a = setupCanvas($("scaBev"), PW, H), b = setupCanvas($("scaCam"), PW, H);
  const IW = 1600, IH = 900, rad = Math.PI / 180, R = 40, Zs = [0, 1, 2, 3], ZC = [COL.red, COL.orange, COL.yellow, COL.green];
  /* ego frame: x forward, y left, z up. Yaws and FOVs approximate the nuScenes rig */
  const CAM = [["Front", "前", 0, 70], ["Back", "後", 180, 110], ["Front-left", "左前", 55, 70], ["Front-right", "右前", -55, 70], ["Back-left", "左後", 110, 70], ["Back-right", "右後", -110, 70]]
    .map(([en, zh, yaw, fov]) => ({ en, zh, yaw: yaw * rad, half: (fov / 2) * rad, f: IW / 2 / Math.tan((fov / 2) * rad) }));
  const CARS = [[15, 0], [18, 9.2], [-16, -3], [3, -11]];
  let p = CARS[1].slice();
  function project(cam, [x, y, z]) {
    const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), dx = x - 0.8 * c, dy = y - 0.8 * s, depth = dx * c + dy * s;
    if (depth < 0.5) return null;
    return [IW / 2 + (cam.f * (dx * s - dy * c)) / depth, IH / 2 - (cam.f * (z - 1.5)) / depth, depth];
  }
  const inside = (u) => u && u[0] >= 0 && u[0] <= IW && u[1] >= 0 && u[1] <= IH;
  const k = 330 / (2 * R), px = (x, y) => [PW / 2 - y * k, 196 - x * k];
  const pre = $("scaPre");
  pre.querySelectorAll("button").forEach((btn) => btn.addEventListener("click", () => { p = btn.dataset.v.split(",").map(Number); draw(); }));
  onDrag($("scaBev"), PW, H, (x, y) => { p = [clamp((196 - y) / k, -R, R), clamp((PW / 2 - x) / k, -R, R)]; draw(); });
  function draw() {
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    const pts = CAM.map((c) => Zs.map((z) => project(c, [p[0], p[1], z]))), hit = pts.map((r) => r.some(inside));
    text(a, L("BEV grid from above (click a cell)", "由上往下看的 BEV 網格（點選單元）"), 12, 20, COL.text);
    a.save(); a.beginPath(); a.rect(15, 31, 330, 330); a.clip();
    a.fillStyle = "#11161d"; a.fillRect(15, 31, 330, 330);
    for (let g = -R; g <= R; g += 5) { line(a, [px(g, -R), px(g, R)], "#1d2530", 1); line(a, [px(-R, g), px(R, g)], "#1d2530", 1); }
    CAM.forEach((c, i) => {
      const o = px(0.8 * Math.cos(c.yaw), 0.8 * Math.sin(c.yaw)), e = (d) => px(90 * Math.cos(c.yaw + d), 90 * Math.sin(c.yaw + d));
      a.fillStyle = hit[i] ? "rgba(110,168,254,.22)" : "rgba(154,167,180,.05)"; a.beginPath(); a.moveTo(...o); a.lineTo(...e(-c.half)); a.lineTo(...e(c.half)); a.fill();
      if (hit[i]) line(a, [e(-c.half), o, e(c.half)], "rgba(110,168,254,.6)", 1);
    });
    CARS.forEach(([x, y]) => { const [u, v] = px(x, y); a.fillStyle = COL.purple; a.fillRect(u - 4, v - 9, 8, 18); });
    a.fillStyle = "#fff"; a.fillRect(PW / 2 - 4, 187, 8, 18);
    const [u, v] = px(...p); a.strokeStyle = COL.yellow; a.lineWidth = 2.5; a.strokeRect(u - 7, v - 7, 14, 14); a.restore();
    text(b, L("The same cell's pillar, seen by each camera", "同一單元的柱體在各相機中的位置"), 12, 20, COL.text);
    const w = 168, h = 94.5;
    CAM.forEach((c, i) => {
      const ox = 8 + (i % 2) * 176, oy = 42 + Math.floor(i / 2) * 112, s = w / IW, P = (q) => [ox + q[0] * s, oy + q[1] * s];
      text(b, L(c.en, c.zh) + (hit[i] ? L("  ✓ hit", "  ✓ 命中") : ""), ox, oy - 5, hit[i] ? COL.blue : COL.dim, "left", FONT.replace("12px", "11px"));
      b.save(); b.beginPath(); b.rect(ox, oy, w, h); b.clip();
      b.fillStyle = "#1a2430"; b.fillRect(ox, oy, w, h / 2); b.fillStyle = "#12171e"; b.fillRect(ox, oy + h / 2, w, h / 2);
      CARS.forEach(([x, y]) => {
        const q = [-2.2, 2.2].flatMap((dx) => [-0.95, 0.95].flatMap((dy) => [0, 1.6].map((z) => project(c, [x + dx, y + dy, z])))); if (q.some((t) => !t)) return;
        for (let m = 0; m < 8; m++) [1, 2, 4].forEach((bit) => { if (!(m & bit)) line(b, [P(q[m]), P(q[m | bit])], COL.purple, 1); });
      });
      const col = pts[i].filter(Boolean); if (col.length > 1) line(b, col.map(P), "rgba(255,255,255,.5)", 1);
      pts[i].forEach((q, j) => { if (!inside(q)) return; const [x, y] = P(q); [[-5, -2], [5, -3], [3, 4], [-4, 4]].forEach(([dx, dy]) => disc(b, x + dx, y + dy, 1, "#fff")); disc(b, x, y, 2.8, ZC[j]); });
      b.restore();
      b.strokeStyle = hit[i] ? COL.blue : COL.grid; b.lineWidth = hit[i] ? 2 : 1; b.strokeRect(ox, oy, w, h);
      if (!hit[i]) { b.fillStyle = "rgba(11,15,20,.6)"; b.fillRect(ox, oy, w, h); }
    });
    const nh = hit.filter(Boolean).length, np = sum(pts.map((r) => r.filter(inside).length));
    $("scaOut").innerHTML = L(
      `Cell at <b>${p[0].toFixed(1)} m</b> forward, <b>${Math.abs(p[1]).toFixed(1)} m</b> ${p[1] >= 0 ? "left" : "right"} · hit views |V<sub>hit</sub>| = <b>${nh}</b> · projected points inside an image: <b>${np}</b>`,
      `單元位於前方 <b>${p[0].toFixed(1)} m</b>、${p[1] >= 0 ? "左" : "右"}側 <b>${Math.abs(p[1]).toFixed(1)} m</b> · 命中視角 |V<sub>hit</sub>| = <b>${nh}</b> · 落在影像內的投影點：<b>${np}</b>`);
  }
  redraw(draw);
})();

/* ---------- temporal self-attention: ego-motion alignment ---------- */
(function tsaDemo() {
  if (!$("tsaRaw")) return;
  const H = 366, a = setupCanvas($("tsaRaw"), PW, H), b = setupCanvas($("tsaAl"), PW, H), DT = 0.5, CELL = 0.512, R = 24, k = 330 / (2 * R);
  const fwd = slider("tsaF", (v) => v.toFixed(1) + " m", draw), yaw = slider("tsaY", (v) => v + "°", draw), spd = slider("tsaV", (v) => v + " m/s", draw);
  const px = ([x, y]) => [PW / 2 - y * k, 196 - x * k];
  const POLES = [[-14, 7], [-6, 7], [2, 7], [10, 7], [18, 7], [-14, -8], [-4, -8], [6, -8], [16, -8]], CAR = [6, -3], DIR = [1, 0];
  function draw() {
    const th = (yaw() * Math.PI) / 180, d = fwd(), v = spd(), c = Math.cos(th), s = Math.sin(th);
    const cur = ([x, y]) => { const u = x - d; return [c * u + s * y, -s * u + c * y]; }; // previous ego frame -> current ego frame
    const now = [CAR[0] + DIR[0] * v * DT, CAR[1] + DIR[1] * v * DT];
    const panel = (g, title, f) => {
      g.clearRect(0, 0, PW, H); text(g, title, 12, 20, COL.text);
      g.save(); g.beginPath(); g.rect(15, 31, 330, 330); g.clip(); g.fillStyle = "#11161d"; g.fillRect(15, 31, 330, 330);
      for (let q = -20; q <= 20; q += 5) { line(g, [px([q, -R]), px([q, R])], "#1d2530", 1); line(g, [px([-R, q]), px([R, q])], "#1d2530", 1); }
      POLES.forEach((p) => { disc(g, ...px(cur(p)), 5, COL.blue); line(g, [px(f(p)), px(cur(p))], "rgba(244,112,103,.8)", 1.5); ring(g, ...px(f(p)), 8, COL.orange, 2); });
      const A = px(f(CAR)), B = px(cur(now)); g.fillStyle = COL.blue; g.fillRect(B[0] - 6, B[1] - 13, 12, 26); g.strokeStyle = COL.orange; g.lineWidth = 2; g.strokeRect(A[0] - 8, A[1] - 15, 16, 30);
      line(g, [A, B], COL.red, 2);
      g.fillStyle = "#fff"; g.fillRect(PW / 2 - 5, 184, 10, 24); g.restore();
    };
    panel(a, L("Not aligned: Bₜ₋₁ laid directly on Bₜ", "未對齊：Bₜ₋₁ 直接疊在 Bₜ 上"), (p) => p);
    panel(b, L("Aligned: B′ₜ₋₁ on Bₜ", "對齊後：B′ₜ₋₁ 疊在 Bₜ 上"), cur);
    const err = sum(POLES.map((p) => { const q = cur(p); return Math.hypot(q[0] - p[0], q[1] - p[1]); })) / POLES.length;
    put("tsaE", `${err.toFixed(1)} m → 0.0 m`); put("tsaM", L(`${(v * DT).toFixed(1)} m ≈ ${Math.round((v * DT) / CELL)} cells`, `${(v * DT).toFixed(1)} m ≈ ${Math.round((v * DT) / CELL)} 個單元`));
  }
  redraw(draw);
})();

/* ---------- what is carried between frames ---------- */
(function carryDemo() {
  if (!$("carBars")) return;
  const n = slider("carN", (v) => v, draw);
  function draw() {
    const rows = [
      [L("BEV map (one 200×200 grid, reused recurrently)", "BEV 地圖（一張 200×200 網格，遞迴重複使用）"), 40000, COL.red],
      [L(`Image features (${n()} × 6 cameras × 16×44)`, `影像特徵（${n()} × 6 相機 × 16×44）`), n() * 6 * 16 * 44, COL.orange],
      [L(`Object queries (${n()} × 256)`, `Object queries（${n()} × 256）`), n() * 256, COL.green],
    ];
    $("carBars").innerHTML = rows.map(([t, v, c]) => `<div class="barrow"><span>${t}</span><b>${v.toLocaleString("en-US")} · ${((v * 1024) / 1e6).toFixed(v < 9000 ? 1 : 0)} MB</b><div><i style="width:${Math.max(0.4, (v / 40000) * 100)}%;background:${c}"></i></div></div>`).join("");
  }
  redraw(draw);
})();

/* ---------- memory queue ---------- */
(function queueDemo() {
  if (!$("queNow")) return;
  const H = 290, a = setupCanvas($("queNow"), PW, H), b = setupCanvas($("queMem"), PW, H), M = 12, N = 4;
  const FC = [COL.blue, COL.green, COL.orange, COL.purple, COL.yellow, COL.red];
  let t = 1, mem = [], gone = null, timer = 0;
  const K = slider("queK", (v) => v, reset);
  const scores = (f) => { const r = rng(f * 97 + 3); return range(M).map((i) => clamp(([0, 3, 4, 8, 10].includes(i) ? 0.72 : 0.22) + (r() - 0.5) * 0.4, 0.03, 0.98)); };
  const top = (f) => { const s = scores(f); return range(M).sort((x, y) => s[y] - s[x]).slice(0, K()); };
  function reset() { t = 1; mem = []; gone = null; draw(); }
  function next() { mem.unshift({ f: t, ids: top(t) }); gone = mem.length > N ? mem.pop().f : null; t++; draw(); }
  function stop() { clearInterval(timer); timer = 0; label(); }
  const label = () => { $("quePlay").textContent = timer ? L("Pause", "暫停") : L("Play", "播放"); };
  $("queNext").addEventListener("click", () => { stop(); next(); });
  $("queReset").addEventListener("click", () => { stop(); reset(); });
  $("quePlay").addEventListener("click", () => { if (timer) stop(); else { next(); timer = setInterval(next, 1100); label(); } });
  function draw() {
    const s = scores(t), sel = top(t), col = FC[(t - 1) % FC.length]; a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H); label();
    text(a, L(`Frame ${t}: score of each query`, `第 ${t} 幀：每個 query 的分數`), 12, 20, COL.text);
    s.forEach((v, i) => { const x = 16 + i * 28, on = sel.includes(i); a.fillStyle = COL.card; a.fillRect(x, 44, 21, 190); a.fillStyle = on ? col : "#46505e"; a.fillRect(x, 234 - v * 190, 21, v * 190); text(a, "q" + (i + 1), x + 10.5, 252, on ? "#fff" : COL.dim, "center", FONT.replace("12px", "10px")); });
    text(a, L(`Coloured = top ${K()}, pushed into memory next`, `彩色 = 前 ${K()} 名，接著會推入記憶`), 16, 278);
    text(b, L("Memory queue: newest on top", "記憶佇列：最新的在最上面"), 12, 20, COL.text);
    range(N).forEach((i) => {
      const y = 40 + i * 50, e = mem[i]; b.strokeStyle = COL.grid; b.lineWidth = 1; b.strokeRect(84, y, 264, 40);
      text(b, e ? L(`frame ${e.f}`, `第 ${e.f} 幀`) : L("empty", "空"), 76, y + 25, e ? COL.text : COL.dim, "right");
      if (e) e.ids.slice().sort((x, y2) => x - y2).forEach((id, j) => { b.fillStyle = FC[(e.f - 1) % FC.length]; b.fillRect(91 + j * 43, y + 6, 37, 28); text(b, "q" + (id + 1), 109 + j * 43, y + 25, "#06121f", "center"); });
    });
    text(b, gone ? L(`Frame ${gone} was dropped (first in, first out)`, `第 ${gone} 幀已被丟棄（先進先出）`) : L("Nothing dropped yet", "尚未丟棄任何一幀"), 84, 260, gone ? COL.red : COL.dim);
    text(b, L(`Holds ${sum(mem.map((e) => e.ids.length))} of ${N}×${K()} = ${N * K()} queries`, `目前 ${sum(mem.map((e) => e.ids.length))} 個，上限 ${N}×${K()} = ${N * K()}`), 84, 280);
  }
  redraw(draw);
})();

/* ---------- moving objects: rigid warp vs moving the query ---------- */
(function motDemo() {
  if (!$("motBev")) return;
  const H = 366, a = setupCanvas($("motBev"), PW, H), b = setupCanvas($("motObj"), PW, H), k = 330 / 70;
  const v = slider("motV", (x) => x + " m/s", draw), e = slider("motE", (x) => x + " m/s", draw), dt = slider("motT", (x) => x.toFixed(1) + " s", draw), er = slider("motN", (x) => x + "%", draw);
  const px = (x, y) => [PW / 2 - y * k, 31 + (50 - x) * k], P0 = [22, 14], D = [0.5, -0.866];
  const car = (g, [x, y], col, fill) => { const [u, w] = px(x, y); g.save(); g.translate(u, w); g.rotate(Math.atan2(-D[1], D[0])); if (fill) { g.fillStyle = col; g.fillRect(-5, -11, 10, 22); } else { g.strokeStyle = col; g.lineWidth = 2; g.strokeRect(-7, -13, 14, 26); } g.restore(); };
  function base(g, title) {
    g.clearRect(0, 0, PW, H); text(g, title, 12, 20, COL.text); g.fillStyle = "#11161d"; g.fillRect(15, 31, 330, 330);
    for (let q = -20; q <= 50; q += 10) line(g, [px(q, -35), px(q, 35)], "#1d2530", 1); for (let q = -30; q <= 30; q += 10) line(g, [px(-20, q), px(50, q)], "#1d2530", 1);
    const [u, w] = px(0, 0); g.fillStyle = "#fff"; g.fillRect(u - 5, w - 11, 10, 22);
  }
  function draw() {
    const T = dt(), s = v() * T, ali = [P0[0] - e() * T, P0[1]], truth = [ali[0] + D[0] * s, ali[1] + D[1] * s], f = 1 + er() / 100, pred = [ali[0] + D[0] * s * f, ali[1] + D[1] * s * f];
    base(a, L("BEV temporal: warp the whole map", "BEV 時序：整張地圖一起變形")); base(b, L("Object-centric: move each query", "以物體為中心：移動每個 query"));
    a.save(); a.beginPath(); a.rect(15, 31, 330, 330); a.clip();
    for (let i = 0; i <= 10; i++) { a.globalAlpha = 0.1; const q = i / 10; disc(a, ...px(lerp(ali[0], truth[0], q), lerp(ali[1], truth[1], q)), 13, COL.orange); } a.globalAlpha = 1;
    car(a, truth, COL.blue, true); car(a, ali, COL.orange); if (s > 1) line(a, [px(...ali), px(...truth)], COL.red, 2); a.restore();
    b.save(); b.beginPath(); b.rect(15, 31, 330, 330); b.clip();
    car(b, truth, COL.blue, true); ring(b, ...px(...P0), 7, COL.dim, 2, [3, 3]); arrow(b, ...px(...P0), ...px(...ali), COL.yellow); arrow(b, ...px(...ali), ...px(...pred), COL.green);
    car(b, pred, COL.green); b.restore();
    put("motA", s.toFixed(1) + " m"); put("motB", ((s * er()) / 100).toFixed(1) + " m");
  }
  redraw(draw);
})();

/* ---------- motion-aware LayerNorm ---------- */
(function mlnDemo() {
  if (!$("mlnIn")) return;
  const H = 250, a = setupCanvas($("mlnIn"), PW, H), b = setupCanvas($("mlnOut"), PW, H), r = rng(8), d = 8;
  const raw = range(d).map(() => gauss(r)), m = sum(raw) / d, sd = Math.sqrt(sum(raw.map((x) => (x - m) ** 2)) / d), x = raw.map((q) => (q - m) / sd);
  const Wg = range(d).map(() => range(3).map(() => gauss(r) * 0.4)), Wb = range(d).map(() => range(3).map(() => gauss(r) * 0.5));
  const v = slider("mlnV", (q) => q + " m/s", draw), t = slider("mlnT", (q) => q.toFixed(1) + " s", draw), e = slider("mlnE", (q) => q + " m", draw);
  function bars(c, vals, title, color, ghost) {
    c.clearRect(0, 0, PW, H); text(c, title, 12, 20, COL.text); const y0 = 118, k = 24;
    line(c, [[54, y0], [350, y0]], COL.dim, 1);
    vals.forEach((q, i) => { const X = 58 + i * 37, h = clamp(q, -3.3, 3.3) * k; c.fillStyle = color; c.fillRect(X, Math.min(y0, y0 - h), 26, Math.abs(h)); if (ghost) { const g = ghost[i] * k; c.strokeStyle = COL.dim; c.setLineDash([3, 3]); c.lineWidth = 1; c.strokeRect(X, Math.min(y0, y0 - g), 26, Math.abs(g)); c.setLineDash([]); } });
  }
  function draw() {
    const M = [v() / 10, t(), e() / 10], G = Wg.map((w) => 1 + dot(w, M)), B = Wb.map((w) => dot(w, M));
    bars(a, x, L("After normalizing: (x − μ) / σ", "正規化後：(x − μ) / σ"), COL.blue);
    bars(b, x.map((q, i) => G[i] * q + B[i]), L("After MLN: γ(M) ⊙ x̂ + β(M)", "MLN 之後：γ(M) ⊙ x̂ + β(M)"), COL.green, x);
    [["γ", G], ["β", B]].forEach(([n, arr], j) => { text(b, n, 40, 223 + j * 22, COL.text, "right"); arr.forEach((q, i) => text(b, q.toFixed(1).replace("-", "−"), 71 + i * 37, 223 + j * 22, COL.text, "center")); });
    text(a, L("M = [ego motion, v, Δt] never changes this side;", "M =［自車運動, v, Δt］不會改變這一側，"), 14, 223); text(a, L("it only sets the γ and β on the right.", "只決定右側的 γ 與 β。"), 14, 241);
  }
  redraw(draw);
})();

/* ---------- RoPE: rotate q and k, only the offset survives ---------- */
(function ropeDemo() {
  if (!$("ropeDial")) return;
  const H = 230, a = setupCanvas($("ropeDial"), PW, H), b = setupCanvas($("ropeScore"), PW, H), W = [1, 0.3, 0.09];
  const m = slider("ropeM", (v) => v, draw), o = slider("ropeO", (v) => v, draw);
  function draw() {
    const p = m(), d = o(); a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L(`q at position ${p}, k at position ${p + d}`, `q 在位置 ${p}，k 在位置 ${p + d}`), 12, 20, COL.text);
    W.forEach((w, i) => {
      const cx = 62 + i * 118, cy = 105, R = 46, tip = (t) => [cx + R * Math.cos(t), cy - R * Math.sin(t)];
      ring(a, cx, cy, R, COL.grid, 1.5);
      a.fillStyle = "rgba(240,198,116,.3)"; a.beginPath(); a.moveTo(cx, cy); const da = d * w; a.arc(cx, cy, 22, -p * w, -(p * w + da), da > 0); a.fill();
      arrow(a, cx, cy, ...tip(p * w), COL.blue, 2.5); arrow(a, cx, cy, ...tip((p + d) * w), COL.orange, 2.5);
      text(a, `θ = ${w}`, cx, 176, COL.dim, "center"); text(a, `cos = ${Math.cos(d * w).toFixed(2)}`, cx, 196, COL.yellow, "center");
    });
    text(a, L("fast pair  →  slow pair", "快速的一對  →  慢速的一對"), PW / 2, 220, COL.dim, "center");
    const X = (v) => 44 + v * 15, Y = (v) => 110 - v * 70, f = (v) => sum(W.map((w) => Math.cos(v * w))) / 3;
    text(b, L("q·k as a function of the offset only", "q·k 只取決於位移"), 12, 20, COL.text);
    [-1, 0, 1].forEach((v) => { line(b, [[X(0), Y(v)], [X(20), Y(v)]], COL.grid, 1); text(b, v, 36, Y(v) + 4, COL.dim, "right"); });
    line(b, range(201).map((i) => [X(i / 10), Y(f(i / 10))]), COL.green, 2.5); disc(b, X(d), Y(f(d)), 6, COL.yellow);
    [0, 5, 10, 15, 20].forEach((v) => text(b, v, X(v), 200, COL.dim, "center")); text(b, L("offset between the two tokens", "兩個 token 的位移"), X(10), 220, COL.dim, "center");
  }
  redraw(draw);
})();

/* ---------- KV cache ---------- */
(function kvDemo() {
  if (!$("kvStep")) return;
  const H = 260, a = setupCanvas($("kvStep"), PW, H), b = setupCanvas($("kvMem"), PW, H), N = 10;
  const st = slider("kvT", (v) => v, draw), ctx = slider("kvC", (v) => (2 ** v).toLocaleString("en-US"), draw), on = $("kvOn"); on.addEventListener("input", draw);
  function draw() {
    const T = st(), c = on.checked; a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("K and V computed at each generation step", "每個生成步驟計算的 K 與 V"), 12, 20, COL.text);
    let work = 0;
    for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
      const act = i < T && j <= i, fresh = act && (!c || j === i); if (fresh) work++;
      a.fillStyle = !act ? COL.card : fresh ? COL.orange : "rgba(126,231,199,.35)"; a.fillRect(70 + j * 27, 34 + i * 20, 25, 18);
    }
    range(N).forEach((i) => text(a, L(`step ${i + 1}`, `步驟 ${i + 1}`), 62, 47 + i * 20, i < T ? COL.text : COL.dim, "right"));
    text(a, L("tokens so far →", "目前為止的 token →"), 70, 252);
    put("kvWork", `${work}`); put("kvFull", (T * (T + 1)) / 2);
    text(b, L("Cache size, 32 layers × 128-dim heads, 16-bit", "快取大小，32 層 × 128 維 head，16-bit"), 12, 20, COL.text);
    const L2 = 2 ** ctx(), gb = (h) => (2 * 32 * h * 128 * L2 * 2) / 2 ** 30;
    [["MHA", 32, COL.red], ["GQA", 8, COL.blue], ["MQA", 1, COL.green]].forEach(([n, h, col], i) => {
      const y = 62 + i * 62, g = gb(h);
      text(b, L(`${n}: ${h} KV head${h > 1 ? "s" : ""} for 32 query heads`, `${n}：32 個 query head 搭配 ${h} 個 KV head`), 14, y, COL.dim);
      b.fillStyle = COL.card; b.fillRect(14, y + 8, 260, 22); b.fillStyle = col; b.fillRect(14, y + 8, Math.max(1, (h / 32) * 260), 22);
      text(b, g >= 1 ? g.toFixed(1) + " GiB" : (g * 1024).toFixed(0) + " MiB", 346, y + 24, COL.text, "right");
    });
    text(b, L("Bars show the ratio; the labels scale with context.", "長條表示比例；數值隨 context 長度變化。"), 14, 248);
  }
  redraw(draw);
})();

/* ---------- ViT: image to tokens ---------- */
(function vitDemo() {
  if (!$("vitImg")) return;
  const H = 300, a = setupCanvas($("vitImg"), PW, H), b = setupCanvas($("vitTok"), PW, H), S = 256;
  const img = document.createElement("canvas"); img.width = img.height = S;
  (function paint() {
    const g = img.getContext("2d"), sky = g.createLinearGradient(0, 0, 0, 130); sky.addColorStop(0, "#274b7a"); sky.addColorStop(1, "#8fb6d9");
    g.fillStyle = sky; g.fillRect(0, 0, S, 130); g.fillStyle = "#3f5f45"; g.fillRect(0, 125, S, 131);
    g.fillStyle = "#4a4f57"; g.beginPath(); g.moveTo(118, 125); g.lineTo(138, 125); g.lineTo(236, S); g.lineTo(20, S); g.fill();
    g.fillStyle = "#e8e2c8"; [[127, 140, 3, 10], [126, 162, 4, 16], [125, 195, 6, 24], [123, 235, 9, 21]].forEach((r) => g.fillRect(...r));
    g.fillStyle = "#5b6470"; [[12, 60, 40, 68], [58, 82, 30, 45], [182, 50, 34, 78], [222, 78, 34, 50]].forEach((r) => g.fillRect(...r));
    g.fillStyle = "#d9574c"; g.fillRect(142, 158, 54, 26); g.fillRect(150, 142, 38, 18); g.fillStyle = "#bfe0f5"; g.fillRect(154, 146, 30, 11); g.fillStyle = "#15181c"; g.fillRect(146, 184, 11, 7); g.fillRect(181, 184, 11, 7);
  })();
  const size = choice("vitP", draw); let sel = 0.62;
  onDrag($("vitImg"), PW, H, (x, y) => { const n = 224 / +size(), c = clamp(Math.floor(((x - 52) / S) * n), 0, n - 1), r = clamp(Math.floor(((y - 32) / S) * n), 0, n - 1); sel = (r * n + c + 0.5) / (n * n); draw(); });
  function draw() {
    const P = +size(), n = 224 / P, s = S / n, k = Math.floor(sel * n * n), sr = Math.floor(k / n), sc = k % n, gap = n > 20 ? 2 : 3, t = (S - gap * (n - 1)) / n;
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("224 × 224 image (click a patch)", "224 × 224 影像（點選 patch）"), 52, 20, COL.text); a.drawImage(img, 52, 32);
    for (let i = 0; i <= n; i++) { line(a, [[52 + i * s, 32], [52 + i * s, 32 + S]], "rgba(255,255,255,.35)", 0.7); line(a, [[52, 32 + i * s], [52 + S, 32 + i * s]], "rgba(255,255,255,.35)", 0.7); }
    a.strokeStyle = COL.yellow; a.lineWidth = 2.5; a.strokeRect(52 + sc * s, 32 + sr * s, s, s);
    text(b, L("Cut apart: each tile becomes one token", "切開後：每一塊變成一個 token"), 52, 20, COL.text);
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) b.drawImage(img, c * s, r * s, s, s, 52 + c * (t + gap), 32 + r * (t + gap), t, t);
    b.strokeStyle = COL.yellow; b.lineWidth = 2.5; b.strokeRect(51 + sc * (t + gap), 31 + sr * (t + gap), t + 2, t + 2);
    put("vitN", n * n); put("vitD", `${P}×${P}×3 = ${P * P * 3}`); put("vitC", (n ** 4).toLocaleString("en-US")); put("vitK", `${k + 1}`);
  }
  redraw(draw);
})();

/* ---------- DETR: bipartite matching ---------- */
(function matchDemo() {
  if (!$("matImg")) return;
  const H = 280, a = setupCanvas($("matImg"), PW, H), b = setupCanvas($("matCost"), PW, H), NP = 5, NG = 3, GC = [COL.blue, COL.green, COL.purple];
  let seed = 4, G, P, C; const mode = choice("matMode", draw);
  $("matNew").addEventListener("click", () => { seed++; make(); draw(); });
  function make() {
    const r = rng(seed * 131);
    G = range(NG).map((i) => [70 + i * 108 + (r() - 0.5) * 24, 90 + r() * 110, 54 + r() * 22, 40 + r() * 24]);
    const src = [0, 0, 1, 2, Math.floor(r() * 3)];
    P = src.map((g, i) => { const q = G[g], far = i === 4 ? 2.2 : 1; return { b: [clamp(q[0] + (r() - 0.5) * 34 * far, 40, 320), clamp(q[1] + (r() - 0.5) * 34 * far, 60, 235), q[2] * (0.8 + r() * 0.4), q[3] * (0.8 + r() * 0.4)], p: i === 4 ? 0.2 + r() * 0.2 : 0.55 + r() * 0.4 }; });
    C = P.map((q) => G.map((g) => 1 - q.p + sum(q.b.map((v, k) => Math.abs(v - g[k]))) / 60));
  }
  function best() { // brute force is exact at this size
    let bc = 1e9, bp = null;
    for (let i = 0; i < NP; i++) for (let j = 0; j < NP; j++) for (let k = 0; k < NP; k++) if (i !== j && j !== k && i !== k) { const c = C[i][0] + C[j][1] + C[k][2]; if (c < bc) { bc = c; bp = [i, j, k]; } }
    return range(NP).map((i) => bp.indexOf(i));
  }
  function draw() {
    const hung = mode() === "hun", as = hung ? best() : C.map((row) => row.indexOf(Math.min(...row)));
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("Filled = ground truth, dashed = predictions", "填色 = 標註，虛線 = 預測"), 12, 20, COL.text); a.fillStyle = "#11161d"; a.fillRect(12, 32, 336, 236);
    G.forEach(([x, y, w, h], i) => { a.globalAlpha = 0.28; a.fillStyle = GC[i]; a.fillRect(x - w / 2, y - h / 2, w, h); a.globalAlpha = 1; a.strokeStyle = GC[i]; a.lineWidth = 1.5; a.strokeRect(x - w / 2, y - h / 2, w, h); text(a, "GT" + (i + 1), x, y + 4, "#fff", "center"); });
    P.forEach(({ b: [x, y, w, h] }, i) => { const c = as[i] < 0 ? "#6b7a90" : GC[as[i]]; a.strokeStyle = c; a.lineWidth = 2; a.setLineDash([5, 4]); a.strokeRect(x - w / 2, y - h / 2, w, h); a.setLineDash([]); text(a, "q" + (i + 1), x - w / 2 + 2, y - h / 2 - 4, c); });
    text(b, L("Cost = (1 − class prob) + box distance", "成本 = (1 − 類別機率) + 框距離"), 12, 20, COL.text);
    range(NG).forEach((j) => text(b, "GT" + (j + 1), 95 + j * 70, 48, GC[j], "center"));
    text(b, L("target", "目標"), 312, 48, COL.dim, "center");
    C.forEach((row, i) => {
      const y = 58 + i * 40; text(b, "q" + (i + 1), 48, y + 23, COL.text, "right");
      row.forEach((v, j) => { const on = as[i] === j; b.fillStyle = on ? GC[j] : COL.card; b.fillRect(62 + j * 70, y, 66, 36); text(b, v.toFixed(2), 95 + j * 70, y + 23, on ? "#06121f" : COL.dim, "center"); });
      text(b, as[i] < 0 ? "∅" : "GT" + (as[i] + 1), 312, y + 23, as[i] < 0 ? COL.dim : GC[as[i]], "center");
    });
    const dup = range(NG).filter((g) => as.filter((v) => v === g).length > 1).length;
    $("matOut").innerHTML = hung
      ? L("Each ground-truth box gets <b>exactly one</b> query. The leftovers are trained to say “no object” (∅), so duplicates are penalised and NMS is not needed.", "每個標註框<b>恰好對應一個</b> query。剩下的 query 會被訓練成「沒有物體」（∅），因此重複預測會受到懲罰，不需要 NMS。")
      : L(`Every query takes its cheapest box, so <b>${dup}</b> ground-truth box${dup === 1 ? " is" : "es are"} claimed more than once. Nothing tells the extra queries to stay quiet, and you would need NMS.`, `每個 query 都選擇成本最低的框，因此有 <b>${dup}</b> 個標註框被重複認領。沒有任何訊號要求多餘的 query 安靜下來，所以會需要 NMS。`);
  }
  make(); redraw(draw);
})();

/* ---------- pinhole projection and depth ambiguity ---------- */
(function pinDemo() {
  if (!$("pinTop")) return;
  const H = 300, a = setupCanvas($("pinTop"), PW, H), b = setupCanvas($("pinImg"), PW, H), CW = 1.9, CH = 1.6, CAMH = 1.5;
  const x = slider("pinX", (v) => v.toFixed(1) + " m", draw), z = slider("pinZ", (v) => v + " m", draw), f = slider("pinF", (v) => v + " px", draw), tw = $("pinTwin"); tw.addEventListener("input", draw);
  const T = (X, Z) => [PW / 2 + X * 4.4, 278 - Z * 4.4];
  function draw() {
    const X = x(), Z = z(), F = f(), u = 800 + (F * X) / Z, w = (F * CW) / Z, k = 336 / 1600;
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    text(a, L("Seen from above", "由上往下看"), 12, 20, COL.text); a.save(); a.beginPath(); a.rect(12, 30, 336, 262); a.clip(); a.fillStyle = "#11161d"; a.fillRect(12, 30, 336, 262);
    for (let d = 10; d <= 50; d += 10) { line(a, [T(-40, d), T(40, d)], "#1d2530", 1); text(a, d + " m", 18, T(0, d)[1] - 3, "#5b6675"); }
    const e = (800 / F) * 60; a.fillStyle = "rgba(110,168,254,.1)"; a.beginPath(); a.moveTo(...T(0, 0)); a.lineTo(...T(-e, 60)); a.lineTo(...T(e, 60)); a.fill();
    [-1, 1].forEach((s) => line(a, [T(0, 0), T((X + (s * CW) / 2) * 3, Z * 3)], "rgba(240,198,116,.6)", 1.2, [4, 3]));
    const box = (m, c, fill) => { const p = T(X * m, Z * m), W = CW * m * 4.4; a.lineWidth = 2; a.strokeStyle = c; a.fillStyle = c; if (fill) a.fillRect(p[0] - W / 2, p[1] - 5, W, 10); else a.strokeRect(p[0] - W / 2, p[1] - 5, W, 10); };
    if (tw.checked) box(2, COL.red); box(1, COL.orange, true); disc(a, ...T(0, 0), 6, COL.blue); a.restore();
    text(b, L("What the camera records (1600 × 900)", "相機記錄到的影像（1600 × 900）"), 12, 20, COL.text);
    const oy = 60, ih = 900 * k; b.save(); b.beginPath(); b.rect(12, oy, 336, ih); b.clip(); b.fillStyle = "#1a2430"; b.fillRect(12, oy, 336, ih); b.fillStyle = "#12171e"; b.fillRect(12, oy + ih / 2, 336, ih / 2);
    const top = 450 + (F * (CAMH - CH)) / Z, bot = 450 + (F * CAMH) / Z; b.fillStyle = COL.orange; b.fillRect(12 + (u - w / 2) * k, oy + top * k, w * k, (bot - top) * k);
    if (tw.checked) { b.strokeStyle = COL.red; b.lineWidth = 2; b.setLineDash([4, 3]); b.strokeRect(12 + (u - w / 2) * k - 2, oy + top * k - 2, w * k + 4, (bot - top) * k + 4); b.setLineDash([]); } b.restore();
    text(b, `u = f·X/Z + cₓ = ${F}·${X.toFixed(1)}/${Z} + 800 = ${u.toFixed(0)}`, 12, 274, COL.yellow);
    $("pinOut").innerHTML = (u < 0 || u > 1600 ? L("The object is <b>outside</b> this image. ", "物體位於影像<b>之外</b>。") : L(`Image width: <b>${w.toFixed(0)} px</b>. `, `影像中的寬度：<b>${w.toFixed(0)} px</b>。`)) + (tw.checked ? L(`The red object is twice as far (<b>${2 * Z} m</b>) and twice as big, and it lands on exactly the same pixels. One image cannot tell them apart.`, `紅色物體距離兩倍（<b>${2 * Z} m</b>）、大小也是兩倍，卻落在完全相同的像素上。單張影像無法區分兩者。`) : "");
  }
  redraw(draw);
})();

/* ---------- nuScenes detection score ---------- */
(function ndsDemo() {
  if (!$("ndsBars")) return;
  const map = slider("ndsMap", (v) => v.toFixed(2), draw);
  const E = [["ndsT", "mATE"], ["ndsS", "mASE"], ["ndsO", "mAOE"], ["ndsVe", "mAVE"], ["ndsA", "mAAE"]].map(([id, n]) => [n, slider(id, (v) => v.toFixed(2), draw)]);
  function draw() {
    if (!E.length) return;
    const parts = [["5 × mAP", 5 * map(), 5, COL.blue], ...E.map(([n, g]) => [`1 − min(1, ${n})`, 1 - Math.min(1, g()), 1, COL.green])];
    $("ndsBars").innerHTML = parts.map(([n, v, m, c]) => `<div class="barrow"><span>${n}</span><b>${v.toFixed(2)} / ${m}</b><div style="width:${m * 20}%"><i style="width:${(v / m) * 100}%;background:${c}"></i></div></div>`).join("");
    put("ndsOut", (sum(parts.map((p) => p[1])) / 10).toFixed(3));
  }
  redraw(draw);
})();

/* ---------- DETR3D vs PETR ---------- */
(function sparseDemo() {
  if (!$("spTop")) return;
  const H = 320, a = setupCanvas($("spTop"), PW, H), b = setupCanvas($("spCam"), PW, H), rad = Math.PI / 180, NC = 32, half = 35 * rad, k = 6.4;
  const CAM = [{ n: ["Front-left camera", "左前相機"], yaw: 30 * rad }, { n: ["Front-right camera", "右前相機"], yaw: -30 * rad }]; // yaw CCW, x forward, y left
  let obj = [24, 1]; const mode = choice("spMode", draw), err = slider("spErr", (v) => v.toFixed(1) + " m", draw);
  const T = ([x, y]) => [PW / 2 - y * k, 296 - x * k];
  onDrag($("spTop"), PW, H, (u, v) => { obj = [clamp((296 - v) / k, 6, 38), clamp((PW / 2 - u) / k, -24, 24)]; draw(); });
  const colOf = (cam, [x, y]) => { const c = Math.cos(cam.yaw), s = Math.sin(cam.yaw), d = x * c + y * s, r = x * s - y * c; if (d < 0.5) return null; const u = (r / d / Math.tan(half) + 1) / 2; return u >= 0 && u < 1 ? u * NC : null; };
  const ray = (cam, i) => cam.yaw - Math.atan(((2 * (i + 0.5)) / NC - 1) * Math.tan(half));
  function draw() {
    const petr = mode() === "petr", e = err(), n = Math.hypot(...obj), q = [obj[0] - (obj[1] / n) * e, obj[1] + (obj[0] / n) * e];
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H);
    /* toy PETR score: how close does each pixel's ray pass to the query's 3D point? */
    const dist = CAM.map((c) => range(NC).map((i) => { const t = ray(c, i), al = q[0] * Math.cos(t) + q[1] * Math.sin(t); return al < 0 ? 99 : Math.abs(-q[0] * Math.sin(t) + q[1] * Math.cos(t)); }));
    const flat = softmax(dist.flat().map((d) => -(d * d) / (2 * 2.2 ** 2))), W = [flat.slice(0, NC), flat.slice(NC)], mx = Math.max(...flat);
    /* which pixels the object really covers (2.4 m wide) */
    const cover = CAM.map((c) => range(NC).map((i) => { const t = ray(c, i); return obj[0] * Math.cos(t) + obj[1] * Math.sin(t) > 0 && Math.abs(-obj[0] * Math.sin(t) + obj[1] * Math.cos(t)) < 1.2; }));
    text(a, L("From above (drag the object)", "由上往下看（拖曳物體）"), 12, 20, COL.text); a.save(); a.beginPath(); a.rect(12, 30, 336, 280); a.clip(); a.fillStyle = "#11161d"; a.fillRect(12, 30, 336, 280);
    CAM.forEach((c, ci) => {
      const far = (t) => [60 * Math.cos(t), 60 * Math.sin(t)]; a.fillStyle = ci ? "rgba(196,156,255,.09)" : "rgba(110,168,254,.09)"; a.beginPath(); a.moveTo(...T([0, 0])); a.lineTo(...T(far(c.yaw - half))); a.lineTo(...T(far(c.yaw + half))); a.fill();
      if (petr) range(NC).forEach((i) => { const w = W[ci][i] / mx, t = ray(c, i); a.globalAlpha = 0.08 + 0.9 * w; range(9).forEach((j) => disc(a, ...T([(4 + j * 4.5) * Math.cos(t), (4 + j * 4.5) * Math.sin(t)]), 1 + 1.6 * w, COL.green)); a.globalAlpha = 1; });
      else if (colOf(c, q) !== null) arrow(a, ...T(q), ...T([0, 0]), COL.green, 2);
    });
    const o = T(obj); a.fillStyle = COL.orange; a.fillRect(o[0] - 8, o[1] - 8, 16, 16); ring(a, ...T(q), 6, "#fff", 2.5); disc(a, ...T([0, 0]), 6, COL.blue); a.restore();
    text(b, L("What the query reads, per pixel column", "query 在每一像素欄讀取的內容"), 12, 20, COL.text);
    let on = 0, rd = 0;
    CAM.forEach((c, ci) => {
      const y0 = 62 + ci * 130, col = colOf(c, q); text(b, L(...c.n), 12, y0 - 10, ci ? COL.purple : COL.blue);
      range(NC).forEach((i) => { const X = 12 + i * 10.5; b.fillStyle = COL.card; b.fillRect(X, y0, 9, 72); b.fillStyle = cover[ci][i] ? COL.orange : "#2b3340"; b.fillRect(X, y0 + 76, 9, 10);
        if (petr) { b.fillStyle = COL.green; const h = (W[ci][i] / mx) * 70; b.fillRect(X, y0 + 72 - h, 9, h); if (cover[ci][i]) on += W[ci][i]; } });
      if (!petr && col !== null) { const i = Math.floor(col); rd++; b.fillStyle = COL.green; b.fillRect(12 + i * 10.5, y0, 9, 72); if (cover[ci][i]) on++; }
      else if (!petr) text(b, L("query projects outside this camera", "query 投影在此相機之外"), 180, y0 + 40, COL.dim, "center");
    });
    text(b, L("orange = columns that really show the object", "橘色 = 真正看到物體的像素欄"), 12, 304);
    $("spOut").innerHTML = petr
      ? L(`Soft read over all ${2 * NC} columns: <b>${pct(on)}</b> of the attention lands on the object.`, `對全部 ${2 * NC} 欄做軟性讀取：<b>${pct(on)}</b> 的注意力落在物體上。`)
      : L(`Hard read of <b>${rd}</b> column${rd === 1 ? "" : "s"} in total; <b>${on}</b> actually show${on === 1 ? "s" : ""} the object.`, `總共硬性讀取 <b>${rd}</b> 欄，其中 <b>${on}</b> 欄真的看到物體。`);
  }
  redraw(draw);
})();

/* ---------- PointPillars: points to BEV pseudo-image ---------- */
(function pillarDemo() {
  if (!$("pilPts")) return;
  const H = 366, a = setupCanvas($("pilPts"), PW, H), b = setupCanvas($("pilGrid"), PW, H), R = 25, k = 330 / (2 * R);
  const CARS = [[9, 4, 4.4, 1.9], [15, -5, 4.4, 1.9], [-8, -4, 4.4, 1.9], [2, 11, 1.9, 4.4], [-15, 7, 8, 2.5]], r = rng(9), pts = [];
  /* 32 beams from 1.8 m up: each ray stops at the first car it meets, otherwise at the ground */
  const elev = range(32).map((i) => ((-30 + (i * 40) / 31) * Math.PI) / 180);
  for (let az = 0; az < 360; az += 1.5) {
    const t = (az * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t); let hit = 1e9;
    CARS.forEach(([x, y, l, w]) => { const tx = [(x - l / 2) / c, (x + l / 2) / c].sort((p, q) => p - q), ty = [(y - w / 2) / s, (y + w / 2) / s].sort((p, q) => p - q), n = Math.max(tx[0], ty[0]), f = Math.min(tx[1], ty[1]); if (n < f && n > 0) hit = Math.min(hit, n); });
    elev.forEach((el) => { const g = el < 0 ? 1.8 / Math.tan(-el) : 1e9, zc = 1.8 + hit * Math.tan(el), car = hit < g && zc < 1.6 && zc > 0, d = (car ? hit : g) + (r() - 0.5) * 0.06; if (hit < g && !car) return; const x = d * c, y = d * s; if (Math.abs(x) < R && Math.abs(y) < R) pts.push([x, y, car]); });
  }
  const size = slider("pilS", (v) => v.toFixed(1) + " m", draw), T = (x, y) => [PW / 2 - y * k, 196 - x * k];
  function draw() {
    const s = size(), n = Math.ceil((2 * R) / s - 1e-9), cnt = new Map();
    pts.forEach(([x, y]) => { const key = Math.floor((R - x) / s) * n + Math.floor((R - y) / s); cnt.set(key, (cnt.get(key) || 0) + 1); });
    a.clearRect(0, 0, PW, H); b.clearRect(0, 0, PW, H); [a, b].forEach((c) => { c.fillStyle = "#11161d"; c.fillRect(15, 31, 330, 330); });
    text(a, L("LiDAR points from above (green = on objects)", "由上往下看的 LiDAR 點（綠色 = 物體上）"), 12, 20, COL.text);
    pts.forEach(([x, y, car]) => { const [u, v] = T(x, y); a.fillStyle = car ? COL.green : "rgba(110,168,254,.55)"; a.fillRect(u - 0.8, v - 0.8, car ? 2.2 : 1.6, car ? 2.2 : 1.6); });
    text(b, L("Pillar grid: brighter = more points", "柱體網格：越亮 = 點越多"), 12, 20, COL.text);
    const mx = Math.log(1 + Math.max(...cnt.values())), px = s * k; b.save(); b.beginPath(); b.rect(15, 31, 330, 330); b.clip();
    cnt.forEach((v, key) => { b.fillStyle = cmap(0.12 + 0.85 * (Math.log(1 + v) / mx)); b.fillRect(15 + (key % n) * px, 31 + Math.floor(key / n) * px, Math.max(1, px - 0.4), Math.max(1, px - 0.4)); }); b.restore();
    [a, b].forEach((c) => { c.fillStyle = "#fff"; c.fillRect(PW / 2 - 4, 187, 8, 18); });
    put("pilG", `${n} × ${n}`); put("pilE", pct(1 - cnt.size / (n * n))); put("pilP", pts.length.toLocaleString("en-US"));
  }
  redraw(draw);
})();

/* ---------- box vs occupancy ---------- */
(function occDemo() {
  if (!$("occBox")) return;
  const H = 230, a = setupCanvas($("occBox"), PW, H), b = setupCanvas($("occVox"), PW, H), k = 27, X0 = 18, G = 200;
  /* side view of an excavator, metres: tracks, cab, two-segment arm, bucket */
  const seg = (x, z, x1, z1, x2, z2, w) => { const dx = x2 - x1, dz = z2 - z1, t = clamp(((x - x1) * dx + (z - z1) * dz) / (dx * dx + dz * dz), 0, 1); return Math.hypot(x - x1 - t * dx, z - z1 - t * dz) < w; };
  const inside = (x, z) => (x > 0.6 && x < 5 && z > 0 && z < 1) || (x > 0.8 && x < 4.6 && z >= 1 && z < 2) || (x > 2.6 && x < 4.4 && z >= 2 && z < 3.2) || seg(x, z, 4.4, 1.9, 7.4, 4.9, 0.3) || seg(x, z, 7.4, 4.9, 10, 2.8, 0.25) || seg(x, z, 10, 2.8, 10.4, 2, 0.45);
  const BB = [0.6, 10.85, 0, 5.2], s = slider("occS", (v) => v.toFixed(1) + " m", draw);
  function shape(c, title) { c.clearRect(0, 0, PW, H); text(c, title, 12, 20, COL.text); line(c, [[10, G], [350, G]], COL.dim, 1.5); }
  function solid(c, col) { c.fillStyle = col; for (let x = 0; x < 12; x += 0.1) for (let z = 0; z < 6; z += 0.1) if (inside(x + 0.05, z + 0.05)) c.fillRect(X0 + x * k, G - (z + 0.1) * k, 3, 3); }
  function draw() {
    const d = s(); shape(a, L("One 3D box around an excavator (side view)", "用一個 3D 框包住挖土機（側視圖）"));
    a.fillStyle = "rgba(244,112,103,.18)"; a.fillRect(X0 + BB[0] * k, G - BB[3] * k, (BB[1] - BB[0]) * k, BB[3] * k); solid(a, COL.orange); a.strokeStyle = COL.red; a.lineWidth = 2; a.strokeRect(X0 + BB[0] * k, G - BB[3] * k, (BB[1] - BB[0]) * k, BB[3] * k);
    shape(b, L("Occupancy: mark only the voxels that are filled", "佔據網格：只標記真正被填滿的體素"));
    let full = 0, vox = 0; const q = 0.1;
    for (let x = 0; x < 11.9; x += d) for (let z = 0; z < 6; z += d) { let hit = false; for (let u = d / 8; u < d && !hit; u += d / 4) for (let v = d / 8; v < d; v += d / 4) if (inside(x + u, z + v)) { hit = true; break; } if (hit) { vox += d * d; b.fillStyle = "rgba(126,231,199,.55)"; b.fillRect(X0 + x * k, G - (z + d) * k, d * k - 1, d * k - 1); } }
    for (let x = q / 2; x < 12; x += q) for (let z = q / 2; z < 6; z += q) if (inside(x, z)) full += q * q;
    const box = (BB[1] - BB[0]) * BB[3];
    put("occA", pct(1 - full / box)); put("occB", pct(Math.max(0, 1 - full / vox))); put("occN", Math.round((80 / d) ** 2 * (6.4 / d)).toLocaleString("en-US"));
  }
  redraw(draw);
})();
