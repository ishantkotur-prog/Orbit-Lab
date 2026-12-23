// app.js: controls, drawing and the experiments table. The maths is in physics.js.
{
  const $ = (id) => document.getElementById(id);
  const css = getComputedStyle(document.documentElement);
  const colour = (name) => css.getPropertyValue("--" + name).trim();

  const LIST = [
    { id: "euler", name: "Euler", dash: [] },
    { id: "symplectic", name: "Symplectic Euler", dash: [9, 4] },
    { id: "verlet", name: "Verlet", dash: [2, 4] },
    { id: "rk4", name: "RK4", dash: [] },
  ];
  const PRESETS = [
    { name: "Stretched orbit", step: 5, speed: 0.8, rate: 0.5 },
    { name: "Circle", step: 5, speed: 1, rate: 0.5 },
    { name: "Tiny steps", step: 0.5, speed: 0.8, rate: 0.5 },
    { name: "RK4 fails", step: 10, speed: 0.8, rate: 8 },
    { name: "RK4 fails fast", step: 15, speed: 0.8, rate: 1 },
  ];
  const TRAIL = 700;       // positions remembered for each planet
  const GONE = 60;         // AU; beyond this we stop calculating

  let set = { ...PRESETS[0] };
  try { set = { ...set, ...JSON.parse(localStorage.getItem("orbit-lab") || "{}") }; } catch {}

  let bodies, samples, every, stepCount, time, owed, playing = true, last = 0;

  // ---------- simulation ----------
  function restart() {
    time = 0; stepCount = 0; owed = 0; every = 1; samples = [];
    bodies = LIST.map((m) => {
      const p = startPlanet(set.speed);
      return { ...m, p, start: energy(p), error: 0, trail: [[p.x, p.y]], escaped: null, gone: false };
    });
  }

  function stepAll() {
    const dt = set.step / 365.25;
    time += dt; stepCount++;
    for (const b of bodies) {
      if (b.gone) continue;
      b.p = methods[b.id](b.p, dt);
      const e = energy(b.p);
      b.error = Math.abs((e - b.start) / b.start);
      if (e >= 0 && b.escaped === null) b.escaped = time;     // enough energy to never return
      b.trail.push([b.p.x, b.p.y]);
      if (b.trail.length > TRAIL) b.trail.shift();
      if (Math.hypot(b.p.x, b.p.y) > GONE) b.gone = true;
    }
    if (stepCount % every === 0) {
      samples.push([time, ...bodies.map((b) => b.error)]);
      if (samples.length > 900) {                             // thin out, then sample half as often
        samples = samples.filter((_, i) => i % 2);
        every *= 2;
      }
    }
  }

  // ---------- drawing ----------
  function fit(canvas) {
    const box = canvas.getBoundingClientRect(), k = devicePixelRatio || 1;
    const w = Math.round(box.width * k), h = Math.round(box.height * k);
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const c = canvas.getContext("2d");
    c.setTransform(k, 0, 0, k, 0, 0);
    c.clearRect(0, 0, box.width, box.height);
    c.font = "500 15px Jost, sans-serif";
    return [c, box.width, box.height];
  }

  const stars = Array.from({ length: 90 }, (_, i) => [(i * 0.618034) % 1, (i * i * 0.137) % 1, i % 7 ? 0.7 : 1.4]);

  function drawSpace() {
    const [c, w, h] = fit($("space"));
    const o = exactOrbit(set.speed);
    const reach = Math.max(1, 2 * o.a - 1, o.b) * 1.45;
    const k = Math.min(w, h) / 2 / reach;
    const X = (x) => w / 2 + x * k, Y = (y) => h / 2 - y * k;

    c.fillStyle = colour("line");
    for (const [sx, sy, r] of stars) { c.beginPath(); c.arc(sx * w, sy * h, r, 0, 7); c.fill(); }

    c.strokeStyle = colour("soft"); c.lineWidth = 1; c.setLineDash([5, 6]);
    c.beginPath(); c.ellipse(X(o.centreX), Y(0), o.a * k, o.b * k, 0, 0, 7); c.stroke(); c.setLineDash([]);

    const glow = c.createRadialGradient(X(0), Y(0), 4, X(0), Y(0), 46);
    glow.addColorStop(0, "rgba(255,226,150,.6)"); glow.addColorStop(1, "rgba(255,226,150,0)");
    c.fillStyle = glow; c.beginPath(); c.arc(X(0), Y(0), 46, 0, 7); c.fill();
    c.fillStyle = "#ffe296"; c.beginPath(); c.arc(X(0), Y(0), 13, 0, 7); c.fill();

    for (const b of bodies) {
      c.strokeStyle = colour(b.id); c.lineWidth = 2; c.globalAlpha = 0.75; c.setLineDash(b.dash);
      c.beginPath();
      for (const [x, y] of b.trail) c.lineTo(X(x), Y(y));
      c.stroke();
    }
    c.globalAlpha = 1; c.setLineDash([]);

    const used = [];
    for (const b of bodies) {
      const x = X(b.p.x), y = Y(b.p.y);
      if (x < 0 || y < 0 || x > w || y > h) continue;
      c.fillStyle = colour(b.id); c.strokeStyle = colour("deep"); c.lineWidth = 2;
      c.beginPath(); c.arc(x, y, 8, 0, 7); c.fill(); c.stroke();
      if (bodies.some((q) => q !== b && !q.gone && Math.hypot(X(q.p.x) - x, Y(q.p.y) - y) < 22)) continue;   // too close to label clearly
      const tw = c.measureText(b.name).width, lx = x + 14 + tw > w ? x - 14 - tw : x + 14;
      if (used.some(([ux, uy, uw]) => Math.abs(uy - y) < 18 && lx < ux + uw + 6 && ux < lx + tw + 6)) continue;
      used.push([lx, y, tw]);
      c.fillStyle = colour("ink"); c.fillText(b.name, lx, y + 5);
    }
    $("clock").textContent = "Year " + time.toFixed(time < 100 ? 1 : 0) + ". The dashed line is the exact orbit.";
  }

  const LOW = -10, HIGH = 2;       // chart covers 10^-10 to 10^2
  const words = { "-10": "0.00000001%", "-8": "0.000001%", "-6": "0.0001%", "-4": "0.01%", "-2": "1%", 0: "100%", 2: "" };
  let hover = null, plot = null;

  function drawChart() {
    const [c, w, h] = fit($("chart"));
    const L = 100, R = w - 8, T = 12, B = h - 30;
    const end = Math.max(time, 0.1);
    const X = (t) => L + (t / end) * (R - L);
    const Y = (e) => B - ((Math.max(LOW, Math.min(HIGH, Math.log10(e || 1e-99))) - LOW) / (HIGH - LOW)) * (B - T);
    plot = { L, R, end };
    c.lineWidth = 1; c.textAlign = "right";
    for (let d = LOW; d <= HIGH; d += 2) {
      c.strokeStyle = colour("line"); c.beginPath(); c.moveTo(L, Y(10 ** d)); c.lineTo(R, Y(10 ** d)); c.stroke();
      c.fillStyle = colour("soft"); c.fillText(words[d], L - 8, Y(10 ** d) + 5);
    }
    c.textAlign = "left"; c.fillText("Start", L, h - 8);
    c.textAlign = "right"; c.fillText("Year " + end.toFixed(end < 100 ? 1 : 0), R, h - 8); c.textAlign = "left";
    bodies.forEach((b, i) => {
      c.strokeStyle = colour(b.id); c.lineWidth = 2; c.setLineDash(b.dash);
      c.beginPath(); for (const s of samples) c.lineTo(X(s[0]), Y(s[i + 1])); c.stroke();
    });
    c.setLineDash([]);
    if (hover !== null && samples.length) {
      const s = samples.reduce((a, q) => (Math.abs(q[0] - hover) < Math.abs(a[0] - hover) ? q : a));
      c.strokeStyle = colour("soft"); c.lineWidth = 1;
      c.beginPath(); c.moveTo(X(s[0]), T); c.lineTo(X(s[0]), B); c.stroke();
      $("tip").textContent = "Year " + s[0].toFixed(2) + ": " + LIST.map((m, i) => m.name + " " + percent(s[i + 1])).join(", ");
    }
  }

  function percent(e) {
    const v = e * 100;
    if (v >= 1000) return "over 1,000%";
    if (v >= 0.01) return v.toFixed(v >= 10 ? 0 : 2) + "%";
    return v < 1e-9 ? "under 0.000000001%" : v.toFixed(Math.min(10, 1 - Math.floor(Math.log10(v)))) + "%";
  }

  function drawReadings() {
    bodies.forEach((b, i) => {
      const row = $("read").tBodies[0].rows[i];
      row.cells[1].textContent = b.escaped !== null ? "Escaped, year " + b.escaped.toFixed(1) : Math.hypot(b.p.x, b.p.y).toFixed(2) + " AU";
      row.cells[2].textContent = percent(b.error);
    });
  }

  function drawAll() { drawSpace(); drawChart(); drawReadings(); }

  // ---------- controls ----------
  function showSettings() {
    $("step").value = set.step; $("speed").value = set.speed; $("rate").value = set.rate;
    $("stepOut").textContent = set.step + (set.step === 1 ? " day" : " days");
    $("speedOut").textContent = set.speed.toFixed(2) + " × circular";
    $("rateOut").textContent = set.rate.toFixed(1) + " years per second";
    [...$("presets").children].forEach((b, i) => {
      const on = ["step", "speed", "rate"].every((k) => PRESETS[i][k] === set[k]);
      b.classList.toggle("on", on); b.setAttribute("aria-pressed", on);
    });
    try { localStorage.setItem("orbit-lab", JSON.stringify(set)); } catch {}
  }
  function setPlaying(on) { playing = on; $("play").textContent = on ? "Pause" : "Play"; }

  for (const q of PRESETS) {
    const b = document.createElement("button");
    b.textContent = q.name;
    b.onclick = () => { set = { ...q }; showSettings(); restart(); setPlaying(true); drawAll(); };
    $("presets").append(b);
  }
  for (const key of ["step", "speed", "rate"]) {
    $(key).oninput = () => {
      set[key] = Number($(key).value);
      showSettings();
      if (key !== "rate") restart();       // playback speed can change without starting again
      drawAll();
    };
  }
  $("play").onclick = () => setPlaying(!playing);
  $("restart").onclick = () => { restart(); drawAll(); };
  $("chart").onpointermove = (ev) => {
    const x = ev.clientX - $("chart").getBoundingClientRect().left;
    hover = Math.max(0, Math.min(1, (x - plot.L) / (plot.R - plot.L))) * plot.end;
    drawChart();
  };
  $("chart").onpointerleave = () => { hover = null; $("tip").textContent = "Point at the chart to read exact values."; drawChart(); };

  for (const m of LIST) {
    const row = $("read").tBodies[0].insertRow();
    row.insertCell().innerHTML = `<i class="key" style="border-color:var(--${m.id})"></i>${m.name}`;
    row.insertCell(); row.insertCell();
  }

  // ---------- the experiments table ----------
  function distance(au) {
    const km = au * 149597871;
    if (km >= 1e6) return Number((km / 1e6).toPrecision(2)) + " million km";
    return Number(km.toPrecision(2)).toLocaleString("en") + " km";
  }
  function survive(id) {
    const year = escapeYear(id, 0.8, 10, 1000);
    return year === null ? "Still in orbit" : "Escaped in year " + Math.round(year);
  }
  for (const m of LIST) {
    const row = $("exp").tBodies[0].insertRow();
    for (const text of [m.name, distance(errorAfterOneOrbit(m.id, 0.8, 100)), distance(errorAfterOneOrbit(m.id, 0.8, 400)), survive(m.id)])
      row.insertCell().textContent = text;
  }

  // ---------- how long RK4 lasts at each step size ----------
  for (const days of [5.3, 5.5, 6, 7, 8, 10, 15]) {
    const year = escapeYear("rk4", 0.8, days, 1000);
    const row = document.createElement("div");
    row.innerHTML = `<span>${days} days</span><i style="width:${(year ?? 1000) / 10}%"></i>`;
    const label = document.createElement("b");
    label.textContent = year === null ? "over 1,000 years" : Math.round(year) + " years";
    row.append(label);
    $("life").append(row);
  }

  // ---------- main loop ----------
  function frame(now) {
    const seconds = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (playing) {
      owed += seconds * set.rate;                        // simulated years we still need to run
      const dt = set.step / 365.25;
      while (owed >= dt) { stepAll(); owed -= dt; }
      drawAll();
    }
    requestAnimationFrame(frame);
  }

  showSettings();
  restart();
  while (time < 1.2) stepAll();                          // open with some orbit already drawn
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) setPlaying(false);
  drawAll();
  new ResizeObserver(drawAll).observe($("space"));
  requestAnimationFrame(frame);
}
