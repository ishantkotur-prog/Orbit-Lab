// Run with:  node --test
const test = require("node:test");
const assert = require("node:assert");
const P = require("../physics.js");

function energyDrift(name, speed, dt, years) {
  let p = P.startPlanet(speed);
  const start = P.energy(p);
  let worst = 0;
  for (let t = 0; t < years; t += dt) {
    p = P.methods[name](p, dt);
    worst = Math.max(worst, Math.abs((P.energy(p) - start) / start));
  }
  return { worst, last: Math.abs((P.energy(p) - start) / start) };
}

test("gravity points towards the Sun and follows 1 / r^2", () => {
  const [ax, ay] = P.acceleration(1, 0);
  assert.ok(ax < 0 && Math.abs(ay) === 0);
  assert.ok(Math.abs(P.acceleration(2, 0)[0] / ax - 0.25) < 1e-12);
});

test("Earth's exact orbit is a circle that takes one year", () => {
  const o = P.exactOrbit(1);
  assert.deepStrictEqual([o.a, o.e, o.period], [1, 0, 1]);
});

// Halving the step should divide the error by 2 (first order), 4 or 16.
for (const [name, low, high] of [["verlet", 3.8, 4.2], ["rk4", 15, 34]]) {
  test(name + " gets more accurate at the expected rate", () => {
    const ratio = P.errorAfterOneOrbit(name, 0.9, 1000) / P.errorAfterOneOrbit(name, 0.9, 2000);
    assert.ok(ratio > low && ratio < high, "ratio was " + ratio);
  });
}

test("Euler gains energy, so its planet spirals outwards", () => {
  let p = P.startPlanet(1);
  const start = P.energy(p);
  for (let i = 0; i < 1000; i++) p = P.methods.euler(p, 0.005);
  assert.ok(P.energy(p) > start);
  assert.ok(Math.hypot(p.x, p.y) > 1.5);
});

test("symplectic Euler and Verlet stay bounded for 200 years", () => {
  assert.ok(energyDrift("symplectic", 0.9, 0.005, 200).worst < 0.02);
  assert.ok(energyDrift("verlet", 0.9, 0.005, 200).worst < 0.002);
});

test("RK4's survival time follows 1 / step^5", () => {
  const ratio = P.escapeYear("rk4", 0.8, 6, 1000) / P.escapeYear("rk4", 0.8, 8, 1000);
  assert.ok(Math.abs(ratio / (8 / 6) ** 5 - 1) < 0.05, "ratio was " + ratio);
});

test("5.3 days is the longest step RK4 survives for 1,000 years", () => {
  assert.strictEqual(P.escapeYear("rk4", 0.8, 5.3, 1000), null);
  assert.ok(P.escapeYear("rk4", 0.8, 5.4, 1000) < 1000);
  assert.strictEqual(P.escapeYear("verlet", 0.8, 20, 1000), null);
});
