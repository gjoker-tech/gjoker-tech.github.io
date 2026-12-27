(function () {
  const sim = window.LapSim;
  const $ = id => document.getElementById(id);
  const slider = $("wing"), svg = $("trace"), NS = "http://www.w3.org/2000/svg";
  const settings = Array.from({ length: 41 }, (_, i) => +(1 + i * 0.2).toFixed(1));

  let best = { time: Infinity };
  for (const wing of settings) {
    const lap = sim.simulate(wing);
    if (lap.time < best.time) best = { wing, ...lap };
  }

  const clock = t => Math.floor(t / 60) + ":" + (t % 60).toFixed(2).padStart(5, "0");
  const node = (tag, attrs, text) => {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (text) el.textContent = text;
    return el;
  };

  let currentPath, dot, current, x, y;
  const listeners = [];
  window.LapView = {
    listen(f) { listeners.push(f); f(current, best, +slider.value); },
    marker(d) { if (dot && x) { let i = Math.min(sim.distance.length - 1, Math.round(d / 2)); dot.setAttribute("cx", x(d)); dot.setAttribute("cy", y(current.speed[i] * 3.6)); dot.setAttribute("r", 6); } }
  };
  const path = speed => speed.map((v, i) => (i ? "L" : "M") + x(sim.distance[i]).toFixed(1) + " " + y(v * 3.6).toFixed(1)).join("");

  function drawChart() {
    const W = svg.clientWidth, H = svg.clientHeight, L = 40, R = 6, T = 26, B = 26, MAX = 400;
    if (!W) return;
    x = d => L + d / sim.length * (W - L - R);
    y = kmh => H - B - kmh / MAX * (H - T - B);
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    svg.replaceChildren();
    let at = 0;
    for (const [, length, r] of sim.SEGMENTS) {
      if (r !== Infinity) svg.append(node("rect", { x: x(at), y: T, width: x(at + length) - x(at), height: H - T - B, class: "corner" }));
      at += length;
    }
    for (const v of [0, 100, 200, 300, 400]) {
      svg.append(node("line", { x1: L, x2: W - R, y1: y(v), y2: y(v), class: "grid" }));
      svg.append(node("text", { x: L - 8, y: y(v) + 4, "text-anchor": "end" }, String(v)));
    }
    svg.append(node("text", { x: 0, y: 12 }, "Speed, km/h"));
    svg.append(node("text", { x: L, y: H - 5 }, "Start line"));
    svg.append(node("text", { x: W - R, y: H - 5, "text-anchor": "end" }, (sim.length / 1000).toFixed(2) + " km"));
    svg.append(node("path", { d: path(best.speed), class: "best" }));
    currentPath = node("path", { class: "current" });
    dot = node("circle", { r: 0, class: "dot" });
    svg.append(currentPath, dot);
  }

  function update() {
    const wing = +slider.value, lap = sim.simulate(wing), gap = lap.time - best.time;
    current = lap;
    if (currentPath) currentPath.setAttribute("d", path(lap.speed));
    $("wing-value").textContent = wing.toFixed(1) + " m²";
    $("lap").textContent = clock(lap.time);
    $("top-speed").textContent = Math.round(lap.top) + " km/h";
    $("slowest").textContent = Math.round(lap.slowest) + " km/h";
    $("gap").textContent = gap < 0.005 ? "This is the fastest setting."
      : gap.toFixed(2) + " seconds slower than the best. " + (wing < best.wing ? "Try more wing." : "Try less wing.");
    slider.setAttribute("aria-valuetext", wing.toFixed(1) + " square metres, lap time " + clock(lap.time));
    $("find").disabled = gap < 0.005;
    listeners.forEach(f => f(lap, best, wing));
  }

  slider.addEventListener("input", update);
  $("find").addEventListener("click", () => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { slider.value = best.wing; return update(); }
    const step = () => {
      const left = Math.round((best.wing - slider.value) * 5);
      if (!left) return;
      slider.value = (+slider.value + Math.sign(left) * 0.2).toFixed(1);
      update();
      setTimeout(step, 45);
    };
    step();
  });
  new ResizeObserver(() => { drawChart(); update(); }).observe(svg);
  drawChart(); update();

  $("copy").addEventListener("click", async e => {
    const button = e.currentTarget, email = $("email").textContent.trim();
    let done = false;
    try { await navigator.clipboard.writeText(email); done = true; } catch {
      const range = document.createRange();
      range.selectNodeContents($("email"));
      getSelection().removeAllRanges(); getSelection().addRange(range);
      try { done = document.execCommand("copy"); } catch {}
    }
    button.textContent = done ? "Email copied" : "Email selected, copy it above";
    setTimeout(() => { button.textContent = "Copy email"; }, 2500);
  });
})();

/* The handheld: loads the emulator only when somebody switches it on. */
(function () {
  const box = document.getElementById("console"), power = document.getElementById("power"), canvas = document.getElementById("screen"), says = document.getElementById("console-says");
  const g = canvas.getContext("2d"), KEYS = { ArrowRight: 4, ArrowLeft: 5, z: 0, Z: 0, " ": 0, Enter: 0 };
  let gba = null, on = false, seen = true, queued = false, next = 0;
  const load = () => new Promise((ok, no) => { if (window.startGba) return ok(); const s = document.createElement("script"); s.src = "gba-core.js"; s.onload = ok; s.onerror = no; document.head.append(s); });
  function frame(t) {
    queued = false;
    if (!on || !seen) return;
    if (t - next > 100) next = t;
    let ran = false;
    while (next <= t) { gba.run_frame(); next += 16.743; ran = true; }
    if (ran) { gba.take_audio_samples(); g.putImageData(new ImageData(new Uint8ClampedArray(gba.framebuffer_rgba()), 240, 160), 0, 0); }
    ask();
  }
  const ask = () => { if (!queued && on && seen) { queued = true; requestAnimationFrame(frame); } };
  power.addEventListener("click", async () => {
    if (on) { on = false; g.clearRect(0, 0, 240, 160); }
    else {
      power.disabled = true; power.textContent = "Starting";
      try { await load(); gba?.free(); gba = await window.startGba(); on = true; box.querySelector("[data-key='0']").focus({ preventScroll: true }); }
      catch { says.textContent = "The emulator couldn\u2019t start in this browser. The code is on GitHub."; }
      power.disabled = false;
    }
    box.classList.toggle("on", on); power.textContent = on ? "Turn off" : "Turn on"; ask();
  });
  const press = (k, down) => { if (on) gba.set_button(k, down); };
  for (const b of box.querySelectorAll("[data-key]")) {
    const k = +b.dataset.key;
    b.addEventListener("pointerdown", e => { b.setPointerCapture(e.pointerId); press(k, true); });
    for (const e of ["pointerup", "pointercancel"]) b.addEventListener(e, () => press(k, false));
  }
  const key = down => e => {
    if (!on || !(e.key in KEYS) || e.target === power) return;
    let k = KEYS[e.key];
    if ((e.key === " " || e.key === "Enter") && e.target.dataset.key) k = +e.target.dataset.key;
    e.preventDefault(); press(k, down);
  };
  box.addEventListener("keydown", key(true)); box.addEventListener("keyup", key(false));
  new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; ask(); }).observe(box);
})();

/* The Gantt chart slides sideways as the page scrolls down. */
(function () {
  const root = document.getElementById("experience"), view = root.querySelector(".gantt-view"), chart = root.querySelector(".gantt");
  const start = new Date(2021, 8, 1), now = new Date(), months = (now.getFullYear() - start.getFullYear()) * 12 + now.getMonth() - start.getMonth() + now.getDate() / 31;
  chart.style.setProperty("--now", months.toFixed(2));
  const tasks = [...chart.querySelectorAll(".task:not(.small)")].map(bar => ({ bar, p: bar.querySelector("p") }));
  const wide = matchMedia("(min-width: 861px) and (prefers-reduced-motion: no-preference)");
  const move = () => {
    root.classList.toggle("slides", wide.matches);
    if (!wide.matches) { chart.style.transform = ""; for (const t of tasks) t.p.style.transform = ""; return; }
    const r = root.querySelector(".gantt-scroll").getBoundingClientRect(), room = r.height - innerHeight + 72;
    const p = Math.min(1, Math.max(0, (72 - r.top) / room)); view.scrollLeft = 0;
    const x = p * Math.max(0, chart.offsetWidth - view.clientWidth), edge = parseFloat(getComputedStyle(chart.querySelector(".task")).marginLeft);
    chart.style.transform = `translateX(${-x}px)`;
    /* keep each label in sight while its bar slides past */
    for (const t of tasks) t.p.style.transform = `translateX(${Math.max(0, Math.min(t.bar.offsetWidth - t.p.offsetWidth, x + edge - t.bar.offsetLeft))}px)`;
  };
  addEventListener("scroll", move, { passive: true }); addEventListener("resize", move); wide.addEventListener("change", move); move();
  if (!wide.matches) view.scrollLeft = 0;
  const end = document.getElementById("contact");
  new IntersectionObserver((e, io) => { if (e.some(x => x.isIntersecting)) { end.classList.add("in"); io.disconnect(); } }, { threshold: .35 }).observe(end);
})();
