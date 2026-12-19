/* ============================================================
   Shared site script: builds the sidebar, marks active link,
   wires the mobile menu, and triggers KaTeX + highlight.js.
   ============================================================ */

const NAV = [
  {
    group: "Getting Started",
    links: [
      { href: "index.html", label: "Home / Overview" },
    ],
  },
  {
    group: "Foundations",
    links: [
      { href: "transformer.html", label: "1 · Transformer Architecture" },
      { href: "attention.html", label: "2 · Attention Mechanisms" },
    ],
  },
  {
    group: "3D Perception",
    links: [
      { href: "bevformer.html", label: "3 · BEVFormer" },
      { href: "streampetr.html", label: "4 · StreamPETR" },
    ],
  },
  {
    group: "Depth-based BEV",
    links: [
      { href: "depth-bev.html", label: "Overview · LSS vs BEVDepth" },
      { href: "lss.html", label: "5 · Lift-Splat-Shoot (LSS)" },
      { href: "bevdepth.html", label: "6 · BEVDepth" },
    ],
  },
  {
    group: "Appendix",
    links: [
      { href: "resources.html", label: "Resources & Glossary" },
      { href: "depth-bev.html#compare", label: "LSS vs BEVDepth vs BEVFormer" },
      { href: "bevdepth.html#qa", label: "Self-test Q&A (LSS / BEVDepth)" },
    ],
  },
];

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
      <span class="logo">∑</span> Attention&nbsp;Atlas
    </a>`;

  for (const g of NAV) {
    html += `<div class="nav-group"><h4>${g.group}</h4>`;
    for (const l of g.links) {
      const active = l.href === here ? " active" : "";
      html += `<a class="nav-link${active}" href="${l.href}">${l.label}</a>`;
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
    if (e.target.classList.contains("nav-link")) aside.classList.remove("open");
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

document.addEventListener("DOMContentLoaded", () => {
  buildSidebar();
  wireMenu();
  highlightCode();
  renderMath();
});
