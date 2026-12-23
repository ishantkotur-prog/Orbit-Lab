// physics.js: the maths behind Orbit Lab. No drawing happens here.
//
// Units: distance in AU, time in years. The Sun sits at (0, 0).
// In these units G * (mass of the Sun) = 4 * pi^2.

const GM = 4 * Math.PI ** 2;

// Newton's law of gravity: size GM / r^2, pointing from the planet to the Sun.
// (x / r, y / r) points away from the Sun, so the minus sign turns it round.
function acceleration(x, y) {
  const r = Math.hypot(x, y);
  return [(-GM * x) / r ** 3, (-GM * y) / r ** 3];
}

// Energy per kilogram: kinetic + potential. On a real orbit it never changes.
function energy(p) {
  return (p.vx ** 2 + p.vy ** 2) / 2 - GM / Math.hypot(p.x, p.y);
}

// A planet 1 AU from the Sun, moving sideways.
// speed = 1 gives a circle. Below 1 it falls inwards, above 1 it swings outwards.
function startPlanet(speed) {
  return { x: 1, y: 0, vx: 0, vy: speed * 2 * Math.PI };
}

// The exact orbit for that start, from Kepler's laws (needs speed < sqrt(2)).
function exactOrbit(speed) {
  const a = 1 / (2 - speed ** 2);          // half the long axis
  const e = Math.abs(speed ** 2 - 1);      // 0 = circle, near 1 = very stretched
  return { a, e, b: a * Math.sqrt(1 - e ** 2), centreX: 1 - a, period: a ** 1.5 };
}

// Four ways to move the planet forward by a small time dt.
const methods = {
  // Move using the old velocity, then change the velocity using the old position.
  euler(p, dt) {
    const [ax, ay] = acceleration(p.x, p.y);
    return {
      x: p.x + p.vx * dt,
      y: p.y + p.vy * dt,
      vx: p.vx + ax * dt,
      vy: p.vy + ay * dt,
    };
  },

  // Same two lines, but change the velocity first and move with the NEW velocity.
  symplectic(p, dt) {
    const [ax, ay] = acceleration(p.x, p.y);
    const vx = p.vx + ax * dt;
    const vy = p.vy + ay * dt;
    return { x: p.x + vx * dt, y: p.y + vy * dt, vx, vy };
  },

  // Half a velocity change, a full move, then the other half.
  verlet(p, dt) {
    const [ax, ay] = acceleration(p.x, p.y);
    const hx = p.vx + (ax * dt) / 2;
    const hy = p.vy + (ay * dt) / 2;
    const x = p.x + hx * dt;
    const y = p.y + hy * dt;
    const [bx, by] = acceleration(x, y);
    return { x, y, vx: hx + (bx * dt) / 2, vy: hy + (by * dt) / 2 };
  },

  // Runge-Kutta 4: try four slopes across the step and take a weighted average.
  rk4(p, dt) {
    const slope = (q) => {
      const [ax, ay] = acceleration(q.x, q.y);
      return { x: q.vx, y: q.vy, vx: ax, vy: ay };
    };
    const move = (q, k, h) => ({
      x: q.x + k.x * h,
      y: q.y + k.y * h,
      vx: q.vx + k.vx * h,
      vy: q.vy + k.vy * h,
    });
    const k1 = slope(p);
    const k2 = slope(move(p, k1, dt / 2));
    const k3 = slope(move(p, k2, dt / 2));
    const k4 = slope(move(p, k3, dt));
    const mix = (n) => p[n] + (dt / 6) * (k1[n] + 2 * k2[n] + 2 * k3[n] + k4[n]);
    return { x: mix("x"), y: mix("y"), vx: mix("vx"), vy: mix("vy") };
  },
};

// Go round exactly once in `steps` steps. A perfect method ends where it began,
// so the distance from the start (in AU) is the method's error.
function errorAfterOneOrbit(name, speed, steps) {
  const dt = exactOrbit(speed).period / steps;
  let p = startPlanet(speed);
  for (let i = 0; i < steps; i++) p = methods[name](p, dt);
  return Math.hypot(p.x - 1, p.y);
}

// The year in which the planet gains enough energy to leave for good,
// or null if it is still in orbit after `limit` years.
function escapeYear(name, speed, stepInDays, limit) {
  const dt = stepInDays / 365.25;
  let p = startPlanet(speed);
  for (let t = dt; t <= limit; t += dt) {
    p = methods[name](p, dt);
    if (energy(p) >= 0) return t;
  }
  return null;
}

const Physics = { GM, acceleration, energy, startPlanet, exactOrbit, methods, errorAfterOneOrbit, escapeYear };
if (typeof module !== "undefined") module.exports = Physics;   // lets Node run the tests
