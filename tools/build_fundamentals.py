"""Build the Fundamentals pages of ML Study Notes from the Obsidian notes.

usage: python3 tools/build_fundamentals.py "<vault>/machine learning/1 - Fundamentals"

Each note holds an English half (<div class="lang-en">) and a Traditional Chinese half
(<div class="lang-zh">) with the same "## " sections. The pages pair them section by
section, so the EN / 中 toggle swaps text while the shared graphics (from
tools/fundamentals_graphics.py) appear once, after the section they illustrate.
Not deployed: .vercelignore excludes tools/.
"""
import html, os, re, sys

sys.path.insert(0, os.path.dirname(__file__))
from fundamentals_graphics import GRAPHICS  # noqa: E402

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# note name -> (page, EN title, ZH title)
PAGES = [
    ("00_Fundamentals_Roadmap", "fundamentals.html", "Fundamentals Roadmap", "基礎路線圖"),
    ("01_training_basics", "f1-training.html", "Training Basics", "訓練基礎"),
    ("02_activation_functions", "f2-activations.html", "Activation Functions", "激活函數"),
    ("03_learning_rate_and_cosine_scheduling", "f3-learning-rate.html", "Learning Rate & Cosine Scheduling", "學習率與餘弦排程"),
    ("04_adam_vs_adamw", "f4-adamw.html", "Adam vs AdamW", "Adam vs AdamW"),
    ("05_normalization_and_initialization", "f5-normalization.html", "Normalization & Initialization", "正規化與初始化"),
    ("06_overfitting_and_generalization", "f6-overfitting.html", "Overfitting & Generalization", "過擬合與泛化"),
    ("07_regularization", "f7-regularization.html", "Regularization", "正則化"),
    ("08_evaluation_metrics", "f8-metrics.html", "Evaluation Metrics", "評估指標"),
    ("09_hyperparameter_tuning", "f9-tuning.html", "Hyperparameter Tuning", "超參數調整"),
]
LINKS = {n: (p, en, zh) for n, p, en, zh in PAGES}
LINKS["1 - The Transformer Architecture"] = ("transformer.html", "The Transformer Architecture", "Transformer 架構")
LINKS["Machine Learning - Index"] = ("index.html", "Home", "首頁")
# notes that have no page on the site yet: rendered as plain text
PLAIN = {"qwen_architecture": ("Qwen architecture", "Qwen 架構"), "model_quantization": ("model quantization", "模型量化")}

PH = "\x00{}\x00"


def inline(text, lang):
    """Markdown inline -> HTML. Code and math are protected first."""
    keep = []

    def stash(s):
        keep.append(s)
        return PH.format(len(keep) - 1)

    text = re.sub(r"`([^`]+)`", lambda m: stash("<code>%s</code>" % html.escape(m.group(1))), text)
    text = re.sub(r"\$\$(.+?)\$\$", lambda m: stash("$$%s$$" % html.escape(m.group(1), quote=False)), text)
    text = re.sub(r"(?<![\\$])\$(?!\s)(.+?)(?<![\s\\])\$", lambda m: stash("\\(%s\\)" % html.escape(m.group(1), quote=False)), text)
    text = html.escape(text, quote=False)

    def wiki(m):
        target, alias = m.group(1), m.group(2)
        if target in LINKS:
            page, en, zh = LINKS[target]
            return stash('<a href="%s">%s</a>' % (page, html.escape(alias or (zh if lang == "zh" else en))))
        en, zh = PLAIN.get(target, (target, target))
        return html.escape(alias or (zh if lang == "zh" else en))

    text = re.sub(r"\[\[([^\]|]+)(?:\|([^\]]+))?\]\]", wiki, text)
    text = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<a href="\2">\1</a>', text)
    text = re.sub(r"\*\*(.+?)\*\*", r"<strong>\1</strong>", text)
    text = re.sub(r"(?<![\w*])\*(?!\s)(.+?)(?<!\s)\*(?![\w*])", r"<em>\1</em>", text)
    while "\x00" in text:
        text = re.sub("\x00(\\d+)\x00", lambda m: keep[int(m.group(1))], text)
    return text


def split_row(line):
    line = line.strip().strip("|").replace("\\|", "\x01")
    return [c.strip().replace("\x01", "|") for c in line.split("|")]


def blocks(md, lang):
    """Markdown block level -> HTML string."""
    out, lines, i = [], md.split("\n"), 0
    para = []

    def flush():
        if para:
            out.append("<p>%s</p>" % inline(" ".join(para), lang))
            para.clear()

    while i < len(lines):
        line = lines[i]
        s = line.strip()
        if s.startswith("```"):
            flush()
            lang_tag = s[3:].strip()
            j = i + 1
            while not lines[j].strip().startswith("```"):
                j += 1
            body = "\n".join(lines[i + 1:j])
            # ASCII sketches and mermaid are replaced by the page's real graphics
            if lang_tag == "mermaid" or (not lang_tag and re.search("[│╮╰─╱]", body)):
                pass
            else:
                cls = ' class="language-%s"' % (lang_tag or "plaintext")
                out.append("<pre><code%s>%s\n</code></pre>" % (cls, html.escape(body)))
            i = j + 1
            continue
        if s.startswith("$$"):
            flush()
            if s.endswith("$$") and len(s) > 4:
                body = s
                i += 1
            else:
                j = i + 1
                while not lines[j].strip().endswith("$$"):
                    j += 1
                body = "\n".join(lines[i:j + 1])
                i = j + 1
            out.append('<div class="math-block">%s</div>' % html.escape(body, quote=False))
            continue
        if not s or s == "---":
            flush()
            i += 1
            continue
        m = re.match(r"(#{1,4}) (.*)", s)
        if m:
            flush()
            n = len(m.group(1))
            out.append("<h%d>%s</h%d>" % (n, inline(m.group(2), lang), n))
            i += 1
            continue
        if s.startswith("|"):
            flush()
            rows = []
            while i < len(lines) and lines[i].strip().startswith("|"):
                rows.append(split_row(lines[i]))
                i += 1
            head, body = rows[0], [r for r in rows[2:]]
            h = "<table><thead><tr>%s</tr></thead><tbody>" % "".join("<th>%s</th>" % inline(c, lang) for c in head)
            for r in body:
                h += "<tr>%s</tr>" % "".join("<td>%s</td>" % inline(c, lang) for c in r)
            out.append(h + "</tbody></table>")
            continue
        if re.match(r"[-*] ", s) or re.match(r"\d+\. ", s):
            flush()
            ordered = bool(re.match(r"\d+\. ", s))
            items = []  # [text, [sub-items], sub-list ordered?]; one nesting level (indent >= 2)
            while i < len(lines) and (re.match(r"\s*([-*]|\d+\.) ", lines[i])):
                ind = len(lines[i]) - len(lines[i].lstrip())
                text = re.sub(r"^\s*([-*]|\d+\.) ", "", lines[i])
                if ind >= 2 and items:
                    items[-1][1].append(text)
                    items[-1][2] = bool(re.match(r"\s*\d+\. ", lines[i]))
                else:
                    items.append([text, [], False])
                i += 1
            tag = "ol" if ordered else "ul"
            def li(t, subs, sub_ordered):
                inner = inline(t, lang)
                if subs:
                    st = "ol" if sub_ordered else "ul"
                    inner += "<%s>%s</%s>" % (st, "".join("<li>%s</li>" % inline(x, lang) for x in subs), st)
                return "<li>%s</li>" % inner
            out.append("<%s>%s</%s>" % (tag, "".join(li(*it) for it in items), tag))
            continue
        if s.startswith(">"):
            flush()
            q = []
            while i < len(lines) and lines[i].strip().startswith(">"):
                q.append(lines[i].strip().lstrip(">").strip())
                i += 1
            out.append('<div class="callout warn">%s</div>' % inline(" ".join(q), lang))
            continue
        m = re.match(r"!\[\[([^\]]+)\]\]", s)
        if m:
            flush()
            cap = ""
            if i + 1 < len(lines) and re.match(r"\*.+\*$", lines[i + 1].strip()):
                cap = "<figcaption>%s</figcaption>" % inline(lines[i + 1].strip()[1:-1], lang)
                i += 1
            out.append('<figure class="fig-img"><img src="assets/img/%s" alt="" loading="lazy">%s</figure>' % (m.group(1), cap))
            i += 1
            continue
        if s.startswith("<details"):
            flush()
            out.append('<details class="qa">')
            i += 1
            continue
        if s.startswith("</details") or s.startswith("<summary"):
            flush()
            out.append(s if s.startswith("<summary") else "</details>")
            i += 1
            continue
        para.append(s)
        i += 1
    flush()
    return "\n".join(out)


def halves(path):
    s = open(path, encoding="utf-8").read()
    en = re.search(r'<div class="lang-en">\n(.*?)\n</div>\s*\n<div class="lang-zh">', s, re.S).group(1)
    zh = re.search(r'<div class="lang-zh">\n(.*)\n</div>\s*$', s, re.S).group(1)
    return en, zh


def sections(md):
    """[preamble, '## 1 ...', '## 2 ...', ...]; the H1 is dropped (the page builds its own)."""
    md = re.sub(r"^# .*\n", "", md, count=1, flags=re.M)
    parts = re.split(r"(?m)^(?=## )", md)
    return parts


HEAD = """<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="title-zh" content="{title_zh}" />
  <script>try{{var l=new URLSearchParams(location.search).get("lang")||localStorage.getItem("lang");if(l==="zh"){{document.documentElement.classList.add("lang-zh-mode");document.documentElement.lang="zh-Hant";}}}}catch(e){{}}</script>
  <title>{title_en}</title>
  <link rel="stylesheet" href="assets/style.css" />
  <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.css" crossorigin="anonymous" />
  <link rel="stylesheet" href="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/styles/atom-one-dark.min.css" />
</head>
<body>
  <!-- Generated by tools/build_fundamentals.py from the Obsidian notes. Edit the notes or the graphics file, then rebuild. -->
  <button class="menu-toggle" aria-label="Menu">☰</button>
  <aside id="sidebar"></aside>
  <main>
    <article>
"""
FOOT = """
    </article>
  </main>

  <script src="https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/katex.min.js"></script>
  <script defer src="https://cdn.jsdelivr.net/npm/katex@0.16.9/dist/contrib/auto-render.min.js"></script>
  <script src="assets/site.js"></script>
  <script src="assets/fundamentals.js"></script>
</body>
</html>
"""


def bi(en, zh):
    return '<span class="lang-en">%s</span><span class="lang-zh">%s</span>' % (en, zh)


def build(notes_dir):
    for k, (note, page, t_en, t_zh) in enumerate(PAGES):
        en, zh = halves(os.path.join(notes_dir, note + ".md"))
        se, sz = sections(en), sections(zh)
        assert len(se) == len(sz), (note, len(se), len(sz))
        num = "" if k == 0 else "F%d · " % k
        title_en = "%s%s · ML Study Notes" % (num, t_en)
        title_zh = "%s%s · 機器學習筆記" % (num, t_zh)
        body = ['      <div class="eyebrow">%s</div>' % bi(
            "Fundamentals" + (" · Chapter F%d" % k if k else ""), "機器學習基礎" + (" · 第 F%d 章" % k if k else ""))]
        body.append("      <h1>%s</h1>" % bi(num + t_en, num + t_zh))
        g = GRAPHICS.get(page, {})
        for idx, (a, b) in enumerate(zip(se, sz)):
            if a.strip():
                body.append('<div class="lang-en">\n%s\n</div>\n<div class="lang-zh">\n%s\n</div>' % (blocks(a, "en"), blocks(b, "zh")))
            if idx in g:
                body.append(g[idx])
        prev_ = PAGES[k - 1] if k > 0 else ("", "index.html", "Home / Overview", "首頁 / 總覽")
        next_ = PAGES[k + 1] if k + 1 < len(PAGES) else ("", "transformer.html", "1 · Transformer Architecture", "1 · Transformer 架構")
        pn = lambda p, j: ("F%d · " % j if 0 < j <= 8 and p[1].startswith("f") and p[1] != "fundamentals.html" else "")
        body.append(
            '      <div class="page-nav">\n'
            '        <a href="%s"><span>%s</span> %s</a>\n'
            '        <a class="next" href="%s"><span>%s</span> %s</a>\n'
            "      </div>" % (
                prev_[1], bi("← Previous", "← 上一頁"), bi(pn(prev_, k - 1) + prev_[2], pn(prev_, k - 1) + prev_[3]),
                next_[1], bi("Next →", "下一頁 →"), bi(pn(next_, k + 1) + next_[2], pn(next_, k + 1) + next_[3])))
        out = HEAD.format(title_en=html.escape(title_en), title_zh=html.escape(title_zh)) + "\n".join(body) + FOOT
        open(os.path.join(ROOT, page), "w", encoding="utf-8").write(out)
        print("wrote", page, "sections:", len(se), "graphics:", sorted(g))


if __name__ == "__main__":
    build(sys.argv[1])
