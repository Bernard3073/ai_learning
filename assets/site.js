/* ============================================================
   Shared site script: builds the sidebar, marks active link,
   wires the mobile menu, the EN / 繁體中文 toggle, and triggers
   KaTeX + highlight.js.
   ============================================================ */

const NAV = [
  {
    group: ["Getting Started", "開始"],
    links: [
      { href: "index.html", label: ["Home / Overview", "首頁 / 總覽"] },
    ],
  },
  {
    group: ["ML Fundamentals", "機器學習基礎"],
    links: [
      { href: "fundamentals.html", label: ["Roadmap", "路線圖"] },
      { href: "f1-training.html", label: ["F1 · Training basics", "F1 · 訓練基礎"] },
      { href: "f2-activations.html", label: ["F2 · Activation functions", "F2 · 激活函數"] },
      { href: "f3-learning-rate.html", label: ["F3 · Learning rate & schedules", "F3 · 學習率與排程"] },
      { href: "f4-adamw.html", label: ["F4 · Adam vs AdamW", "F4 · Adam vs AdamW"] },
      { href: "f5-normalization.html", label: ["F5 · Normalization & init", "F5 · 正規化與初始化"] },
      { href: "f6-overfitting.html", label: ["F6 · Overfitting", "F6 · 過擬合與泛化"] },
      { href: "f7-regularization.html", label: ["F7 · Regularization", "F7 · 正則化"] },
      { href: "f8-metrics.html", label: ["F8 · Evaluation metrics", "F8 · 評估指標"] },
      { href: "f9-tuning.html", label: ["F9 · Hyperparameter tuning", "F9 · 超參數調整"] },
    ],
  },
  {
    group: ["Foundations", "基礎"],
    links: [
      { href: "transformer.html", label: ["1 · Transformer Architecture", "1 · Transformer 架構"] },
      { href: "attention.html", label: ["2 · Attention Mechanisms", "2 · 注意力機制"] },
      { href: "modern-transformer.html", label: ["3 · Modern Transformers", "3 · 現代 Transformer"] },
      { href: "vit-detr.html", label: ["4 · Vision Transformers &amp; DETR", "4 · Vision Transformer 與 DETR"] },
    ],
  },
  {
    group: ["3D Perception", "3D 感知"],
    links: [
      { href: "camera-geometry.html", label: ["5 · Camera Geometry &amp; 3D Metrics", "5 · 相機幾何與 3D 評估指標"] },
      { href: "detr3d-petr.html", label: ["6 · DETR3D &amp; PETR", "6 · DETR3D 與 PETR"] },
      { href: "bevformer.html", label: ["7 · BEVFormer", "7 · BEVFormer"] },
      { href: "streampetr.html", label: ["8 · StreamPETR", "8 · StreamPETR"] },
      { href: "lidar-fusion-occupancy.html", label: ["9 · LiDAR, Fusion &amp; Occupancy", "9 · LiDAR、融合與佔據網格"] },
    ],
  },
  {
    group: ["Depth-based BEV", "深度式 BEV"],
    links: [
      { href: "depth-bev.html", label: ["Overview · LSS vs BEVDepth", "總覽 · LSS 與 BEVDepth"] },
      { href: "lss.html", label: ["10 · Lift-Splat-Shoot (LSS)", "10 · Lift-Splat-Shoot (LSS)"] },
      { href: "bevdepth.html", label: ["11 · BEVDepth", "11 · BEVDepth"] },
    ],
  },
  {
    group: ["Appendix", "附錄"],
    links: [
      { href: "resources.html", label: ["Resources & Glossary", "資源與詞彙表"] },
      { href: "depth-bev.html#compare", label: ["LSS vs BEVDepth vs BEVFormer", "LSS、BEVDepth 與 BEVFormer 比較"] },
      { href: "bevdepth.html#qa", label: ["Self-test Q&A (LSS / BEVDepth)", "自我測驗 Q&A（LSS / BEVDepth）"] },
    ],
  },
];

/* ---------- language ---------- */
const LANG_KEY = "lang";

function isZh() {
  return document.documentElement.classList.contains("lang-zh-mode");
}

/* Pick a string for the current language: L("Depth", "深度") */
function L(en, zh) {
  return isZh() ? zh : en;
}

/* Bilingual inline HTML, for labels built in JS */
function bi(en, zh) {
  return `<span class="lang-en">${en}</span><span class="lang-zh">${zh}</span>`;
}

function setLang(lang, persist = true) {
  const zh = lang === "zh";
  document.documentElement.classList.toggle("lang-zh-mode", zh);
  document.documentElement.lang = zh ? "zh-Hant" : "en";
  if (persist) {
    try { localStorage.setItem(LANG_KEY, lang); } catch (e) { /* private mode */ }
  }
  const cb = document.getElementById("lang-toggle");
  if (cb) cb.checked = zh;
  const t = document.documentElement.dataset;
  if (t.titleEn && t.titleZh) document.title = zh ? t.titleZh : t.titleEn;
  document.dispatchEvent(new CustomEvent("langchange", { detail: { lang } }));
}

function initialLang() {
  const q = new URLSearchParams(location.search).get("lang");
  if (q === "zh" || q === "en") return q;
  try { return localStorage.getItem(LANG_KEY) || "en"; } catch (e) { return "en"; }
}

function buildToggle() {
  const wrap = document.createElement("div");
  wrap.className = "lang-toggle-wrap";
  wrap.innerHTML = `
    <input type="checkbox" id="lang-toggle" class="lang-toggle-checkbox" aria-label="切換語言 / Switch language">
    <label for="lang-toggle" class="lang-toggle-label" title="English / 繁體中文">
      <span class="lang-en-label">EN</span>
      <span class="lang-toggle-slider"></span>
      <span class="lang-zh-label">中</span>
    </label>`;
  document.body.appendChild(wrap);
  wrap.querySelector("input").addEventListener("change", (e) => setLang(e.target.checked ? "zh" : "en"));
}

/* ---------- sidebar ---------- */
function currentPage() {
  const p = location.pathname.split("/").pop();
  if (p === "") return "index.html";
  return p.endsWith(".html") ? p : p + ".html";
}

function buildSidebar() {
  const here = currentPage();
  const aside = document.getElementById("sidebar");
  if (!aside) return;

  let html = `<a class="brand" href="index.html">
      <span class="logo">∑</span> ${bi("ML&nbsp;Study&nbsp;Notes", "機器學習筆記")}
    </a>`;

  for (const g of NAV) {
    html += `<div class="nav-group"><h4>${bi(g.group[0], g.group[1])}</h4>`;
    for (const l of g.links) {
      const active = l.href === here ? " active" : "";
      html += `<a class="nav-link${active}" href="${l.href}">${bi(l.label[0], l.label[1])}</a>`;
    }
    html += `</div>`;
  }
  aside.innerHTML = html;
}

function wireMenu() {
  const btn = document.querySelector(".menu-toggle");
  const aside = document.getElementById("sidebar");
  if (!btn || !aside) return;
  btn.addEventListener("click", () => aside.classList.toggle("open"));
  aside.addEventListener("click", (e) => {
    if (e.target.closest(".nav-link")) aside.classList.remove("open");
  });
}

/* Size a canvas for crisp rendering; returns ctx in CSS-pixel coordinates (used by LSS / BEVDepth demos) */
function setupCanvas(cv, w, h) {
  const dpr = window.devicePixelRatio || 1;
  cv.width = w * dpr; cv.height = h * dpr;
  cv.style.aspectRatio = `${w} / ${h}`;
  const ctx = cv.getContext("2d"); ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/* viridis-like colormap, t in [0,1] */
function cmap(t) {
  t = Math.max(0, Math.min(1, t));
  const stops = [[13,17,23],[40,60,130],[50,130,190],[90,200,170],[230,230,110],[255,250,220]];
  const x = t * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(x)), f = x - i;
  const a = stops[i], b = stops[i + 1];
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(",")})`;
}

function renderMath() {
  if (window.renderMathInElement) {
    renderMathInElement(document.body, {
      delimiters: [
        { left: "$$", right: "$$", display: true },
        { left: "$", right: "$", display: false },
        { left: "\\(", right: "\\)", display: false },
        { left: "\\[", right: "\\]", display: true },
      ],
      throwOnError: false,
    });
  }
}

function highlightCode() {
  if (window.hljs) {
    document.querySelectorAll("pre code").forEach((el) => hljs.highlightElement(el));
  }
}

/* Remember the English <title>, and take the Chinese one from <meta name="title-zh"> */
(function captureTitles() {
  const d = document.documentElement.dataset;
  d.titleEn = document.title;
  const m = document.querySelector('meta[name="title-zh"]');
  if (m) d.titleZh = m.content;
})();

document.addEventListener("DOMContentLoaded", () => {
  buildSidebar();
  buildToggle();
  setLang(initialLang(), false);
  wireMenu();
  highlightCode();
  renderMath();
});
