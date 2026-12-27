/* The project scenes: the race, the submarine and the aircraft. Each one starts when it is nearly on screen. */
(function () {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };
  const span = (p, a, b) => ease((p - a) / (b - a));
  const C = { ink: "#17231f", pale: "#eef3f1", line: "#a9c6ba", yellow: "#f5bf26", slab: "#6f938a" };

  async function open(canvas) {
    const THREE = await import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js");
    const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.localClippingEnabled = true;
    const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 1, 200);
    scene.add(new THREE.HemisphereLight(0xe6f2ec, 0x2a5248, 1.7));
    const sun = new THREE.DirectionalLight(0xfff8ea, 2.9);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.normalBias = .03;
    Object.assign(sun.shadow.camera, { left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 80 });
    sun.position.set(-14, 26, 16); scene.add(sun);
    const fit = () => {
      const w = canvas.clientWidth, h = canvas.clientHeight;
      renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    };
    return { THREE, renderer, scene, camera, sun, fit, canvas };
  }
  const mat = (THREE, color, extra) => new THREE.MeshStandardMaterial({ color, roughness: .6, metalness: .05, ...extra });
  function near(el, go) {
    const io = new IntersectionObserver(e => { if (e.some(x => x.isIntersecting)) { io.disconnect(); go(); } }, { rootMargin: "900px" });
    io.observe(el);
  }

  /* A canvas that stays put while its steps scroll past. draw(p) gets the position counted in steps. */
  function scrolled(root, setup) {
    const canvas = root.querySelector("canvas"), steps = [...root.querySelectorAll("[data-step]")];
    near(root, async () => {
      let kit, draw;
      try { kit = await open(canvas); draw = setup(kit); } catch (e) { root.classList.add("flat"); return; }
      const progress = () => {
        const top = canvas.getBoundingClientRect().top + 1;
        for (let i = steps.length - 1; i >= 0; i--) {
          const r = steps[i].getBoundingClientRect();
          if (r.top <= top || !i) return Math.max(0, i + clamp((top - r.top) / r.height));
        }
      };
      let now = null, queued = false, last = 0;
      const frame = () => {
        queued = false;
        const goal = progress(), t = performance.now(), dt = Math.min(200, t - last); last = t;
        now = now === null || calm || Math.abs(goal - now) < .0008 ? goal : now + (goal - now) * (1 - Math.exp(-dt / 95));
        const w = canvas.clientWidth, h = canvas.clientHeight;
        if (h) draw(now, w, h, w < 860);
        if (now !== goal) ask();
      };
      const ask = () => { if (!queued) { queued = true; if (performance.now() - last > 200) last = performance.now() - 16; requestAnimationFrame(frame); } };
      new ResizeObserver(() => { kit.fit(); ask(); }).observe(canvas);
      addEventListener("scroll", () => { const r = root.getBoundingClientRect(); if (r.bottom > -50 && r.top < innerHeight + 50) ask(); }, { passive: true });
      kit.fit(); ask();
    });
  }

  function look(camera, w, h, o) {
    const az = o.az * Math.PI / 180, el = o.el * Math.PI / 180, x = o.x || 0, y = o.y || 0;
    camera.position.set(x + Math.sin(az) * Math.cos(el) * o.dist, y + Math.sin(el) * o.dist, Math.cos(az) * Math.cos(el) * o.dist);
    camera.lookAt(x, y, 0);
    camera.setViewOffset(w, h, -w * (o.right || 0), h * (o.up || 0), w, h);
    camera.updateMatrixWorld();
  }

  /* ---------- the race ---------- */
  const race = document.getElementById("race");
  if (race) near(race, async () => {
    const sim = window.LapSim, pause = document.getElementById("pause");
    let kit; try { kit = await open(race); } catch (e) { race.closest(".race").hidden = true; return; }
    const { THREE, renderer, scene, camera, fit, sun } = kit;
    /* The simulator knows each corner's length and radius but not which way it turns. These lengths and
       turning angles are the closest closed circuit: every value is within 5% of the simulator's. */
    const LEN = [710.81, 90.11, 119.86, 60.03, 49.99, 79.75, 586.66, 69.88, 149.43, 99.9, 89.78, 149.26, 109.57, 109.73, 90.02, 808.51, 110.3, 100.18, 130.11];
    const TURN = [0.0, 0.45333, 0.67594, -1.4469, 2.10863, 0.91085, 0.0, 1.01772, -2.86151, 0.67499, 0.5054, 0.0, 0.938, 0.93662, 0.60738, 0.0, 0.78008, 2.43969, -1.45704];
    const SCALE = 1 / 42, pts = [], head = [];
    { let x = 0, z = 0, a = 0, i = 0;
      sim.SEGMENTS.forEach(([, length], s) => {
        const parts = s < 12 ? [s] : s === 12 ? [12, 13] : [s + 1], n = Math.max(1, Math.round(length / 2));
        if (!s) { pts.push([0, 0]); head.push(0); }
        for (let k = 0; k < n; k++, i++) {
          const j = parts[Math.floor(k / n * parts.length)], m = n / parts.length, da = TURN[j] / m, d = LEN[j] / m * SCALE;
          x += Math.cos(a + da / 2) * d; z += Math.sin(a + da / 2) * d; a += da; pts.push([x, z]); head.push(a);
        }
      }); }
    const xs = pts.map(p => p[0]), zs = pts.map(p => p[1]), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    pts.forEach(p => { p[0] -= cx; p[1] -= cz; });
    const ribbon = (half, y, color) => {
      const v = [], f = [];
      pts.forEach(([x, z], i) => { const s = Math.sin(head[i]), c = Math.cos(head[i]); v.push(x - s * half, y, z + c * half, x + s * half, y, z - c * half);
        if (i) f.push(2 * i - 2, 2 * i - 1, 2 * i, 2 * i, 2 * i - 1, 2 * i + 1); });
      const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(v, 3)); g.setIndex(f); g.computeVertexNormals();
      const m = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color, roughness: .9, side: THREE.DoubleSide })); m.receiveShadow = true; scene.add(m);
    };
    ribbon(.68, .01, C.line); ribbon(.61, .03, "#22322d");
    const box = (w, h, d, x, y, z, m, parent) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = true; parent.add(b); return b; };
    const white = mat(THREE, C.pale), dark = mat(THREE, "#101a17");
    { const g = new THREE.Group(); g.position.set(pts[40][0], 0, pts[40][1]); g.rotation.y = -head[40]; scene.add(g);
      box(.12, .02, 1.22, 0, .035, 0, white, g); box(.09, 1.3, .09, 0, .65, .9, white, g); box(.09, 1.3, .09, 0, .65, -.9, white, g); box(.12, .28, 1.9, 0, 1.25, 0, white, g); }
    function car(color) {
      const g = new THREE.Group(), m = mat(THREE, color);
      box(1.05, .16, .24, 0, .2, 0, m, g); box(.5, .1, .13, .72, .17, 0, m, g); box(.55, .17, .5, -.18, .19, 0, m, g); box(.32, .16, .14, -.12, .34, 0, m, g); box(.14, .1, .14, .12, .3, 0, dark, g);
      box(.16, .04, .62, .92, .11, 0, m, g);
      const wing = new THREE.Group(); wing.position.set(-.68, .5, 0); g.add(wing);
      const blade = box(.2, .035, .56, 0, 0, 0, m, wing); for (const z of [-.28, .28]) box(.24, .2, .03, 0, -.03, z, m, wing); box(.05, .25, .05, 0, -.16, 0, dark, wing);
      for (const [x, z] of [[.55, .29], [.55, -.29], [-.52, .3], [-.52, -.3]]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(.16, .16, .15, 18).rotateX(Math.PI / 2), dark); w.position.set(x, .16, z); w.castShadow = true; g.add(w); }
      g.scale.setScalar(1.45); scene.add(g);
      return { g, set(v) { blade.scale.x = .6 + v * .2; blade.rotation.z = .05 + v * .05; } };
    }
    const mine = car(C.yellow), best = car(C.pale);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .3, depthWrite: false })); ground.receiveShadow = true; scene.add(ground);
    const times = speed => { const t = [0]; for (let i = 1; i < speed.length; i++) t.push(t[i - 1] + (sim.distance[i] - sim.distance[i - 1]) / ((speed[i] + speed[i - 1]) / 2)); return t; };
    let a = null, b = null, clock = 0, running = !calm, seen = false, last = 0, queued = false;
    const at = (t, s) => { if (s >= t[t.length - 1]) return t.length - 1; let lo = 0, hi = t.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; t[m] <= s ? lo = m : hi = m; } return lo + (s - t[lo]) / (t[hi] - t[lo]); };
    const place = (c, f, side) => { const i = Math.min(pts.length - 2, Math.floor(f)), k = f - i, h = mix(head[i], head[i + 1], k); c.g.position.set(mix(pts[i][0], pts[i + 1][0], k) - Math.sin(h) * side, .03, mix(pts[i][1], pts[i + 1][1], k) + Math.cos(h) * side); c.g.rotation.y = -h; };
    function frame() {
      queued = false;
      const now = performance.now(), dt = Math.min(.1, (now - last) / 1000); last = now;
      if (running) clock += dt * 6;
      const end = Math.max(a.at(-1), b.at(-1)) + 5; if (clock > end) clock = 0;
      const fa = at(a, clock), fb = at(b, clock);
      place(mine, fa, .26); place(best, fb, -.26);
      window.LapView?.marker(sim.distance[Math.floor(fa)]);
      const w = race.clientWidth, h = race.clientHeight, r = w / h;
      look(camera, w, h, { az: 0, el: 50, dist: Math.max(50, 76 / r), y: 0, right: 0, up: .01 });
      renderer.render(scene, camera);
      if (running && seen) ask();
    }
    const ask = () => { if (!queued && a) { queued = true; requestAnimationFrame(frame); } };
    window.LapView.listen((lap, bestLap, wing) => { a = times(lap.speed); b = times(bestLap.speed); mine.set(wing); best.set(bestLap.wing); ask(); });
    pause.hidden = false;
    const label = () => { pause.textContent = running ? "Pause the race" : "Start the race"; };
    pause.addEventListener("click", () => { running = !running; last = performance.now(); label(); ask(); }); label();
    new IntersectionObserver(e => { seen = e.at(-1).isIntersecting; last = performance.now(); if (seen) ask(); }).observe(race);
    new ResizeObserver(() => { fit(); ask(); }).observe(race);
    fit(); ask();
  });

  /* ---------- the submarine ---------- */
  const sub = document.getElementById("submarine");
  if (sub) scrolled(sub, ({ THREE, renderer, scene, camera, canvas, sun }) => {
    const paper = sub.querySelector(".paper"), edge = { value: 0 }, L = 10, D = Math.PI * 2;
    sun.position.set(-6, 24, 14);
    const radius = x => { const t = clamp((x + 5) / L, .0001, 1); return 6.6 * (.2969 * Math.sqrt(t) - .126 * t - .3516 * t * t + .2843 * t ** 3 - .1015 * t ** 4) * 1.95; };
    /* The solid hull only appears below the water line; above it there is only the drawing. */
    const wet = m => { m.onBeforeCompile = s => { s.uniforms.uEdge = edge; s.fragmentShader = "uniform float uEdge;\n" + s.fragmentShader.replace("void main() {", "void main() {\n if (gl_FragCoord.y > uEdge) discard;"); }; return m; };
    const weave = (one, two, n) => {
      const c = document.createElement("canvas"); c.width = c.height = 64; const g = c.getContext("2d");
      g.fillStyle = one; g.fillRect(0, 0, 64, 64); g.fillStyle = two;
      if (n) for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { if ((i + j) % 2) g.fillRect(i * 16 + 1, j * 16 + 1, 14, 14); }
      else for (let i = 0; i < 8; i++) g.fillRect(0, i * 8, 64, 3);
      const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(34, 46); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
    };
    const hull = new THREE.Group(); scene.add(hull);
    const skin = (inset, from) => { const p = []; for (let i = 0; i <= 70; i++) { const x = mix(from, 4.75, i / 70); p.push(new THREE.Vector2(Math.max(.001, radius(x) - inset), x)); } return new THREE.LatheGeometry(p, 72).rotateZ(-Math.PI / 2); };
    const layers = [
      { name: "Basalt", inset: 0, tex: weave("#5d6d6a", "#47565a", 1), rim: "#7f918c", cut: -1.0, t: 1.02 },
      { name: "Flax", inset: .1, tex: weave("#d9bd80", "#c4a366", 0), rim: "#ecd6a4", cut: -2.15, t: 1.12 },
      { name: "Basalt", inset: .2, tex: weave("#5d6d6a", "#47565a", 1), rim: "#7f918c", cut: -3.3, t: 1.22 }];
    for (const l of layers) {
      l.plane = new THREE.Plane(new THREE.Vector3(1, 0, 0), 5);
      const m = new THREE.Mesh(skin(l.inset, -5 + l.inset), wet(new THREE.MeshStandardMaterial({ map: l.tex, roughness: .55, side: THREE.DoubleSide, clippingPlanes: [l.plane] })));
      m.castShadow = m.receiveShadow = true; hull.add(m);
      l.ring = new THREE.Mesh(new THREE.TorusGeometry(1, .045, 10, 90).rotateY(Math.PI / 2), wet(mat(THREE, l.rim))); l.ring.castShadow = true; hull.add(l.ring);
    }
    const metal = wet(mat(THREE, C.pale)), gold = wet(mat(THREE, C.yellow, { side: THREE.DoubleSide }));
    const add = (g, m, x, y, z, parent = hull) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = true; parent.add(o); return o; };
    /* what the pilot turns: pedals, shaft and propeller */
    add(new THREE.CylinderGeometry(.045, .045, 8.6, 12).rotateZ(Math.PI / 2), metal, 1.1, 0, 0);
    const crank = new THREE.Group(); crank.position.set(-3.35, 0, 0); hull.add(crank);
    add(new THREE.CylinderGeometry(.3, .3, .06, 36).rotateX(Math.PI / 2), metal, 0, 0, 0, crank);
    for (const s of [1, -1]) { add(new THREE.BoxGeometry(.08, .5, .05), metal, 0, s * .23, s * .12, crank); add(new THREE.BoxGeometry(.24, .06, .28), gold, 0, s * .47, s * .28, crank); }
    const fin = new THREE.Shape(); fin.moveTo(-.55, 0); fin.lineTo(.55, 0); fin.lineTo(.5, 1.15); fin.lineTo(.02, 1.15);
    const finGeo = new THREE.ExtrudeGeometry(fin, { depth: .08, bevelEnabled: false }).translate(0, 0, -.04);
    for (let i = 0; i < 4; i++) { const g = new THREE.Group(); g.rotation.x = i * Math.PI / 2; hull.add(g); add(finGeo, metal, 3.85, radius(3.85) - .1, 0, g); }
    const prop = new THREE.Group(); prop.position.x = 5.25; hull.add(prop);
    add(new THREE.ConeGeometry(.17, .55, 24).rotateZ(-Math.PI / 2), metal, .12, 0, 0, prop);
    const blade = new THREE.Shape(); blade.moveTo(-.07, .1); blade.quadraticCurveTo(-.24, .8, -.05, 1.3); blade.quadraticCurveTo(.16, 1.2, .16, .7); blade.lineTo(.07, .1);
    const bladeGeo = new THREE.ExtrudeGeometry(blade, { depth: .04, bevelEnabled: false }).rotateY(.65);
    for (const s of [0, 1]) { const g = new THREE.Group(); g.rotation.x = s * Math.PI; prop.add(g); add(bladeGeo, gold, 0, 0, 0, g); }

    const v = []; const seg = (a, b) => v.push(...a, ...b);
    for (let i = 0; i <= 20; i++) { const x = mix(-4.9, 4.75, i / 20), r = radius(x) + .012; for (let k = 0; k < 48; k++) { const a = k / 48 * D, b = (k + 1) / 48 * D; seg([x, Math.cos(a) * r, Math.sin(a) * r], [x, Math.cos(b) * r, Math.sin(b) * r]); } }
    for (let k = 0; k < 12; k++) for (let i = 0; i < 60; i++) { const a = k / 12 * D, x = mix(-5, 4.75, (i / 60) ** 1.5), y = mix(-5, 4.75, ((i + 1) / 60) ** 1.5); seg([x, Math.cos(a) * (radius(x) + .012), Math.sin(a) * (radius(x) + .012)], [y, Math.cos(a) * (radius(y) + .012), Math.sin(a) * (radius(y) + .012)]); }
    const lg = new THREE.BufferGeometry().setAttribute("position", new THREE.Float32BufferAttribute(v, 3));
    const lm = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { uEdge: edge, uFade: { value: 1 }, uInk: { value: new THREE.Color(C.ink) }, uPale: { value: new THREE.Color("#cfe3e6") } },
      vertexShader: "void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }",
      fragmentShader: "uniform float uEdge, uFade; uniform vec3 uInk, uPale; void main(){ bool dry = gl_FragCoord.y > uEdge; gl_FragColor = vec4(dry ? uInk : uPale, dry ? .5 : .28 * uFade);\n#include <colorspace_fragment>\n}" });
    hull.add(new THREE.LineSegments(lg, lm));

    /* labels, each on a thin line up from its layer */
    const tags = layers.map((l, i) => {
      const c = document.createElement("canvas"); c.width = 384; c.height = 96; const g = c.getContext("2d");
      g.font = "500 62px Barlow, Arial"; g.fillStyle = "#fff"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(l.name, 192, 50);
      const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthTest: false })); s.scale.set(2.2, .55, 1); scene.add(s);
      const line = new THREE.Line(new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(6), 3)), new THREE.LineBasicMaterial({ color: "#fff", transparent: true })); line.frustumCulled = false; scene.add(line);
      return { s, line, x: [.1, -1.6, -2.75][i], h: [2.35, 2.95, 2.35][i] };
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), wet(new THREE.ShadowMaterial({ opacity: .25, depthWrite: false }))); floor.position.y = -3.2; floor.receiveShadow = true; scene.add(floor);

    return (p, w, h, narrow) => {
      const line = paper.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
      edge.value = (h - line) * renderer.getPixelRatio();
      const on = span(p, 1.0, 1.3);
      layers.forEach(l => {
        const x = mix(-5.02, l.cut, span(p, l.t, l.t + .28)); l.plane.constant = -x;
        l.ring.position.x = x; l.ring.visible = x > -4.85; const r = Math.max(.01, radius(x) - l.inset); l.ring.scale.set(1, r, r);
      });
      lm.uniforms.uFade.value = 1 - on;
      const spin = p * 7; prop.rotation.x = spin; crank.rotation.z = spin;
      const show = span(p, 1.3, 1.42) * (1 - span(p, 1.85, 2.0));
      tags.forEach((t, i) => {
        const y = radius(t.x) - layers[i].inset; t.s.position.set(t.x, t.h + .3, 0); t.s.material.opacity = t.line.material.opacity = show; t.line.visible = t.s.visible = show > .01;
        t.line.geometry.attributes.position.set([t.x, y, 0, t.x, t.h, 0]); t.line.geometry.attributes.position.needsUpdate = true;
      });
      const a = span(p, .5, 1.4), b = span(p, 1.85, 2.4), fit = narrow ? Math.max(1, .86 / (w / h)) : Math.max(1, 1.5 / (w / h));
      look(camera, w, h, { az: mix(mix(-24, -40, a), 26, b), el: mix(mix(12, 17, a), 13, b), dist: mix(mix(29, 24, a), 29, b) * fit, x: narrow ? .3 : mix(mix(0, -1, a), .2, b), y: 0, right: narrow ? 0 : .19, up: narrow ? .2 : 0 });
      renderer.render(scene, camera);
    };
  });

  /* ---------- the aircraft ---------- */
  const plane = document.getElementById("aircraft");
  if (plane) scrolled(plane, ({ THREE, renderer, scene, camera, sun }) => {
    sun.position.set(-8, 22, 14);
    const parts = [], lines = new THREE.LineBasicMaterial({ color: C.ink, transparent: true, opacity: .75 });
    const pale = mat(THREE, "#ffffff"), gold = mat(THREE, C.yellow), dark = mat(THREE, "#22322d"), green = mat(THREE, "#1f4b41");
    /* build(group) draws a part in its final place; "from" is how far away it starts */
    function part(from, turn, t, build) {
      const g = new THREE.Group(); scene.add(g); build((geo, m, x = 0, y = 0, z = 0) => {
        const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; g.add(o);
        const e = new THREE.LineSegments(new THREE.EdgesGeometry(geo, 30), lines); e.position.copy(o.position); g.add(e); return o;
      }, g); parts.push({ g, from, turn, t }); return g;
    }
    const box = (a, b, c) => new THREE.BoxGeometry(a, b, c);
    const stick = (add, a, b, w, m) => { const d = new THREE.Vector3().subVectors(b, a), o = add(box(w, w, d.length()), m, (a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2); o.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d.normalize()); o.parent.children.at(-1).quaternion.copy(o.quaternion); };
    const V = (x, y, z) => new THREE.Vector3(x, y, z);
    /* fuselage: an open frame that narrows towards the tail. Nose is towards -x. */
    const size = x => { const t = clamp((x + 1.2) / 5.4); return [mix(.52, .16, t), mix(.55, .18, t)]; };
    const xs = [-2.6, -1.9, -1.2, -.3, .6, 1.5, 2.4, 3.3, 4.2];
    part([0, 0, 0], [0, 0, 0], 0, add => {
      const corner = (x, i, j) => { const [w, h] = size(x); return V(x, j * h, i * w); };
      for (const i of [-1, 1]) for (const j of [-1, 1]) { stick(add, corner(-2.6, i, j), corner(-1.2, i, j), .09, gold); stick(add, corner(-1.2, i, j), corner(4.2, i, j), .09, gold); }
      xs.forEach((x, n) => {
        const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => corner(x, i, j)); c.forEach((q, k) => stick(add, q, c[(k + 1) % 4], .065, gold));
        if (n) for (const i of [-1, 1]) stick(add, corner(xs[n - 1], i, n % 2 ? -1 : 1), corner(x, i, n % 2 ? 1 : -1), .05, gold);
      });
    });
    const foil = new THREE.Shape(); foil.moveTo(-.75, 0); foil.bezierCurveTo(-.78, .22, -.2, .27, .85, .02); foil.bezierCurveTo(.2, .03, -.6, -.12, -.75, 0);
    const wing = new THREE.ExtrudeGeometry(foil, { depth: 4.6, bevelEnabled: false });
    for (const s of [1, -1]) part([-.2, 1.7, s * 2.1], [s * .16, 0, 0], s > 0 ? .1 : .16, add => {
      const m = add(wing, pale, -.2, .66, s > 0 ? 0 : -4.6); m.receiveShadow = true;
      add(box(.42, .035, 1.7), green, .78, .69, s * 3.5);
    });
    part([1.9, .9, 0], [0, 0, .25], .3, add => { add(box(.95, .06, 3), pale, 3.95, .2, 0); add(box(.3, .05, 2.9), green, 4.55, .2, 0); });
    part([2.2, 2.1, 0], [0, 0, -.3], .38, add => {
      const f = new THREE.Shape(); f.moveTo(-.55, 0); f.lineTo(.5, 0); f.lineTo(.5, 1.25); f.lineTo(.05, 1.25);
      add(new THREE.ExtrudeGeometry(f, { depth: .07, bevelEnabled: false }), pale, 3.95, .24, -.035); add(box(.28, 1.2, .06), green, 4.6, .87, 0);
    });
    part([-.4, 2.6, 0], [0, .5, 0], .22, add => { add(box(1.05, .32, .5), dark, -1.55, -.2, 0); add(box(1.05, .1, .5), gold, -1.55, .01, 0); });
    part([.9, -2.0, .6], [.3, .6, 0], .28, add => { add(box(.55, .16, .36), green, .2, -.38, 0); });
    part([-1.5, 0, 0], [0, 0, 0], .44, add => { add(new THREE.CylinderGeometry(.3, .3, .5, 28).rotateZ(Math.PI / 2), dark, -2.9, 0, 0); });
    const spinner = part([-2.9, 0, 0], [0, 0, 0], .5, add => {
      add(new THREE.ConeGeometry(.2, .45, 28).rotateZ(Math.PI / 2), pale, -3.42, 0, 0);
      for (const s of [1, -1]) { const b = add(box(.05, 1.15, .2), dark, -3.25, s * .68, 0); b.rotation.y = s * .4; b.parent.children.at(-1).rotation.y = s * .4; }
    });
    part([-.3, -1.8, 0], [0, 0, .15], .34, add => {
      for (const s of [1, -1]) { stick(add, V(-1.0, -.5, s * .4), V(-1.15, -1.3, s * 1.05), .08, dark); add(new THREE.CylinderGeometry(.34, .34, .18, 28).rotateX(Math.PI / 2), dark, -1.15, -1.3, s * 1.2); }
      stick(add, V(4.0, -.18, 0), V(4.2, -.55, 0), .06, dark); add(new THREE.CylinderGeometry(.13, .13, .08, 20).rotateX(Math.PI / 2), dark, 4.2, -.6, 0);
    });
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(200, 200).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .16, depthWrite: false })); floor.receiveShadow = true; floor.position.y = -1.65; scene.add(floor);
    return (p, w, h, narrow) => {
      for (const a of parts) {
        const k = 1 - span(p, .06 + a.t * .75, .2 + a.t * .75 + .06);
        a.g.position.set(...a.from.map(v => v * k)); a.g.rotation.set(...a.turn.map(v => v * k));
      }
      spinner.rotation.x = Math.max(0, p - .62) * 40;
      floor.position.y = mix(-1.65, -3.6, 1 - span(p, .1, .5));
      const fit = narrow ? Math.max(1, .98 / (w / h)) : Math.max(1, 1.5 / (w / h));
      look(camera, w, h, { az: mix(-52, -28, ease(p)), el: mix(24, 17, ease(p)), dist: mix(32, 24, ease(p)) * fit, x: .5, y: .2, right: narrow ? 0 : .2, up: narrow ? .17 : 0 });
      renderer.render(scene, camera);
    };
  });
})();
