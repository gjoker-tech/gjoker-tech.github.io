/* The steel frame that builds itself as the page scrolls.
   Every piece is a "stick": it has a start, an end, a cross-section and a time window,
   and it grows from start to end while the scroll position passes through that window. */
(async function () {
  const build = document.getElementById("build"), canvas = document.getElementById("frame");
  const steps = [...build.querySelectorAll("[data-step]")], hero = steps[0];
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  let THREE, renderer;
  try {
    THREE = await import("https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.min.js");
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  } catch (e) { build.classList.add("flat"); return; }

  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const clamp = v => Math.min(1, Math.max(0, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); };

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(26, 1, 1, 400);
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene.add(new THREE.HemisphereLight(0xe6f2ec, 0x1c4238, 1.7));
  const sun = new THREE.DirectionalLight(0xfff8ea, 2.9);
  sun.position.set(-22, 34, 26);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.normalBias = 0.05;
  Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 5, far: 95 });
  scene.add(sun);

  /* ---------- sizes, in metres ---------- */
  const X = [-9, -3, 3, 9], Z = [-5.5, 0, 5.5], STOREY = 3.6, FLOORS = 4;
  const STEEL = new THREE.Color("#eef3f1"), NEW = new THREE.Color("#f5bf26"), SLAB = new THREE.Color("#6f938a");

  /* ---------- shapes: an I-section and a plain box, each 1 long ---------- */
  const iShape = new THREE.Shape();
  [[-.5, -.5], [.5, -.5], [.5, -.36], [.09, -.36], [.09, .36], [.5, .36], [.5, .5], [-.5, .5], [-.5, .36], [-.09, .36], [-.09, -.36], [-.5, -.36]]
    .forEach(([x, y], i) => i ? iShape.lineTo(x, y) : iShape.moveTo(x, y));
  const iGeo = new THREE.ExtrudeGeometry(iShape, { depth: 1, bevelEnabled: false });
  const boxGeo = new THREE.BoxGeometry(1, 1, 1).translate(0, 0, .5);

  const UP = V(0, 1, 0), SIDE = V(1, 0, 0);
  function stick(a, b, w, h, t0, t1, color, extra) {
    const dir = b.clone().sub(a), len = dir.length();
    dir.normalize();
    const x = new THREE.Vector3().crossVectors(Math.abs(dir.y) > .99 ? SIDE : UP, dir).normalize();
    const y = new THREE.Vector3().crossVectors(dir, x);
    const q = new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, dir));
    return { a, b, dir, x, y, q, len, w, h, t0, t1, color, ...extra };
  }

  const steel = [], solid = [], lifts = [];
  X.forEach(x => Z.forEach(z => solid.push(stick(V(x, -.75, z), V(x, -.2, z), 1.7, 1.7, .5, .8, SLAB))));
  solid.push(stick(V(-10.2, -.14, 0), V(10.2, -.14, 0), 13.4, .28, .75, 1.3, SLAB));

  for (let f = 0; f < FLOORS; f++) {
    const y0 = f * STOREY, y1 = y0 + STOREY, start = f + 1.5, span = .86;
    const at = (a, b) => [start + a * span, start + b * span];
    X.forEach((x, i) => Z.forEach((z, k) => {
      const lift = i === 2 && k === 2;
      const s = stick(V(x, y0, z), V(x, y1, z), .44, .44, ...(lift ? at(0, .3) : at(.02 + i * .05, .24 + i * .05)), STEEL, { lift });
      steel.push(s); if (lift) lifts.push(s);
    }));
    Z.forEach((z, k) => X.slice(0, 3).forEach((x, i) => {
      const lift = k === 2 && i > 0;
      const s = stick(V(x, y1 - .26, z), V(x + 6, y1 - .26, z), .26, .5, ...(lift ? at(i * .3, i * .3 + .3) : at(.3 + i * .1, .5 + i * .1)), STEEL, { lift });
      steel.push(s); if (lift) lifts.push(s);
    }));
    X.forEach((x, i) => Z.slice(0, 2).forEach((z, k) =>
      steel.push(stick(V(x, y1 - .26, z), V(x, y1 - .26, z + 5.5), .26, .5, ...at(.4 + i * .08, .6 + i * .08), STEEL))));
    for (let i = 0; i < 3; i++) for (let k = 0; k < 2; k++) {
      if (i === 0 && k === 1) continue;                        /* opening for the stairs */
      solid.push(stick(V(X[i], y1 + .09, Z[k] + 2.75), V(X[i] + 6, y1 + .09, Z[k] + 2.75), 5.5, .18, ...at(.66 + i * .08, .84 + i * .08), SLAB));
    }
    const n = 12;
    for (let s = 0; s < n; s++) {
      const x = -8.2 + s * .4, y = y0 + (s + 1) * STOREY / n;
      solid.push(stick(V(x, y, 1.6), V(x, y, 3.1), .42, .09, ...at(.6 + s * .02, .7 + s * .02), STEEL));
    }
    for (const z of [1.6, 3.1]) solid.push(stick(V(-8.4, y0 + .15, z), V(-3.5, y1 - .1, z), .09, .34, ...at(.55, .8), STEEL));
  }

  /* ---------- tower crane ---------- */
  const CR = V(4.5, 0, -10), JIB = 20.8, REACH = 27, mast = [], jib = [], R = .75;
  const yellow = (list, a, b, w, t0, t1) => list.push(stick(a, b, w, w, t0, t1, NEW));
  const cor = [[-R, -R], [R, -R], [R, R], [-R, R]];
  for (let s = 0; s < 14; s++) {
    const y = s * 1.6, t = .55 + s * .025;
    cor.forEach(([x, z], c) => {
      const [x2, z2] = cor[(c + 1) % 4];
      yellow(mast, V(x, y, z), V(x, y + 1.6, z), .17, t, t + .05);
      yellow(mast, s % 2 ? V(x, y, z) : V(x2, y, z2), s % 2 ? V(x2, y + 1.6, z2) : V(x, y + 1.6, z), .08, t + .02, t + .07);
      yellow(mast, V(x, y + 1.6, z), V(x2, y + 1.6, z2), .08, t + .03, t + .07);
    });
  }
  const J = .95;
  for (const z of [-.5, .5]) {
    yellow(jib, V(-9, 0, z), V(0, 0, z), .16, J, J + .1);
    yellow(jib, V(0, 0, z), V(REACH, 0, z), .16, J, J + .25);
  }
  yellow(jib, V(0, 1.1, 0), V(REACH - 1, 1.1, 0), .16, J, J + .25);
  for (let i = 0; i < 18; i++) {
    const x = i * 1.5, t = J + i * .013;
    for (const z of [-.5, .5]) {
      yellow(jib, V(x, 0, z), V(x + .75, 1.1, 0), .07, t, t + .04);
      yellow(jib, V(x + .75, 1.1, 0), V(Math.min(REACH, x + 1.5), 0, z), .07, t + .02, t + .05);
    }
    yellow(jib, V(x, 0, -.5), V(x, 0, .5), .07, t, t + .04);
  }
  yellow(jib, V(0, 0, 0), V(0, 4.2, 0), .28, J, J + .1);
  yellow(jib, V(0, 4.2, 0), V(18, 1.1, 0), .07, J + .1, J + .25);
  yellow(jib, V(0, 4.2, 0), V(-8.5, 0, 0), .07, J + .1, J + .25);
  jib.push(stick(V(-9, -.7, 0), V(-6.6, -.7, 0), 1.5, 1.7, J + .12, J + .22, SLAB));
  jib.push(stick(V(.2, -.75, 1.25), V(1.7, -.75, 1.25), 1.1, 1.5, J + .05, J + .15, STEEL));

  const crane = new THREE.Group(), top = new THREE.Group();
  crane.position.copy(CR); top.position.y = JIB; crane.add(top); scene.add(crane);

  function batch(list, geo, parent) {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({ roughness: .62, metalness: .05, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1 }), list.length);
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false;
    list.forEach((s, i) => m.setColorAt(i, s.color));
    parent.add(m);
    return { m, list };
  }
  const batches = [batch(steel, iGeo, scene), batch(solid, boxGeo, scene), batch(mast, boxGeo, crane), batch(jib, boxGeo, top)];

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(300, 300).rotateX(-Math.PI / 2), new THREE.ShadowMaterial({ opacity: .3, depthWrite: false }));
  ground.position.y = -.3; ground.receiveShadow = true; scene.add(ground);

  /* ---------- the drawing: thin lines, dark on paper and pale on green ---------- */
  const pos = [], end = [], tip = [], wait = [];
  const line = (a, b, d) => { for (const e of [0, 1]) { pos.push(a.x, a.y, a.z); end.push(b.x, b.y, b.z); tip.push(e); wait.push(d); } };
  for (const s of steel) for (const i of [-.5, .5]) for (const j of [-.5, .5]) {
    const o = s.x.clone().multiplyScalar(i * s.w).addScaledVector(s.y, j * s.h);
    line(s.a.clone().add(o), s.b.clone().add(o), .1 + s.a.y / 14.4 * .5);
  }
  X.forEach(x => line(V(x, 0, 8.6), V(x, 0, -7.5), 0));
  Z.forEach(z => line(V(-11.6, 0, z), V(11, 0, z), 0));
  const lineGeo = new THREE.BufferGeometry();
  lineGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  lineGeo.setAttribute("aEnd", new THREE.Float32BufferAttribute(end, 3));
  lineGeo.setAttribute("aTip", new THREE.Float32BufferAttribute(tip, 1));
  lineGeo.setAttribute("aWait", new THREE.Float32BufferAttribute(wait, 1));
  const INK = new THREE.Color("#17231f"), PALE = new THREE.Color("#a9c6ba");
  const lineMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uT: { value: calm ? 1 : 0 }, uEdge: { value: 0 }, uInk: { value: INK }, uPale: { value: PALE } },
    vertexShader: `attribute vec3 aEnd; attribute float aTip, aWait; uniform float uT;
      void main(){ float t = smoothstep(aWait, aWait + .4, uT);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(mix(position, aEnd, aTip * t), 1.); }`,
    fragmentShader: `uniform float uEdge; uniform vec3 uInk, uPale;
      void main(){ bool paper = gl_FragCoord.y > uEdge;
        gl_FragColor = vec4(paper ? uInk : uPale, paper ? .62 : .5);
        #include <colorspace_fragment>
      }`
  });
  const drawing = new THREE.LineSegments(lineGeo, lineMat);
  drawing.frustumCulled = false; scene.add(drawing);

  const bubbles = [];
  function bubble(text, p) {
    const c = document.createElement("canvas"); c.width = c.height = 128;
    const g = c.getContext("2d");
    g.strokeStyle = g.fillStyle = "#fff"; g.lineWidth = 5;
    g.beginPath(); g.arc(64, 64, 56, 0, 7); g.stroke();
    g.font = "500 62px Barlow, Arial"; g.textAlign = "center"; g.textBaseline = "middle"; g.fillText(text, 64, 68);
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
    s.position.copy(p); s.scale.setScalar(1.5); scene.add(s); bubbles.push(s);
  }
  try { await document.fonts.load("500 62px Barlow"); } catch {}
  ["A", "B", "C", "D"].forEach((t, i) => bubble(t, V(X[i], 0, 9.35)));
  ["1", "2", "3"].forEach((t, i) => bubble(t, V(-12.35, 0, Z[i])));

  /* ---------- hook, cable and slings ---------- */
  const ropeGeo = new THREE.BufferGeometry().setAttribute("position", new THREE.BufferAttribute(new Float32Array(18), 3));
  const rope = new THREE.LineSegments(ropeGeo, new THREE.LineBasicMaterial({ color: "#f3f7f5" }));
  rope.frustumCulled = false; scene.add(rope);
  const hook = new THREE.Mesh(new THREE.BoxGeometry(.4, .6, .4), new THREE.MeshStandardMaterial({ color: NEW }));
  hook.castShadow = true; scene.add(hook);

  const YARD = V(13.6, .4, -1), polar = p => ({ r: Math.hypot(p.x - CR.x, p.z - CR.z), a: Math.atan2(-(p.z - CR.z), p.x - CR.x) });
  const mid = s => s.a.clone().add(s.b).multiplyScalar(.5);
  const yard = polar(YARD), SAFE = 1.9;
  const near = (a, ref) => { while (a - ref > Math.PI) a -= 2 * Math.PI; while (a - ref < -Math.PI) a += 2 * Math.PI; return a; };

  /* Where the crane is for a given scroll position, and which piece it carries. */
  function craneAt(p) {
    let from = { ...yard, y: 14 }, cur = null, u = 0;
    for (const s of lifts) {
      if (p >= s.t1) { const m = mid(s); from = { ...polar(m), y: topOf(s) + SAFE }; continue; }
      if (p >= s.t0) { cur = s; u = (p - s.t0) / (s.t1 - s.t0); }
      break;
    }
    if (!cur) return { ...from, y: from.y + 2 * ease(1), load: null };
    const goal = polar(mid(cur)), ya = near(yard.a, goal.a), fa = near(from.a, ya), drop = topOf(cur) + SAFE;
    const high = Math.min(JIB - 2.5, drop + 4.5), low = YARD.y + topOf(cur) - mid(cur).y + SAFE;
    if (u < .3) { const t = ease(u / .3); return { a: mix(fa, ya, t), r: mix(from.r, yard.r, t), y: mix(from.y, low, ease((u - .1) / .2)), load: null }; }
    if (u < .48) return { a: ya, r: yard.r, y: mix(low, high, ease((u - .3) / .18)), load: cur, turn: 0 };
    if (u < .78) { const t = ease((u - .48) / .3); return { a: mix(ya, goal.a, t), r: mix(yard.r, goal.r, t), y: high, load: cur, turn: t }; }
    return { ...goal, y: mix(high, drop, ease((u - .78) / .22)), load: cur, turn: 1 };
  }
  function topOf(s) { return Math.max(s.a.y, s.b.y) + (s.dir.y ? 0 : s.h / 2); }

  /* ---------- drawing one frame for scroll position p ---------- */
  const M = new THREE.Matrix4(), S = V(1, 1, 1), P = V(0, 0, 0), Q = new THREE.Quaternion(), T = new THREE.Quaternion(), C = new THREE.Color();
  const HIDE = new THREE.Matrix4().makeScale(0, 0, 0);
  /* scroll position, angle, tilt, distance, height looked at */
  const CAMS = [[0, 32, 13, 62, 6.2], [1, 40, 27, 57, 3.6], [2, 24, 16, 52, 5], [3, -14, 13, 54, 7], [4, -38, 17, 60, 8.4], [5, 28, 11, 82, 10.6], [6, 40, 14, 80, 10]];

  function draw(p) {
    const c = craneAt(p), px = CR.x + Math.cos(c.a) * c.r, pz = CR.z - Math.sin(c.a) * c.r;
    top.rotation.y = c.a;
    for (const { m, list } of batches) {
      list.forEach((s, i) => {
        const t = clamp((p - s.t0) / (s.t1 - s.t0));
        if (s.lift) {
          if (p < s.t1 && c.load !== s) return m.setMatrixAt(i, HIDE);
          P.copy(s.a); Q.copy(s.q);
          if (c.load === s) {
            T.setFromAxisAngle(UP, s.dir.y ? 0 : (1 - c.turn) * 1.1);
            const centre = mid(s), off = s.a.clone().sub(centre).applyQuaternion(T);
            P.set(px, c.y - SAFE - (topOf(s) - centre.y), pz).add(off);
            Q.premultiply(T);
          }
          S.set(s.w, s.h, s.len);
          C.copy(NEW).lerp(s.color, ease((p - s.t1) / .18));
        } else {
          if (t <= 0) return m.setMatrixAt(i, HIDE);
          P.copy(s.a); Q.copy(s.q); S.set(s.w, s.h, s.len * ease(t));
          C.copy(s.color);
        }
        m.setMatrixAt(i, M.compose(P, Q, S)); m.setColorAt(i, C);
      });
      m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
    }
    const up = p > 1.18, r = ropeGeo.attributes.position;
    rope.visible = hook.visible = up;
    hook.position.set(px, c.y, pz);
    r.setXYZ(0, px, JIB, pz); r.setXYZ(1, px, c.y, pz);
    const L = c.load, half = L && !L.dir.y ? L.len * .32 : 0, d = L ? L.dir.clone().applyQuaternion(T) : V(0, 0, 0);
    for (const [k, g] of [[2, -1], [4, 1]]) { r.setXYZ(k, px, c.y, pz); r.setXYZ(k + 1, px + d.x * half * g, L ? c.y - SAFE : c.y, pz + d.z * half * g); }
    r.needsUpdate = true;

    let i = 0; while (i < CAMS.length - 2 && p > CAMS[i + 1][0]) i++;
    const A = CAMS[i], B = CAMS[i + 1], t = ease((p - A[0]) / (B[0] - A[0])), k = n => mix(A[n], B[n], t);
    const w = canvas.clientWidth, h = canvas.clientHeight, narrow = w < 860;
    const az = k(1) * Math.PI / 180, el = k(2) * Math.PI / 180, dist = k(3) * (narrow ? Math.max(1.12, 1.02 / (w / h)) : Math.max(1, 1.45 / (w / h)));
    camera.position.set(Math.sin(az) * Math.cos(el) * dist, k(4) + Math.sin(el) * dist, Math.cos(az) * Math.cos(el) * dist);
    camera.lookAt(0, k(4), 0);
    if (narrow) camera.setViewOffset(w, h, 0, h * mix(-.06, .17, clamp(p)), w, h);
    else camera.setViewOffset(w, h, -w * .185, h * mix(-.05, 0, clamp(p)), w, h);
    camera.updateMatrixWorld();

    const edge = hero.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top;
    lineMat.uniforms.uEdge.value = (h - edge) * renderer.getPixelRatio();
    for (const b of bubbles) {
      const sy = (1 - P.copy(b.position).project(camera).y) / 2 * h;
      b.material.color.copy(sy < edge ? INK : PALE);
      b.material.opacity = clamp(lineMat.uniforms.uT.value * 2 - .2);
    }
    renderer.render(scene, camera);
  }

  /* ---------- scroll position, in steps ---------- */
  function progress() {
    const line = canvas.getBoundingClientRect().top + 1;
    for (let i = steps.length - 1; i >= 0; i--) {
      const r = steps[i].getBoundingClientRect();
      if (r.top <= line || !i) return Math.max(0, i + clamp((line - r.top) / r.height));
    }
    return 0;
  }
  let now = null, queued = false, last = 0, began = performance.now();
  function frame() {
    queued = false;
    const goal = progress(), time = performance.now(), dt = Math.min(200, time - last); last = time;
    now = now === null || calm ? goal : Math.abs(goal - now) < .0008 ? goal : now + (goal - now) * (1 - Math.exp(-dt / 95));
    if (lineMat.uniforms.uT.value < 1) lineMat.uniforms.uT.value = Math.min(1, (performance.now() - began) / 1500);
    draw(calm ? Math.floor(now) + .45 * (now >= 1) : now);
    if (now !== goal || lineMat.uniforms.uT.value < 1) ask();
  }
  const ask = () => { if (!queued) { queued = true; if (performance.now() - last > 200) last = performance.now() - 16; requestAnimationFrame(frame); } };
  function size() {
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); ask();
  }
  new ResizeObserver(size).observe(canvas);
  addEventListener("scroll", () => { if (build.getBoundingClientRect().bottom > -50) ask(); }, { passive: true });
  size();
})();

/* Fit the outlined name to its letters once the font has loaded. */
(async function () {
  try { await document.fonts.load("700 200px Barlow"); } catch {}
  for (const svg of document.querySelectorAll(".title svg")) {
    const b = svg.querySelector("text").getBBox();
    svg.setAttribute("viewBox", `${b.x - 4} ${-152} ${b.width + 8} ${200}`);
  }
  document.querySelector(".title").classList.add("ready");
})();
