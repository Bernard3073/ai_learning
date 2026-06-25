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
    group: "Appendix",
    links: [
      { href: "resources.html", label: "Resources & Glossary" },
    ],
  },
];

function currentPage() {
  const p = location.pathname.split("/").pop();
  return p === "" ? "index.html" : p;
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
