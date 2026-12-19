"""Graphics for the Fundamentals pages: GRAPHICS[page][section_index] = HTML.

Section 0 is the text before the first "## " heading; section k is the k-th "## " section.
Interactive demos are drawn by assets/fundamentals.js (each looks up its own canvas id).
"""


def bi(en, zh):
    return '<span class="lang-en">%s</span><span class="lang-zh">%s</span>' % (en, zh)


def demo(id_, title_en, title_zh, inner, note_en="", note_zh=""):
    note = '\n        <div class="readout">%s</div>' % bi(note_en, note_zh) if note_en else ""
    return (
        '      <div class="demo" id="%s">\n'
        '        <div class="demo-head"><h4>%s</h4><span class="badge">%s</span></div>\n'
        "%s%s\n"
        "      </div>" % (id_, bi(title_en, title_zh), bi("Interactive", "互動"), inner, note)
    )


def rng(id_, en, zh, lo, hi, step, val):
    return ('          <label>%s <input type="range" id="%s" min="%s" max="%s" step="%s" value="%s"><output id="%sOut"></output></label>'
            % (bi(en, zh), id_, lo, hi, step, val, id_))


def chk(id_, en, zh, on=False):
    return '          <label class="chk"><input type="checkbox" id="%s"%s> %s</label>' % (id_, " checked" if on else "", bi(en, zh))


def btn(id_, en, zh, on=False, data=""):
    return '          <button class="btn%s" id="%s"%s>%s</button>' % (" on" if on else "", id_, data, bi(en, zh))


def controls(*items):
    return '        <div class="controls">\n%s\n        </div>' % "\n".join(items)


def canvas(id_):
    return '        <canvas id="%s"></canvas>' % id_


# ---------- Roadmap: the four stages ----------
def stage(n, en, zh, chips):
    links = "".join('<a class="chip" href="%s">%s</a>' % (h, bi(e, z)) for h, e, z in chips)
    return ('<div class="stage"><div class="stage-num">%d</div><h3>%s</h3><div class="chips">%s</div></div>'
            % (n, bi(en, zh), links))


ROADMAP = (
    '      <figure class="stages">\n'
    + '<div class="stage-arrow">→</div>'.join([
        stage(1, "Model &amp; training", "模型與訓練", [("f1-training.html", "F1 · Training basics", "F1 · 訓練基礎"), ("f2-activations.html", "F2 · Activations", "F2 · 激活函數")]),
        stage(2, "Optimization", "優化", [("f3-learning-rate.html", "F3 · Learning rate", "F3 · 學習率"), ("f4-adamw.html", "F4 · Adam vs AdamW", "F4 · Adam vs AdamW")]),
        stage(3, "Stability", "穩定性", [("f5-normalization.html", "F5 · Norm &amp; init", "F5 · 正規化與初始化")]),
        stage(4, "Generalization &amp; evaluation", "泛化與評估", [("f6-overfitting.html", "F6 · Overfitting", "F6 · 過擬合"), ("f7-regularization.html", "F7 · Regularization", "F7 · 正則化"), ("f8-metrics.html", "F8 · Metrics", "F8 · 評估指標")]),
        stage(5, "Tuning", "調參", [("f9-tuning.html", "F9 · Tuning", "F9 · 超參數調整")]),
    ])
    + '\n        <figcaption>%s</figcaption>\n      </figure>' % bi(
        "The five stages of the path. Weight decay links them: a regularizer (F7) that lives inside the optimizer (F4). F9 puts everything together.",
        "學習路徑的五個階段。權重衰減把它們串在一起：它是一種正則化（F7），卻實作在優化器裡（F4）。F9 把全部串起來。")
)

# ---------- F1 ----------
F1_LOSS = demo("lossDemo", "Loss shapes: how hard each loss punishes an error", "Loss 的形狀：各種 loss 如何懲罰誤差",
    canvas("lossCanvas") + "\n" + controls(
        btn("lossReg", "Regression losses", "迴歸 loss", True), btn("lossCls", "Classification losses", "分類 loss"),
        rng("lossDelta", "Huber δ", "Huber δ", 0.2, 3, 0.1, 1), rng("lossGamma", "Focal γ", "Focal γ", 0, 5, 0.5, 2)),
    "Regression: x-axis is the error y − ŷ. Classification: x-axis is the probability given to the true class; focal loss flattens the easy, confident end.",
    "迴歸：橫軸是誤差 y − ŷ。分類：橫軸是模型給正確類別的機率；focal loss 會把簡單、有把握的那一端壓平。")

F1_GD = demo("gdDemo", "Gradient descent on a 2-D loss surface", "在 2D loss 曲面上做梯度下降",
    canvas("gdCanvas") + "\n" + controls(
        rng("gdLr", "Learning rate η", "學習率 η", 0.005, 0.2, 0.005, 0.05),
        rng("gdBeta", "Momentum β", "動量 β", 0, 0.95, 0.05, 0),
        rng("gdSteps", "Steps", "步數", 5, 150, 5, 60),
        btn("gdRun", "▶ Replay", "▶ 重播")),
    "Click anywhere on the surface to start from there. The valley is 12× steeper across than along, so plain GD zig-zags; momentum smooths the path. Above η ≈ 0.167 the steep direction diverges.",
    "點擊曲面任一處即可從該點出發。這個山谷橫向比縱向陡 12 倍，所以單純的 GD 會走鋸齒；動量能讓路徑變平滑。η 超過約 0.167 時，陡峭方向會發散。")

F1_BACKPROP = """      <figure>
        <svg viewBox="0 0 760 270" role="img" aria-label="Backpropagation on a tiny computational graph">
          <defs><marker id="arF" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#6ea8fe"/></marker>
          <marker id="arB" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#f0a36b"/></marker></defs>
          <rect class="dgm-box" x="20" y="60" width="80" height="44" rx="8"/><text class="dgm-title" x="60" y="80" text-anchor="middle">x = 2</text><text class="dgm-text-sm" x="60" y="96" text-anchor="middle">input</text>
          <rect class="dgm-box" x="20" y="150" width="80" height="44" rx="8"/><text class="dgm-title" x="60" y="170" text-anchor="middle">w = 0.5</text><text class="dgm-text-sm" x="60" y="186" text-anchor="middle">weight</text>
          <rect class="dgm-accent" x="160" y="104" width="100" height="48" rx="10"/><text class="dgm-title" x="210" y="125" text-anchor="middle">z = w·x</text><text class="dgm-text-sm" x="210" y="142" text-anchor="middle">= 1.0</text>
          <rect class="dgm-accent2" x="330" y="104" width="110" height="48" rx="10"/><text class="dgm-title" x="385" y="125" text-anchor="middle">a = ReLU(z)</text><text class="dgm-text-sm" x="385" y="142" text-anchor="middle">= 1.0</text>
          <rect class="dgm-accent3" x="510" y="104" width="120" height="48" rx="10"/><text class="dgm-title" x="570" y="125" text-anchor="middle">L = (a − y)²</text><text class="dgm-text-sm" x="570" y="142" text-anchor="middle">y = 3 → L = 4</text>
          <path d="M100 82 C130 82,140 115,158 120" class="dgm-line-accent" marker-end="url(#arF)"/>
          <path d="M100 172 C130 172,140 140,158 136" class="dgm-line-accent" marker-end="url(#arF)"/>
          <path d="M260 118 L328 118" class="dgm-line-accent" marker-end="url(#arF)"/>
          <path d="M440 118 L508 118" class="dgm-line-accent" marker-end="url(#arF)"/>
          <path d="M510 142 L442 142" class="dgm-line-3" marker-end="url(#arB)"/>
          <path d="M330 142 L262 142" class="dgm-line-3" marker-end="url(#arB)"/>
          <path d="M160 146 C140 160,125 172,102 178" class="dgm-line-3" marker-end="url(#arB)"/>
          <text class="dgm-text-sm" x="476" y="166" text-anchor="middle" fill="#f0a36b">∂L/∂a = 2(a−y) = −4</text>
          <text class="dgm-text-sm" x="296" y="166" text-anchor="middle" fill="#f0a36b">∂a/∂z = 1 (z&gt;0)</text>
          <text class="dgm-text-sm" x="150" y="215" text-anchor="middle" fill="#f0a36b">∂z/∂w = x = 2</text>
          <text class="dgm-title lang-en" x="380" y="30" text-anchor="middle" fill="#6ea8fe">forward: compute and cache values →</text>
          <text class="dgm-title lang-zh" x="380" y="30" text-anchor="middle" fill="#6ea8fe">前向：計算並快取數值 →</text>
          <text class="dgm-title lang-en" x="420" y="250" text-anchor="middle" fill="#f0a36b">← backward: multiply local gradients (chain rule)   ∂L/∂w = −4 · 1 · 2 = −8</text>
          <text class="dgm-title lang-zh" x="420" y="250" text-anchor="middle" fill="#f0a36b">← 反向：把局部梯度相乘（鏈鎖律）   ∂L/∂w = −4 · 1 · 2 = −8</text>
        </svg>
        <figcaption>%s</figcaption>
      </figure>""" % bi(
    "Backprop on a one-neuron network. The gradient −8 is negative, so gradient descent increases w, which raises a toward the target y = 3.",
    "單一神經元網路上的反向傳播。梯度 −8 是負的，所以梯度下降會增大 w，使 a 往目標 y = 3 靠近。")

# ---------- F2 ----------
F2_RELUSUM = demo("reluSumDemo", "Why non-linearity: stacking ReLUs bends a line into a curve", "為什麼需要非線性：疊加 ReLU 能把直線彎成曲線",
    canvas("reluSumCanvas") + "\n" + controls(rng("reluSumK", "Hidden ReLU units", "隱藏 ReLU 單元數", 0, 16, 1, 3)),
    "A 1-hidden-layer network ŷ = Σ vᵢ·ReLU(x − bᵢ) + c, fit by least squares to the dashed target. With 0 units it is a straight line, which is all a stack of linear layers can ever be.",
    "單一隱藏層網路 ŷ = Σ vᵢ·ReLU(x − bᵢ) + c，以最小平方法擬合虛線目標。0 個單元時它只是一條直線，而這正是任何線性層堆疊所能表示的全部。")

F2_ACT = demo("actDemo", "Activation explorer: function and gradient", "激活函數探索器：函數與梯度",
    canvas("actCanvas") + "\n" + '        <div class="controls" id="actBtns"></div>\n' + controls(chk("actDeriv", "show derivative (dashed)", "顯示導數（虛線）", True)),
    "Hover over the plot to read values. Where the dashed derivative is near 0, the unit is saturated and passes almost no gradient back.",
    "將滑鼠移到圖上讀取數值。虛線導數接近 0 的區域代表該單元已飽和，幾乎無法往回傳遞梯度。")

# ---------- F3 ----------
F3_LR = demo("lrDemo", "Step size on a simple bowl: too small, right, too big", "簡單碗狀函數上的步伐：太小、剛好、太大",
    canvas("lrCanvas") + "\n" + controls(rng("lrEta", "Learning rate η", "學習率 η", 0.02, 1.1, 0.01, 0.15),
        btn("lrSmall", "too low", "太低"), btn("lrGood", "about right", "剛好"), btn("lrOsc", "oscillates", "震盪"), btn("lrBig", "diverges", "發散")),
    "Loss L(w) = w², gradient 2w, so each step multiplies w by (1 − 2η). Above η = 0.5 the iterate overshoots and flips sides; above η = 1 it grows every step.",
    "Loss L(w) = w²，梯度 2w，所以每一步 w 都乘上 (1 − 2η)。η 超過 0.5 時會越過最低點、在兩側來回；超過 1 時每一步都會變大。")

F3_SCHED = demo("schedDemo", "Learning-rate schedules", "學習率排程",
    canvas("schedCanvas") + "\n" + '        <div class="controls" id="schedBtns"></div>\n' + controls(
        rng("schedWarm", "Warmup (% of steps)", "Warmup（佔總步數 %）", 0, 30, 1, 5),
        rng("schedMin", "η_min / η_max", "η_min / η_max", 0, 0.5, 0.01, 0.05),
        rng("schedCycles", "SGDR restarts", "SGDR 重啟次數", 1, 6, 1, 3)),
    "Hover to read the learning rate at any step. Compare how suddenly each schedule changes: step decay drops 10× at once, cosine never jumps.",
    "將滑鼠移到圖上讀取任一步的學習率。比較各排程變化的劇烈程度：step decay 一次掉 10 倍，cosine 則從不跳躍。")

# ---------- F4 ----------
F4_FLOW = """      <figure>
        <svg viewBox="0 0 760 250" role="img" aria-label="Where weight decay enters Adam and AdamW">
          <defs><marker id="arW" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#9aa7b4"/></marker></defs>
          <text class="dgm-title" x="20" y="36">Adam + L2</text>
          <rect class="dgm-box" x="130" y="16" width="90" height="34" rx="8"/><text class="dgm-text" x="175" y="38" text-anchor="middle">∇L</text>
          <rect class="dgm-accent3" x="250" y="16" width="90" height="34" rx="8"/><text class="dgm-text" x="295" y="38" text-anchor="middle">+ λw</text>
          <rect class="dgm-box" x="370" y="16" width="110" height="34" rx="8"/><text class="dgm-text" x="425" y="38" text-anchor="middle">m, v</text>
          <rect class="dgm-accent" x="510" y="16" width="110" height="34" rx="8"/><text class="dgm-text" x="565" y="38" text-anchor="middle">m̂ / (√v̂ + ε)</text>
          <rect class="dgm-box" x="650" y="16" width="90" height="34" rx="8"/><text class="dgm-text" x="695" y="38" text-anchor="middle">w −= η·( )</text>
          <path d="M220 33 L248 33" class="dgm-line" marker-end="url(#arW)"/><path d="M340 33 L368 33" class="dgm-line" marker-end="url(#arW)"/><path d="M480 33 L508 33" class="dgm-line" marker-end="url(#arW)"/><path d="M620 33 L648 33" class="dgm-line" marker-end="url(#arW)"/>
          <text class="dgm-text-sm lang-en" x="420" y="76" text-anchor="middle" fill="#f0a36b">λw is mixed into the gradient, so it is also divided by √v: big-gradient weights barely decay</text>
          <text class="dgm-text-sm lang-zh" x="420" y="76" text-anchor="middle" fill="#f0a36b">λw 被混進梯度，因此也被 √v 除：梯度大的權重幾乎不衰減</text>

          <text class="dgm-title" x="20" y="150">AdamW</text>
          <rect class="dgm-box" x="130" y="130" width="90" height="34" rx="8"/><text class="dgm-text" x="175" y="152" text-anchor="middle">∇L</text>
          <rect class="dgm-box" x="370" y="130" width="110" height="34" rx="8"/><text class="dgm-text" x="425" y="152" text-anchor="middle">m, v</text>
          <rect class="dgm-accent" x="510" y="130" width="110" height="34" rx="8"/><text class="dgm-text" x="565" y="152" text-anchor="middle">m̂ / (√v̂ + ε)</text>
          <rect class="dgm-box" x="650" y="130" width="90" height="34" rx="8"/><text class="dgm-text" x="695" y="152" text-anchor="middle">w −= η·( )</text>
          <rect class="dgm-accent2" x="510" y="190" width="110" height="34" rx="8"/><text class="dgm-text" x="565" y="212" text-anchor="middle">+ λw</text>
          <path d="M220 147 L368 147" class="dgm-line" marker-end="url(#arW)"/><path d="M480 147 L508 147" class="dgm-line" marker-end="url(#arW)"/><path d="M620 147 L648 147" class="dgm-line" marker-end="url(#arW)"/>
          <path d="M620 207 C650 207,690 190,695 166" class="dgm-line-2" marker-end="url(#arW)"/>
          <text class="dgm-text-sm lang-en" x="320" y="212" text-anchor="middle" fill="#7ee7c7">decay skips the adaptive scaling: every weight shrinks at rate ηλ</text>
          <text class="dgm-text-sm lang-zh" x="320" y="212" text-anchor="middle" fill="#7ee7c7">衰減繞過自適應縮放：每個權重都以 ηλ 的比率縮小</text>
        </svg>
        <figcaption>%s</figcaption>
      </figure>""" % bi("The only difference between the two optimizers is where λw enters the update.",
                         "兩個優化器唯一的差別，就是 λw 進入更新的位置。")

F4_DECAY = demo("decayDemo", "How much does each weight actually decay?", "每個權重實際衰減了多少？",
    canvas("decayCanvas") + "\n" + controls(rng("decayLam", "Weight decay λ", "權重衰減 λ", 0.001, 0.1, 0.001, 0.01),
        rng("decaySteps", "Steps", "步數", 100, 5000, 100, 1000)),
    "Six weights start at w = 1 with very different gradient sizes (noise only, no pull from the data). Bars show the weight left after the decay term alone acts for the chosen number of steps, with η = 10⁻³.",
    "六個權重都從 w = 1 開始，但梯度大小差異很大（只有雜訊，資料本身不拉動它們）。長條顯示在 η = 10⁻³ 下，只有衰減項作用指定步數後剩下的權重。")

# ---------- F5 ----------
F5_INIT = demo("initDemo", "Signal through a deep network: activation std per layer", "訊號穿過深層網路：每一層激活值的標準差",
    canvas("initCanvas") + "\n" + controls(btn("initRelu", "ReLU", "ReLU", True), btn("initTanh", "tanh", "tanh"),
        rng("initDepth", "Layers", "層數", 5, 40, 1, 20)),
    "A real forward pass through random 128-wide layers (64 samples). Good init keeps the std flat; too small vanishes to 0, too large explodes (ReLU) or saturates at ±1 (tanh).",
    "實際讓 64 筆樣本前向通過寬度 128 的隨機層。好的初始化讓標準差保持平穩；太小會消失到 0，太大則會爆炸（ReLU）或在 ±1 飽和（tanh）。")

F5_NORM = demo("normDemo", "What each normalization layer averages over", "各種正規化層在哪些維度上取平均",
    canvas("normCanvas") + "\n" + controls(rng("normGroups", "GroupNorm groups", "GroupNorm 組數", 1, 6, 1, 2)),
    "Each cube is an activation tensor: N samples × C channels × H·W positions. The highlighted block shares one mean and variance.",
    "每個立方體都是一個激活張量：N 個樣本 × C 個通道 × H·W 個位置。著色的區塊共用同一組平均值與變異數。")

# ---------- F6 ----------
F6_POLY = demo("polyDemo", "Underfit, good fit, overfit: polynomial regression", "欠擬合、剛好、過擬合：多項式迴歸",
    canvas("polyCanvas") + "\n" + controls(rng("polyDeg", "Polynomial degree", "多項式次數", 0, 15, 1, 3),
        chk("polyVar", "show fits on 8 other training samples (variance)", "顯示在另外 8 組訓練資料上的擬合（變異）"),
        btn("polyNew", "New sample", "重新抽樣")),
    "20 noisy training points (filled) and 20 validation points (hollow) from the same curve. Left: the fit. Right: train and validation error for every degree; the best checkpoint is the validation minimum.",
    "20 個有雜訊的訓練點（實心）與 20 個驗證點（空心），來自同一條曲線。左：擬合結果。右：每個次數的訓練與驗證誤差；最佳模型在驗證誤差的最低點。")

# ---------- F7 ----------
F7_GEO = demo("geoDemo", "Why L1 gives sparse weights and L2 does not", "為什麼 L1 會產生稀疏權重，L2 不會",
    canvas("geoCanvas") + "\n" + controls(rng("geoT", "Constraint size t (smaller = stronger λ)", "約束大小 t（越小 = λ 越強）", 0.15, 2.2, 0.05, 0.5)),
    "Ellipses are contours of the data loss around its best point w*. Regularizing is like staying inside the green region. The diamond's corners lie on the axes, so the L1 solution often lands exactly on w₂ = 0.",
    "橢圓是資料 loss 在最佳點 w* 周圍的等高線。加正則化就像被限制在綠色區域內。菱形的角落位於座標軸上，因此 L1 的解常常剛好落在 w₂ = 0。")

F7_DROP = demo("dropDemo", "Dropout: a different thinned network every step", "Dropout：每一步都是不同的稀疏子網路",
    canvas("dropCanvas") + "\n" + controls(rng("dropP", "Drop probability p", "丟棄機率 p", 0, 0.8, 0.05, 0.3),
        btn("dropResample", "New mask (next step)", "新遮罩（下一步）"), btn("dropTrain", "train mode", "訓練模式", True), btn("dropEval", "eval mode", "推論模式")),
    "In train mode each hidden unit is zeroed with probability p and the survivors are scaled by 1/(1 − p), so the expected activation is unchanged. In eval mode every unit is used and nothing is scaled.",
    "訓練模式下，每個隱藏單元以機率 p 被歸零，留下的單元乘上 1/(1 − p)，使激活值的期望不變。推論模式下所有單元都會使用，也不做縮放。")

# ---------- F8 ----------
F8_THR = demo("thrDemo", "Threshold explorer: confusion matrix, PR and ROC", "閾值探索器：混淆矩陣、PR 與 ROC",
    canvas("thrCanvas") + "\n" + controls(rng("thrT", "Threshold t", "閾值 t", 0.02, 0.98, 0.01, 0.5),
        rng("thrSep", "Class separation", "類別分離度", 0.5, 4, 0.1, 2),
        rng("thrPos", "Positives (%)", "正樣本比例（%）", 1, 50, 1, 10)) +
    '\n        <div class="thr-out"><div id="thrCM"></div><div id="thrMetrics"></div></div>',
    "1,000 samples. Slide t to trade recall for precision. Then shrink the positive share: ROC-AUC stays put while the PR curve and precision collapse, which is why PR/AP is preferred for rare positives.",
    "共 1,000 筆樣本。拖動 t 在召回率與精確率之間取捨。接著把正樣本比例調小：ROC-AUC 幾乎不變，PR 曲線與精確率卻大幅下滑，這正是正樣本稀少時偏好 PR/AP 的原因。")

# ---------- F9 ----------
def _t(x, y, en, zh, cls="dgm-text", extra=""):
    return ('<text class="%s lang-en" x="%s" y="%s" text-anchor="middle"%s>%s</text>'
            '<text class="%s lang-zh" x="%s" y="%s" text-anchor="middle"%s>%s</text>' % (cls, x, y, extra, en, cls, x, y, extra, zh))


def _box(x, y, w, h, n, l1, l2, cls="dgm-box"):
    cx = x + w / 2
    return ('<rect class="%s" x="%s" y="%s" width="%s" height="%s" rx="9"/>' % (cls, x, y, w, h)
            + _t(cx, y + 22, "%d · %s" % (n, l1[0]), "%d · %s" % (n, l1[1]))
            + _t(cx, y + 40, l2[0], l2[1], "dgm-text-sm"))


_steps = [
    (("Known recipe", "已知設定"), ("copy a similar setup", "複製相似設定")),
    (("Sanity check", "健全性檢查"), ("overfit 1 small batch", "過擬合一個小 batch")),
    (("LR range test", "LR range test"), ("~10× below the min", "取最低點的 1/10")),
    (("Full baseline", "完整 baseline"), ("log config + seed", "記錄設定與 seed")),
    (("Read curves", "解讀曲線"), ("train + val loss", "訓練 + 驗證 loss")),
]
_flow = []
for k, (l1, l2) in enumerate(_steps):
    _flow.append(_box(12 + k * 150, 30, 136, 54, k + 1, l1, l2, "dgm-accent" if k == 4 else "dgm-box"))
    if k:
        _flow.append('<path d="M%d 57 L%d 57" class="dgm-line" marker-end="url(#arT)"/>' % (12 + k * 150 - 14, 12 + k * 150 - 2))


def _out(x, cls, title, fix, last):
    cx = x + 68
    return ('<rect class="%s" x="%d" y="160" width="136" height="74" rx="9"/>' % (cls, x)
            + _t(cx, 182, title[0], title[1]) + _t(cx, 202, fix[0], fix[1], "dgm-text-sm")
            + _t(cx, 222, last[0], last[1], "dgm-text-sm", ' fill="#9aa7b4"'))


F9_FLOW = """      <figure>
        <svg viewBox="0 0 760 260" role="img" aria-label="A practical tuning loop">
          <defs><marker id="arT" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#9aa7b4"/></marker></defs>
          %s
          <path d="M230 84 L230 108" class="dgm-line" marker-end="url(#arT)"/>
          %s
          <path d="M650 84 C650 130, 380 120, 380 158" class="dgm-line" marker-end="url(#arT)"/>
          <path d="M665 84 C665 125, 530 125, 530 158" class="dgm-line" marker-end="url(#arT)"/>
          <path d="M680 84 L680 158" class="dgm-line" marker-end="url(#arT)"/>
          %s%s%s
          %s%s%s
          %s
        </svg>
        <figcaption>%s</figcaption>
      </figure>""" % (
    "\n          ".join(_flow),
    _t(230, 124, "can't → it's a bug, not tuning", "做不到 → 是 bug，不是調參", "dgm-text-sm", ' fill="#f47067"'),
    _out(312, "dgm-accent3", ("Underfitting", "欠擬合"), ("bigger · longer · ↑ lr", "加大 · 更久 · ↑ lr"), ("↺ fix one thing, rerun", "↺ 修正一項後重跑")),
    _out(462, "dgm-accent2", ("Overfitting", "過擬合"), ("more data · wd · dropout", "更多資料 · wd · dropout"), ("↺ fix one thing, rerun", "↺ 修正一項後重跑")),
    _out(612, "dgm-box", ("Good on val", "驗證集表現好"), ("test set once", "只測一次測試集"), ("then stop", "然後結束")),
    _t(420, 132, "both high", "兩者都高", "dgm-text-sm", ' fill="#f0a36b"'),
    _t(560, 146, "val ↑", "驗證 ↑", "dgm-text-sm", ' fill="#7ee7c7"'),
    _t(712, 126, "good", "良好", "dgm-text-sm", ' fill="#9aa7b4"'),
    "",
    bi("The tuning loop. Steps 1–3 are cheap and catch most problems; then iterate between a full run and the curves, one change at a time.",
       "調參迴圈。步驟 1–3 成本低，能抓出大部分問題；之後在完整訓練與曲線之間反覆迭代，一次只改一件事。"))

F9_LRF = demo("lrfDemo", "LR range test: sweep the learning rate in one short run", "LR range test：在一次短訓練中掃過學習率",
    canvas("lrfCanvas") + "\n" + controls(rng("lrfBeta", "Smoothing β", "平滑係數 β", 0, 0.98, 0.02, 0.9),
        rng("lrfNoise", "Noise (batch size ↓)", "雜訊（batch 越小越大）", 0.02, 0.4, 0.02, 0.12), btn("lrfNew", "New run", "重新跑一次")),
    "Gray: raw loss per step while the lr grows from 1e-7 to 10. Blue: its exponential moving average. Red dot: the smoothed minimum. Green: the suggested lr, 10× below it, still on the steep downhill part.",
    "灰色：lr 從 1e-7 增加到 10 時每一步的原始 loss。藍色：指數移動平均。紅點：平滑後的最低點。綠色：建議的 lr，比最低點小 10 倍，仍在陡峭的下坡段。")

F9_CURVES = demo("curveDemo", "Read the curves: what is going wrong?", "解讀曲線：哪裡出了問題？",
    canvas("curveCanvas") + "\n" + controls(
        btn("cvGood", "Healthy", "健康", True), btn("cvHigh", "LR too high", "LR 太大"), btn("cvLow", "LR too low", "LR 太小"),
        btn("cvUnder", "Underfitting", "欠擬合"), btn("cvOver", "Overfitting", "過擬合"), btn("cvNoisy", "Batch too small", "Batch 太小")),
    "Each button shows a typical pair of train (blue) and validation (orange) loss curves, with the diagnosis and the fix to try next.",
    "每個按鈕顯示一組典型的訓練（藍）與驗證（橘）loss 曲線，以及診斷結果與下一步可以嘗試的修正。")

F9_SEARCH = demo("searchDemo", "Grid vs random search with the same budget", "相同預算下的網格搜尋 vs 隨機搜尋",
    canvas("searchCanvas") + "\n" + controls(btn("srGrid", "Grid", "網格", True), btn("srRand", "Random", "隨機"),
        rng("srK", "Budget (runs)", "預算（實驗次數）", 2, 6, 1, 3), btn("srNew", "New random draw", "重新隨機抽樣")),
    "Background: validation accuracy. Only the learning rate (x) really matters; dropout (y) barely does. The strip on top projects every run onto the lr axis: a grid repeats the same few lr values, random search tries a new one every run.",
    "背景：驗證準確率。只有學習率（x）真正重要，dropout（y）影響很小。上方的長條把每次實驗投影到 lr 軸：網格一直重複少數幾個 lr 值，隨機搜尋則每次都試新的值。")

# ---------- F6 toolbox ----------
F6_AUG = demo("augDemo", "Data augmentation: one photo, many training examples", "資料增強：一張照片，許多訓練樣本",
    canvas("augCanvas") + "\n" + controls(
        chk("augFlip", "flip", "翻轉", True), chk("augCrop", "random crop", "隨機裁切", True), chk("augRot", "rotate", "旋轉", True),
        chk("augColor", "color jitter", "色彩抖動", True), chk("augCut", "cutout", "Cutout"), chk("augMix", "mixup", "Mixup"),
        btn("augNew", "New batch", "新的一批")),
    "The top-left tile is the original. Every other tile is what the model might see in one epoch. Mixup blends in a second image and mixes the labels by the same ratio.",
    "左上角是原圖，其餘每一格都是模型在某個 epoch 可能看到的版本。Mixup 會混入第二張影像，並以相同比例混合標籤。")

F6_ES = demo("esDemo", "Early stopping: patience and the best checkpoint", "Early stopping：patience 與最佳 checkpoint",
    canvas("esCanvas") + "\n" + controls(rng("esPat", "Patience (epochs)", "Patience（epoch）", 1, 30, 1, 10),
        rng("esNoise", "Val noise", "驗證雜訊", 0, 0.12, 0.01, 0.04), btn("esNew", "New run", "重新跑一次")),
    "Training stops once the validation loss has gone patience epochs without a new best, then the best checkpoint is restored. The faded part is what would have happened had training continued.",
    "當驗證 loss 連續 patience 個 epoch 沒有創新低時就停止訓練，並還原最佳 checkpoint。淡色部分是繼續訓練的話會發生的情況。")

F6_TL = demo("tlDemo", "Transfer learning: what to freeze and what to train", "遷移學習：凍結什麼、訓練什麼",
    canvas("tlCanvas") + "\n" + controls(btn("tlProbe", "Linear probe", "Linear probe", True), btn("tlPartial", "Partial fine-tune", "部分 fine-tune"),
        btn("tlFull", "Full fine-tune", "完整 fine-tune")),
    "A ResNet-50 pretrained on ImageNet with a new 10-class head. Gray blocks are frozen. Bars show each trainable block's learning rate (log scale). Click a cell of the chart to see which strategy fits your data.",
    "一個在 ImageNet 上預訓練的 ResNet-50，接上新的 10 類 head。灰色區塊為凍結。長條表示每個可訓練區塊的學習率（對數尺度）。點選圖表中的格子，看看哪種策略適合你的資料。")

F6_ENS = demo("ensDemo", "Ensembles: averaging overfit models cancels their variance", "Ensemble：平均過擬合的模型能抵消變異",
    canvas("ensCanvas") + "\n" + controls(rng("ensK", "Models in the ensemble K", "Ensemble 模型數 K", 1, 25, 1, 8), btn("ensNew", "New sample", "重新抽樣")),
    "Each faint curve is a degree-9 polynomial fit to a different bootstrap sample of the same 25 points. Individually they overfit; their average (green) is much closer to the true curve.",
    "每條淡色曲線都是對同樣 25 個點的不同 bootstrap 樣本做 9 次多項式擬合。單獨來看都過擬合；它們的平均（綠色）則更接近真實曲線。")

F6_EMA = demo("emaDemo", "Weight EMA: the average sits closer to the bottom", "權重 EMA：平均值更靠近谷底",
    canvas("emaCanvas") + "\n" + controls(rng("emaBeta", "EMA decay β", "EMA 衰減 β", 0.8, 0.995, 0.005, 0.97),
        rng("emaNoise", "Gradient noise", "梯度雜訊", 0.5, 4, 0.1, 2), btn("emaNew", "New run", "重新跑一次")),
    "Noisy SGD (orange) keeps bouncing around the bottom of the valley. The EMA of the same weights (green) follows a smooth path and settles nearer the minimum, at no extra inference cost.",
    "有雜訊的 SGD（橘色）一直在山谷底部來回跳動。同一組權重的 EMA（綠色）走出平滑的路徑，停在更靠近最低點的位置，且不增加推論成本。")

GRAPHICS = {
    "fundamentals.html": {1: ROADMAP},
    "f1-training.html": {1: F1_LOSS, 2: F1_GD, 3: F1_BACKPROP},
    "f2-activations.html": {1: F2_RELUSUM, 2: F2_ACT},
    "f3-learning-rate.html": {1: F3_LR, 3: F3_SCHED},
    "f4-adamw.html": {3: F4_FLOW + "\n" + F4_DECAY},
    "f5-normalization.html": {1: F5_INIT, 3: F5_NORM},
    "f6-overfitting.html": {2: F6_POLY, 7: F6_AUG, 8: F6_ES, 9: F6_TL, 10: F6_ENS + "\n" + F6_EMA},
    "f7-regularization.html": {3: F7_GEO, 4: F7_DROP},
    "f8-metrics.html": {4: F8_THR},
    "f9-tuning.html": {2: F9_FLOW, 3: F9_LRF, 4: F9_CURVES, 6: F9_SEARCH},
}
