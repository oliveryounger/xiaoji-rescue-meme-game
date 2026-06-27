(() => {
  const ROUND_SECONDS = 30;
  const W = 430;
  const H = 620;
  const decisionY = 448;
  const missY = 548;

  const canvas = document.querySelector("#gameCanvas");
  const ctx = canvas.getContext("2d");

  const els = {
    timeValue: document.querySelector("#timeValue"),
    rescueValue: document.querySelector("#rescueValue"),
    viralValue: document.querySelector("#viralValue"),
    comboValue: document.querySelector("#comboValue"),
    rescueBar: document.querySelector("#rescueBar"),
    viralBar: document.querySelector("#viralBar"),
    comboBar: document.querySelector("#comboBar"),
    toast: document.querySelector("#toast"),
    overlay: document.querySelector("#startOverlay"),
    startBtn: document.querySelector("#startBtn"),
    meetingBtn: document.querySelector("#meetingBtn"),
    feverValue: document.querySelector("#feverValue"),
    shareBtn: document.querySelector("#shareBtn"),
    resultDialog: document.querySelector("#resultDialog"),
    resultTitle: document.querySelector("#resultTitle"),
    resultBody: document.querySelector("#resultBody"),
    finalRescue: document.querySelector("#finalRescue"),
    finalViral: document.querySelector("#finalViral"),
    finalCombo: document.querySelector("#finalCombo"),
    finalScore: document.querySelector("#finalScore"),
    copyBtn: document.querySelector("#copyBtn"),
    posterBtn: document.querySelector("#posterBtn"),
    againBtn: document.querySelector("#againBtn"),
  };

  const buckets = Array.from(document.querySelectorAll(".bucket"));

  const cards = [
    { type: "aid", label: "隔离观察", text: "先把被啄的小黄单独隔离", tip: "救援", color: "#43d17a" },
    { type: "aid", label: "补水保温", text: "铺干草、补水、减少惊吓", tip: "救援", color: "#43d17a" },
    { type: "aid", label: "置顶清单", text: "别只艾特，先把办法顶上去", tip: "救援", color: "#43d17a" },
    { type: "aid", label: "问清情况", text: "有没有外伤？现在进食吗？", tip: "救援", color: "#43d17a" },
    { type: "aid", label: "新手提醒", text: "新来的小鸡别马上混强势鸡群", tip: "救援", color: "#43d17a" },
    { type: "quiet", label: "品牌团建", text: "鸡相关业务来评论区集合", tip: "降噪", color: "#6ea7ff" },
    { type: "quiet", label: "甩锅弹幕", text: "别管了，艾特王哥来处理", tip: "降噪", color: "#6ea7ff" },
    { type: "quiet", label: "标题党", text: "三秒看完鸡舍霸凌连续剧", tip: "降噪", color: "#6ea7ff" },
    { type: "quiet", label: "玩梗刷屏", text: "小鸡 KPI 到了，全网上班", tip: "降噪", color: "#6ea7ff" },
    { type: "quiet", label: "跑偏围观", text: "我只想看明星怎么回应", tip: "降噪", color: "#6ea7ff" },
    { type: "meme", label: "温和二创", text: "别艾特王哥，先救鸡", tip: "二创", color: "#ffc856" },
    { type: "meme", label: "四格梗图", text: "玩梗→翻原帖→置顶科普→小黄安全", tip: "二创", color: "#ffc856" },
    { type: "meme", label: "鸡舍班会", text: "先救援，后开会，最后再转发", tip: "二创", color: "#ffc856" },
    { type: "meme", label: "反转文案", text: "我道歉，我先把清单顶上去", tip: "二创", color: "#ffc856" },
  ];

  const state = {
    running: false,
    ended: false,
    t: ROUND_SECONDS,
    last: 0,
    spawn: 0,
    rescue: 60,
    viral: 20,
    combo: 0,
    maxCombo: 0,
    score: 0,
    fever: 0,
    handled: 0,
    correct: 0,
    misses: 0,
    shake: 0,
    toastTimer: 0,
    chosenFlash: null,
    chosenTimer: 0,
    items: [],
    particles: [],
    result: null,
    shareText: "",
  };

  function clamp(n, min = 0, max = 100) {
    return Math.max(min, Math.min(max, n));
  }

  function reset() {
    Object.assign(state, {
      running: false,
      ended: false,
      t: ROUND_SECONDS,
      last: 0,
      spawn: 0,
      rescue: 60,
      viral: 20,
      combo: 0,
      maxCombo: 0,
      score: 0,
      fever: 0,
      handled: 0,
      correct: 0,
      misses: 0,
      shake: 0,
      toastTimer: 0,
      chosenFlash: null,
      chosenTimer: 0,
      items: [],
      particles: [],
      result: null,
      shareText: "",
    });
    els.overlay.classList.remove("hidden");
    els.shareBtn.disabled = true;
    els.meetingBtn.disabled = true;
    updateHud();
    draw(0);
  }

  function start() {
    reset();
    state.running = true;
    state.last = performance.now();
    els.overlay.classList.add("hidden");
    toast("开局：看准弹幕，三键分流。");
    spawnItem(true);
    requestAnimationFrame(loop);
  }

  function end(reason) {
    if (state.ended) return;
    state.running = false;
    state.ended = true;
    state.result = buildResult(reason);
    state.shareText = buildShareText(state.result);
    els.shareBtn.disabled = false;
    els.resultTitle.textContent = state.result.title;
    els.resultBody.textContent = state.result.body;
    els.finalRescue.textContent = Math.round(state.rescue);
    els.finalViral.textContent = Math.round(state.viral);
    els.finalCombo.textContent = state.maxCombo;
    els.finalScore.textContent = state.result.score;
    if (typeof els.resultDialog.showModal === "function") {
      els.resultDialog.showModal();
    }
  }

  function loop(now) {
    if (!state.running) {
      draw(now / 1000);
      return;
    }
    const dt = Math.min(0.05, (now - state.last) / 1000 || 0);
    state.last = now;
    tick(dt);
    draw(now / 1000);
    updateHud();

    if (state.t <= 0) return end("time");
    if (state.rescue <= 0) return end("crash");
    if (state.viral >= 100 && state.rescue < 30) return end("overheat");
    requestAnimationFrame(loop);
  }

  function tick(dt) {
    state.t -= dt;
    state.spawn -= dt;
    state.toastTimer -= dt;
    state.chosenTimer -= dt;
    state.shake = Math.max(0, state.shake - dt * 18);
    state.rescue = clamp(state.rescue - (0.55 + state.viral * 0.006) * dt);
    state.viral = clamp(state.viral + (0.28 + state.combo * 0.012) * dt);
    state.score += (state.rescue * 0.025 + state.viral * 0.03 + state.combo * 0.18) * dt;

    if (state.spawn <= 0) {
      spawnItem(false);
      const pressure = 1 - state.t / ROUND_SECONDS;
      state.spawn = Math.max(0.58, 1.18 - pressure * 0.42 - Math.min(0.18, state.combo * 0.008));
    }

    state.items.forEach((item) => {
      item.y += item.speed * dt;
      item.wobble += dt * item.wobbleSpeed;
    });

    const missed = state.items.filter((item) => item.y > missY);
    if (missed.length) {
      missed.forEach((item) => miss(item));
      state.items = state.items.filter((item) => item.y <= missY);
    }

    state.particles = state.particles
      .map((p) => ({ ...p, x: p.x + p.vx * dt, y: p.y + p.vy * dt, life: p.life - dt }))
      .filter((p) => p.life > 0);

    if (state.toastTimer <= 0) els.toast.classList.remove("show");
    if (state.chosenTimer <= 0) {
      buckets.forEach((b) => b.classList.remove("pressed"));
      state.chosenFlash = null;
    }
  }

  function spawnItem(first) {
    const template = cards[Math.floor(Math.random() * cards.length)];
    const lane = first ? 1 : Math.floor(Math.random() * 3);
    const pressure = 1 - state.t / ROUND_SECONDS;
    state.items.push({
      ...template,
      id: cryptoRandom(),
      lane,
      x: 58 + lane * 132,
      y: first ? 90 : -50,
      w: 118,
      h: 74,
      speed: 92 + pressure * 64 + Math.random() * 18,
      wobble: Math.random() * Math.PI * 2,
      wobbleSpeed: 1.2 + Math.random() * 1.8,
    });
  }

  function cryptoRandom() {
    if (window.crypto && window.crypto.getRandomValues) {
      const data = new Uint32Array(1);
      window.crypto.getRandomValues(data);
      return data[0].toString(16);
    }
    return String(Math.random());
  }

  function choose(choice) {
    if (!state.running) return;
    const target = pickTarget();
    flashChoice(choice);
    if (!target) {
      toast("等弹幕进判定线再分流。");
      state.shake = 2;
      return;
    }
    state.items = state.items.filter((item) => item.id !== target.id);
    if (choice === target.type) hit(target, choice);
    else wrong(target, choice);
  }

  function pickTarget() {
    const candidates = state.items
      .map((item) => ({ item, dist: Math.abs(item.y + item.h * 0.5 - decisionY) }))
      .filter((entry) => entry.dist < 105)
      .sort((a, b) => a.dist - b.dist);
    return candidates.length ? candidates[0].item : null;
  }

  function hit(item, choice) {
    state.handled += 1;
    state.correct += 1;
    state.combo += 1;
    state.maxCombo = Math.max(state.maxCombo, state.combo);
    const comboBonus = Math.min(26, state.combo * 2);
    if (choice === "aid") {
      state.rescue = clamp(state.rescue + 11 + comboBonus * 0.28);
      state.viral = clamp(state.viral + 2);
      state.score += 120 + comboBonus * 8;
      toast(`+救援 ${item.label}：小黄稳住了`);
    } else if (choice === "quiet") {
      state.rescue = clamp(state.rescue + 5);
      state.viral = clamp(state.viral - 7);
      state.score += 95 + comboBonus * 7;
      toast(`降噪成功：${item.label}没盖住原帖`);
    } else {
      state.rescue = clamp(state.rescue + 4);
      state.viral = clamp(state.viral + 12 + comboBonus * 0.2);
      state.score += 135 + comboBonus * 9;
      toast(`二创起飞：${item.text}`);
    }
    state.fever = clamp(state.fever + 9 + state.combo * 0.8);
    burst(item.x + item.w / 2, item.y + item.h / 2, item.color, 12);
  }

  function wrong(item, choice) {
    state.handled += 1;
    state.combo = 0;
    state.rescue = clamp(state.rescue - 10);
    state.viral = clamp(state.viral + (choice === "meme" ? 10 : 4));
    state.score = Math.max(0, state.score - 60);
    state.shake = 4;
    toast(`分错了：这条应该进「${item.tip}」`);
    burst(item.x + item.w / 2, item.y + item.h / 2, "#ff6b5f", 8);
  }

  function miss(item) {
    state.misses += 1;
    state.combo = 0;
    state.rescue = clamp(state.rescue - (item.type === "aid" ? 9 : 4));
    state.viral = clamp(state.viral + (item.type === "quiet" ? 7 : 3));
    state.shake = 3;
    toast(`漏掉了：${item.label}`);
  }

  function flashChoice(choice) {
    state.chosenFlash = choice;
    state.chosenTimer = 0.16;
    buckets.forEach((b) => b.classList.toggle("pressed", b.dataset.choice === choice));
  }

  function useMeeting() {
    if (!state.running || state.fever < 100) return;
    state.fever = 0;
    const affected = state.items.length;
    state.items.forEach((item) => burst(item.x + item.w / 2, item.y + item.h / 2, "#fff8dd", 8));
    state.items = [];
    state.rescue = clamp(state.rescue + 14);
    state.viral = clamp(state.viral + 18);
    state.score += 220 + affected * 40;
    toast("王哥班会：先救援，再把梗统一导向清单。");
  }

  function updateHud() {
    els.timeValue.textContent = Math.max(0, Math.ceil(state.t));
    els.rescueValue.textContent = Math.round(state.rescue);
    els.viralValue.textContent = Math.round(state.viral);
    els.comboValue.textContent = state.combo;
    els.rescueBar.style.width = `${clamp(state.rescue)}%`;
    els.viralBar.style.width = `${clamp(state.viral)}%`;
    els.comboBar.style.width = `${clamp(state.combo * 8, 0, 100)}%`;
    els.feverValue.textContent = `${Math.floor(state.fever)}%`;
    els.meetingBtn.disabled = !state.running || state.fever < 100;
  }

  function toast(text) {
    els.toast.textContent = text;
    els.toast.classList.add("show");
    state.toastTimer = 1.15;
  }

  function burst(x, y, color, count) {
    for (let i = 0; i < count; i += 1) {
      const a = Math.random() * Math.PI * 2;
      const s = 80 + Math.random() * 120;
      state.particles.push({
        x,
        y,
        vx: Math.cos(a) * s,
        vy: Math.sin(a) * s - 30,
        color,
        life: 0.35 + Math.random() * 0.32,
      });
    }
  }

  function buildResult(reason) {
    const accuracy = state.handled ? state.correct / state.handled : 0;
    const total = Math.round(state.score + state.rescue * 9 + state.viral * 5 + state.maxCombo * 35 + accuracy * 500);
    let title = "鸡舍值班员";
    let body = "这局把求助和玩梗基本接住了。";

    if (reason === "crash") {
      title = "梗跑在救援前面";
      body = "小黄安全值被打穿。下局先把「隔离观察 / 补水保温」接进救援，再考虑二创。";
    } else if (reason === "overheat") {
      title = "热搜翻车主理人";
      body = "热度冲太快，救援没跟上。病毒传播要成立，转发时得知道该帮什么。";
    } else if (state.rescue >= 82 && state.viral >= 72 && state.maxCombo >= 10) {
      title = "温柔顶流主理人";
      body = "你把玩梗、道歉潮和实用清单接到了一起：好笑可以，救援必须在前。";
    } else if (state.maxCombo >= 12) {
      title = "三键分流战神";
      body = "弹幕来的很快，但你基本没乱。评论区被你从围观区扳回了救援区。";
    } else if (state.rescue >= 78) {
      title = "救援清单置顶侠";
      body = "你保住了小黄，也把关键建议顶上去了。再多一点温和二创，传播会更强。";
    } else if (state.viral >= 82 && state.rescue >= 55) {
      title = "共情反转剪辑师";
      body = "热度很高，但没有完全消费求助。你的梗图适合带着清单一起发。";
    } else if (state.viral >= 80) {
      title = "品牌团建灭火员";
      body = "这局热度够了，但降噪不够狠。看到借楼和甩锅弹幕，直接按降噪。";
    }

    return {
      title,
      body,
      score: total,
      rescue: Math.round(state.rescue),
      viral: Math.round(state.viral),
      combo: state.maxCombo,
      accuracy: Math.round(accuracy * 100),
    };
  }

  function buildShareText(result) {
    const url = location.href.split("#")[0];
    return `我在《别艾特王哥，先救鸡》拿到【${result.title}】\n救援 ${result.rescue}｜热梗 ${result.viral}｜最高连击 ${result.combo}｜总分 ${result.score}\n结论：别艾特王哥，先把小鸡救援清单顶上去。\n${url}`;
  }

  async function copyShare() {
    if (!state.shareText) return;
    try {
      await navigator.clipboard.writeText(state.shareText);
      toast("战报文案已复制。");
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = state.shareText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      textarea.remove();
      toast("战报文案已复制。");
    }
  }

  async function share() {
    if (!state.shareText) return;
    if (navigator.share) {
      try {
        await navigator.share({ title: "别艾特王哥，先救鸡", text: state.shareText });
        return;
      } catch {
        return;
      }
    }
    copyShare();
  }

  function downloadPoster() {
    const result = state.result || buildResult("time");
    const poster = document.createElement("canvas");
    poster.width = 1080;
    poster.height = 1440;
    const p = poster.getContext("2d");
    p.fillStyle = "#11140f";
    p.fillRect(0, 0, 1080, 1440);
    p.fillStyle = "#dcebcb";
    roundRect(p, 70, 80, 940, 930, 42, true);
    drawPosterChicken(p, 540, 430);
    p.fillStyle = "#11140f";
    p.font = "900 76px sans-serif";
    p.textAlign = "center";
    p.fillText("别艾特王哥", 540, 168);
    p.fillText("先救鸡", 540, 252);
    p.font = "900 50px sans-serif";
    wrapText(p, `【${result.title}】`, 130, 820, 820, 58);
    p.font = "800 34px sans-serif";
    p.fillStyle = "#31402f";
    wrapText(p, result.body, 130, 910, 820, 48);

    const stats = [
      ["救援", result.rescue, "#43d17a"],
      ["热梗", result.viral, "#ff6b5f"],
      ["连击", result.combo, "#6ea7ff"],
      ["总分", result.score, "#ffc856"],
    ];
    stats.forEach((s, i) => {
      const x = 90 + (i % 2) * 455;
      const y = 1070 + Math.floor(i / 2) * 136;
      p.fillStyle = s[2];
      roundRect(p, x, y, 400, 105, 24, true);
      p.fillStyle = "#11140f";
      p.textAlign = "left";
      p.font = "900 28px sans-serif";
      p.fillText(s[0], x + 28, y + 42);
      p.font = "900 42px sans-serif";
      p.fillText(String(s[1]), x + 28, y + 88);
    });

    p.fillStyle = "#fff8dd";
    p.font = "800 30px sans-serif";
    p.textAlign = "center";
    p.fillText("#小鸡主理人 #别艾特王哥先救鸡", 540, 1364);

    const link = document.createElement("a");
    link.href = poster.toDataURL("image/png");
    link.download = "xiaoji-rescue-score.png";
    link.click();
  }

  function draw(time) {
    const shakeX = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    const shakeY = state.shake ? (Math.random() - 0.5) * state.shake : 0;
    ctx.save();
    ctx.clearRect(0, 0, W, H);
    ctx.translate(shakeX, shakeY);
    drawYard(time);
    drawItems(time);
    drawDecisionLine(time);
    drawParticles();
    ctx.restore();
  }

  function drawYard(time) {
    const g = ctx.createLinearGradient(0, 0, 0, H);
    g.addColorStop(0, "#e8f3d8");
    g.addColorStop(0.62, "#cfe4b7");
    g.addColorStop(1, "#9fca85");
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = "rgba(255, 248, 221, 0.72)";
    roundRect(ctx, 16, 14, 398, 54, 18, true);
    ctx.fillStyle = "#11140f";
    ctx.font = "900 18px sans-serif";
    ctx.fillText("鸡舍弹幕急救局", 34, 38);
    ctx.fillStyle = "#53664d";
    ctx.font = "800 12px sans-serif";
    ctx.fillText("实用建议别漏，跑偏热梗别放大", 34, 57);

    ctx.strokeStyle = "rgba(101, 83, 45, 0.34)";
    ctx.lineWidth = 5;
    for (let x = -20; x < W + 40; x += 46) {
      ctx.beginPath();
      ctx.moveTo(x, 86);
      ctx.lineTo(x + 23, 35);
      ctx.lineTo(x + 46, 86);
      ctx.stroke();
    }

    drawBigChicken(106, 386, time, "#e9ab43", true);
    drawBigChicken(328, 384, time + 1, "#d98b3c", false);
    drawChick(216, 414 + Math.sin(time * 4) * 3, state.rescue);

    ctx.fillStyle = "rgba(17, 20, 15, 0.14)";
    ctx.fillRect(0, missY + 24, W, 90);
    ctx.fillStyle = "rgba(255, 248, 221, 0.82)";
    roundRect(ctx, 84, missY + 45, 262, 34, 16, true);
    ctx.fillStyle = "#11140f";
    ctx.font = "900 14px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("漏到这里就会盖住求助帖", 215, missY + 67);
    ctx.textAlign = "left";
  }

  function drawDecisionLine(time) {
    ctx.save();
    ctx.strokeStyle = `rgba(255, 200, 86, ${0.48 + Math.sin(time * 6) * 0.18})`;
    ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    ctx.beginPath();
    ctx.moveTo(18, decisionY);
    ctx.lineTo(W - 18, decisionY);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = "rgba(17, 20, 15, 0.72)";
    roundRect(ctx, 126, decisionY - 20, 178, 30, 15, true);
    ctx.fillStyle = "#fff8dd";
    ctx.font = "900 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("到线就按对应按钮", 215, decisionY);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function drawItems(time) {
    state.items.forEach((item) => {
      const x = item.x + Math.sin(item.wobble) * 7;
      const y = item.y;
      ctx.save();
      ctx.translate(x, y);
      ctx.fillStyle = item.color;
      roundRect(ctx, 0, 0, item.w, item.h, 18, true);
      ctx.fillStyle = "rgba(17, 20, 15, 0.14)";
      roundRect(ctx, 8, 8, item.w - 16, 20, 10, true);
      ctx.fillStyle = "#11140f";
      ctx.font = "900 13px sans-serif";
      ctx.fillText(item.label, 15, 23);
      ctx.font = "900 18px sans-serif";
      wrapCanvas(ctx, item.text, 14, 49, item.w - 28, 19, 2);
      ctx.restore();
    });
  }

  function drawParticles() {
    state.particles.forEach((p) => {
      ctx.globalAlpha = clamp(p.life / 0.55, 0, 1);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, 4 + p.life * 8, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    });
  }

  function drawChick(x, y, rescue) {
    const panic = 1 - rescue / 100;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = "#ffe06b";
    ctx.beginPath();
    ctx.ellipse(0, 16, 44, 36, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ffec98";
    ctx.beginPath();
    ctx.arc(-8, -18, 31, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#11140f";
    ctx.beginPath();
    ctx.arc(-20, -24, 4, 0, Math.PI * 2);
    ctx.arc(2, -25, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#ed8c2a";
    ctx.beginPath();
    ctx.moveTo(-4, -13);
    ctx.lineTo(24, -6);
    ctx.lineTo(-4, 1);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = "#9b6c24";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(-16, 50);
    ctx.lineTo(-20, 62);
    ctx.moveTo(12, 50);
    ctx.lineTo(14, 62);
    ctx.stroke();
    ctx.fillStyle = panic > 0.5 ? "#ff6b5f" : "#43d17a";
    roundRect(ctx, -45, -66, 90, 28, 14, true);
    ctx.fillStyle = "#11140f";
    ctx.font = "900 13px sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(panic > 0.5 ? "快救我" : "稳住了", 0, -48);
    ctx.textAlign = "left";
    ctx.restore();
  }

  function drawBigChicken(x, y, time, color, flip) {
    ctx.save();
    ctx.translate(x, y + Math.sin(time * 2) * 3);
    ctx.scale(flip ? -1 : 1, 1);
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.ellipse(0, 20, 42, 31, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(28, -5, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#cf4b3e";
    for (let i = 0; i < 3; i += 1) {
      ctx.beginPath();
      ctx.arc(16 + i * 11, -29 - (i === 1 ? 3 : 0), 7, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = "#11140f";
    ctx.beginPath();
    ctx.arc(35, -10, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#e98827";
    ctx.beginPath();
    ctx.moveTo(49, -6);
    ctx.lineTo(66, 1);
    ctx.lineTo(49, 8);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function drawPosterChicken(p, x, y) {
    p.save();
    p.translate(x, y);
    p.fillStyle = "#ffc856";
    p.beginPath();
    p.ellipse(0, 48, 150, 118, 0, 0, Math.PI * 2);
    p.fill();
    p.fillStyle = "#ffe38a";
    p.beginPath();
    p.arc(-24, -72, 108, 0, Math.PI * 2);
    p.fill();
    p.fillStyle = "#11140f";
    p.beginPath();
    p.arc(-62, -96, 14, 0, Math.PI * 2);
    p.arc(8, -100, 14, 0, Math.PI * 2);
    p.fill();
    p.fillStyle = "#ef8f2e";
    p.beginPath();
    p.moveTo(-8, -52);
    p.lineTo(88, -28);
    p.lineTo(-8, -4);
    p.closePath();
    p.fill();
    p.restore();
  }

  function roundRect(c, x, y, w, h, r, fill) {
    c.beginPath();
    c.moveTo(x + r, y);
    c.lineTo(x + w - r, y);
    c.quadraticCurveTo(x + w, y, x + w, y + r);
    c.lineTo(x + w, y + h - r);
    c.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    c.lineTo(x + r, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - r);
    c.lineTo(x, y + r);
    c.quadraticCurveTo(x, y, x + r, y);
    c.closePath();
    if (fill) c.fill();
  }

  function wrapCanvas(c, text, x, y, maxWidth, lineHeight, maxLines) {
    const chars = Array.from(text);
    let line = "";
    let lines = 0;
    chars.forEach((ch) => {
      if (lines >= maxLines) return;
      const test = line + ch;
      if (c.measureText(test).width > maxWidth && line) {
        c.fillText(line, x, y + lines * lineHeight);
        line = ch;
        lines += 1;
      } else {
        line = test;
      }
    });
    if (line && lines < maxLines) c.fillText(line, x, y + lines * lineHeight);
  }

  function wrapText(c, text, x, y, maxWidth, lineHeight) {
    const chars = Array.from(text);
    let line = "";
    let cy = y;
    chars.forEach((ch) => {
      const test = line + ch;
      if (c.measureText(test).width > maxWidth && line) {
        c.fillText(line, x + maxWidth / 2, cy);
        line = ch;
        cy += lineHeight;
      } else {
        line = test;
      }
    });
    if (line) c.fillText(line, x + maxWidth / 2, cy);
  }

  buckets.forEach((button) => {
    button.addEventListener("click", () => choose(button.dataset.choice));
  });
  els.startBtn.addEventListener("click", start);
  els.meetingBtn.addEventListener("click", useMeeting);
  els.copyBtn.addEventListener("click", copyShare);
  els.shareBtn.addEventListener("click", share);
  els.posterBtn.addEventListener("click", downloadPoster);
  els.againBtn.addEventListener("click", () => setTimeout(start, 50));

  window.addEventListener("keydown", (event) => {
    if (event.key === "1") choose("aid");
    if (event.key === "2") choose("quiet");
    if (event.key === "3") choose("meme");
    if (event.key === "4") useMeeting();
    if (event.key === " " && !state.running) start();
  });

  window.addEventListener("resize", () => draw(performance.now() / 1000));
  reset();
})();
