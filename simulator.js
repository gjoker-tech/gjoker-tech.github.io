/* Browser version of github.com/gjoker-tech/lap-time-simulator.
   Same physics, track and car as the Python original. */
(function (root) {
  const G = 9.81, AIR = 1.225, STEP = 2;
  const MASS = 798, POWER = 750000, EFFICIENCY = 0.9, GRIP = 1.6;
  const BASE_DRAG = 0.70, K1 = 0.05, K2 = 0.028;

  // name, length (m), corner radius (m)
  const SEGMENTS = [
    ["Start/Finish Straight", 700, Infinity], ["Abbey", 90, 200], ["Farm Curve", 120, 180],
    ["Village", 60, 40], ["The Loop", 50, 25], ["Aintree", 80, 90],
    ["Wellington Straight", 600, Infinity], ["Brooklands", 70, 70], ["Luffield", 150, 50],
    ["Woodcote", 100, 150], ["Copse", 90, 180], ["Link Straight", 150, Infinity],
    ["Maggotts-Becketts", 220, 120], ["Chapel", 90, 150], ["Hangar Straight", 800, Infinity],
    ["Stowe", 110, 140], ["Vale", 100, 40], ["Club", 130, 90]
  ];

  const distance = [0], radius = [SEGMENTS[0][2]];
  for (const [, length, r] of SEGMENTS) {
    const steps = Math.max(1, Math.round(length / STEP));
    for (let i = 0; i < steps; i++) {
      distance.push(distance[distance.length - 1] + length / steps);
      radius.push(r);
    }
  }
  const n = distance.length;

  function simulate(wing) {
    const dragArea = BASE_DRAG + K1 * wing + K2 * wing * wing;
    const drag = v => 0.5 * AIR * dragArea * v * v;
    const grip = v => GRIP * (MASS * G + 0.5 * AIR * wing * v * v);
    const accel = v0 => {
      const v = Math.max(v0, 1);
      return (Math.min(POWER * EFFICIENCY / v, grip(v)) - drag(v)) / MASS;
    };
    const brake = v => (grip(v) + drag(v)) / MASS;
    const limit = radius.map(r => {
      if (r === Infinity) return 200;
      const d = MASS / r - GRIP * 0.5 * AIR * wing;
      return d <= 0 ? 150 : Math.sqrt(GRIP * MASS * G / d);
    });

    const fwd = new Array(n), bwd = new Array(n);
    let start = 0;
    for (let lap = 0; lap < 4; lap++) {
      fwd[0] = Math.min(start, limit[0]);
      for (let i = 1; i < n; i++) {
        const ds = distance[i] - distance[i - 1];
        const v = Math.sqrt(Math.max(fwd[i - 1] ** 2 + 2 * accel(fwd[i - 1]) * ds, 0));
        fwd[i] = Math.min(v, limit[i]);
      }
      start = fwd[n - 1];
    }
    bwd[n - 1] = limit[n - 1];
    for (let i = n - 2; i >= 0; i--) {
      const ds = distance[i + 1] - distance[i];
      const v = Math.sqrt(Math.max(bwd[i + 1] ** 2 + 2 * brake(bwd[i + 1]) * ds, 0));
      bwd[i] = Math.min(v, limit[i]);
    }
    const speed = fwd.map((v, i) => Math.max(Math.min(v, bwd[i]), 0.5));
    let time = 0;
    for (let i = 1; i < n; i++) time += (distance[i] - distance[i - 1]) / ((speed[i] + speed[i - 1]) / 2);
    return { time, speed, top: Math.max(...speed) * 3.6, slowest: Math.min(...speed) * 3.6 };
  }

  root.LapSim = { simulate, distance, SEGMENTS, length: distance[n - 1] };
})(typeof window === "undefined" ? globalThis : window);
