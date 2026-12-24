"use strict";
const $ = (id) => document.getElementById(id),
  put = (id, s) => ($(id).textContent = s),
  svg = (id, s) => ($(id).innerHTML = s);
const pi = Math.PI,
  rad = pi / 180,
  M = 2 - Math.sqrt(3),
  mint = "#77e3ca",
  gold = "#ffd294",
  grid = "#395169",
  pink = "#ff929f";
const W = (a) => Math.tan(((90 - a) * rad) / 2),
  A = (w) => 90 - (2 * Math.atan(w)) / rad,
  clip = (v, l, h) => Math.min(h, Math.max(l, v));
const path = (p, col = mint, b = 1) =>
  '<polyline points="' +
  p.join(" ") +
  '" fill="none" stroke="' +
  col +
  '" stroke-width="' +
  b +
  '"/>';
const dot = ([x, y], r = 4, c = gold) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
const label = (x, y, t, anchor = "middle") =>
  '<text x="' +
  x +
  '" y="' +
  y +
  '" text-anchor="' +
  anchor +
  '">' +
  t +
  "</text>";
const points = (n, f) => Array.from({ length: n + 1 }, (_, i) => f(i / n));
const arc = (a) => [
    180 + 300 * Math.cos(a * rad),
    342 - 300 * Math.sin(a * rad),
  ],
  X = (w) => 180 + (w * 150) / M;
let a = 75,
  L = 0.2,
  c = 0,
  focus = 0,
  frame = 0,
  dir = 1,
  last = 0,
  hunting = false;
const line = (w) => [X(w), 194];
function swing() {
  const w = W(a),
    s = +$("step").value,
    x = Math.cos(a * rad),
    y = Math.sin(a * rad);
  $("angle").value = a;
  put("read", a.toFixed(2) + "°　w " + w.toFixed(6));
  let m =
    path(
      points(90, (t) => arc(60 + t * 60)),
      mint,
      2,
    ) + path([line(-M), line(M)], mint, 2);
  let gap =
    label(180, 14, "Equal angles") + label(180, 132, "Positions on the line");
  let disk =
    '<circle cx="170" cy="144" r="118" fill="#0a1828" stroke="#507498"/>';
  const dp = (u, v) => [170 + 118 * u, 144 - 118 * v];
  for (let i = 1; i <= 4; i++)
    disk +=
      '<circle cx="170" cy="144" r="' +
      23.6 * i +
      '" fill="none" stroke="#21344a"/>';
  for (let side of [-1, 1])
    disk += path(
      points(100, (t) => {
        if (t === 1) return dp(0, 1);
        let v = Math.sqrt(0.75) + t / (1 - t),
          D = 0.25 + (1 + v) ** 2;
        return dp(side / D, (v * v - 0.75) / D);
      }),
      mint,
      1.5,
    );
  disk +=
    path([dp(-1, 0), dp(1, 0)], grid) +
    path([dp(-M, 0), dp(M, 0)], mint, 3) +
    label(170, 17, "i∞") +
    label(170, 170, "0");
  const pair = (b) => {
    let u = 180 + (90 - b) * 5;
    return [
      [u, 31],
      [u + (X(W(b)) - u) * ($("magnify").checked ? 10 : 1), 109],
    ];
  };
  for (let b = 60; b <= 120; b += s) {
    let p = arc(b),
      q = line(W(b)),
      r = s < 3 ? 1.6 : 3;
    if ($("links").checked) m += path([p, q], grid);
    m += dot(p, r, mint) + dot(q, r, mint);
    let [u, v] = pair(b);
    gap += path([u, v], grid) + dot(u, r, mint) + dot(v, r, mint);
    disk += dot(dp(W(b), 0), r * 0.7, mint);
  }
  for (let b = 60; b <= 120; b += 15) {
    let [u, v] = arc(b);
    m += label(u, v - 14, b + "°");
  }
  svg(
    "map",
    m +
      path([arc(a), line(w)], gold, 2) +
      dot(arc(a), 6) +
      dot(line(w), 6) +
      label(30, 220, "−0.26795", "start") +
      label(180, 220, "0") +
      label(330, 220, "+0.26795", "end"),
  );
  svg("disk", disk + dot(dp(w, 0), 5));
  svg(
    "gaps",
    gap +
      path(pair(a), gold, 2) +
      pair(a)
        .map((p) => dot(p))
        .join(""),
  );
  put(
    "ratio",
    "The outermost gap is " +
      (((M - W(60 + s)) / W(90 - s) - 1) * 100).toFixed(3) +
      "% wider than the central gap.",
  );
  const pt = (i, j) => [145 + 52 * (i + j * x), 164 - 52 * j * y];
  let l = "";
  for (let i = -6; i <= 6; i++)
    for (let j = -4; j <= 4; j++) {
      const [u, v] = pt(i, j);
      if (u > 5 && u < 335 && v > 5 && v < 275)
        l += dot([u, v], 2.7, "#809fbc");
    }
  const O = pt(0, 0),
    B = pt(1, 0),
    C = pt(0, 1),
    D = pt(1, 1);
  svg(
    "lattice",
    l +
      path([B, D, C], grid, 2) +
      path([O, D], "#96a7db") +
      path([C, B], "#de96de") +
      path([O, B], gold, 3) +
      path([O, C], mint, 3) +
      dot(B) +
      dot(C, 4, mint) +
      label(C[0], C[1] - 10, "τ") +
      label(206, 157, "1"),
  );
  put(
    "shape",
    Math.abs(a - 90) < 0.0001
      ? "Square lattice"
      : Math.abs(a - 90) > 29.9999
        ? "Triangular lattice"
        : "Rhombic lattice",
  );
  put("tau", "τ = " + x.toFixed(4) + " + " + y.toFixed(4) + "i");
  put("area", "Area " + y.toFixed(5) + "　·　Dot product " + x.toFixed(5));
  put(
    "diags",
    (2 + 2 * x).toFixed(4) + " + " + (2 - 2 * x).toFixed(4) + " = 4",
  );
  const V = (b) => [30 + 5 * (b - 60), 94 - 2000 * W(b) ** 2];
  svg(
    "speed",
    path(
      [
        [30, 94],
        [330, 94],
      ],
      grid,
    ) +
      path(
        points(120, (t) => V(60 + t * 60)),
        mint,
        2,
      ) +
      dot(V(a), 5) +
      label(30, 118, "60°") +
      label(180, 118, "90°") +
      label(330, 118, "120°"),
  );
  put("rate", "dw/dθ = −(1 + w²)/2 = −" + ((1 + w * w) / 2).toFixed(6));
}
const limit = () => M - L / 2,
  arg = (t) => L / (1 + t * t - (L * L) / 4),
  exact = (t) => 16 * Math.atan(arg(t));
function series(t) {
  let x = arg(t),
    sum = 0;
  for (let i = +$("terms").value - 1; i >= 0; i--)
    sum = 1 / (2 * i + 1) - x * x * sum;
  return 16 * x * sum;
}
const estimate = (t) => ($("series").checked ? series(t) : exact(t)),
  error = (t) => estimate(t) - pi;
function solutions() {
  let l = 0,
    r = limit();
  if (Math.abs(error(0)) < 1e-14) return [0];
  if (error(0) < 0 || error(r) > 1e-14) return [];
  for (let i = 0; i < 55; i++) {
    let m = (l + r) / 2;
    if (error(m) > 0) l = m;
    else r = m;
  }
  return [-r, r];
}
let bounds = {};
function graph(id) {
  const big = id === "plot",
    span = limit() / (big ? 1 : +$("factor").value),
    mid = big ? 0 : focus;
  const lo = Math.max(-limit(), mid - span),
    hi = Math.min(limit(), mid + span);
  bounds[id] = [lo, hi];
  const xx = (t) => 30 + (300 * (t - lo)) / (hi - lo),
    base = big ? 145 : 86;
  const pts = points(240, (t) => lo + t * (hi - lo));
  const scale = Math.max(1e-15, ...pts.map((t) => Math.abs(error(t))));
  const at = (t) => [xx(t), base - (51 * error(t)) / scale];
  let g =
    path(
      [
        [30, base],
        [330, base],
      ],
      "#9fb6d1",
    ) +
    label(15, base + 4, "0") +
    label(30, base - 59, "± " + scale.toExponential(2), "start");
  if (big) {
    g +=
      path(
        [
          [30, 29],
          [330, 29],
        ],
        mint,
        2,
      ) +
      path(
        [
          [X(c - L / 2), 29],
          [X(c + L / 2), 29],
        ],
        gold,
        6,
      ) +
      dot([X(c), 29], 4, "#fff") +
      label(180, 15, "Measured window");
  }
  for (let i = 1; i < pts.length; i++)
    g += path(
      [at(pts[i - 1]), at(pts[i])],
      error(pts[i]) >= 0 ? mint : pink,
      2,
    );
  for (let t of solutions())
    if (t >= lo && t <= hi) g += dot([xx(t), base], 4, "white");
  if (c >= lo && c <= hi)
    g +=
      path(
        [
          [xx(c), base - 52],
          [xx(c), base + 52],
        ],
        gold,
      ) + dot(at(c), 5);
  else g += label(330, base - 59, "Center outside view", "end");
  svg(
    id,
    g +
      label(30, base + 75, lo.toFixed(big ? 4 : 9), "start") +
      label(330, base + 75, hi.toFixed(big ? 4 : 9), "end"),
  );
}
function hunt() {
  c = clip(c, -limit(), limit());
  $("center").value = c / limit();
  $("width").value = L;
  put("cVal", c.toFixed(12));
  put("lVal", L.toFixed(10));
  put("count", $("terms").value);
  put("locationText", ((exact(c) * 180) / pi / 8).toFixed(8) + "° captured");
  put("estimate", "P　 " + estimate(c).toFixed(15));
  put("error", "P − π = " + error(c).toExponential(6));
  put(
    "compare",
    "Geometry " +
      exact(c).toFixed(15) +
      " · Series " +
      series(c).toFixed(15) +
      " · Difference " +
      Math.abs(series(c) - exact(c)).toExponential(4),
  );
  graph("plot");
  graph("zoom");
}
function update() {
  stop();
  let r = solutions();
  focus = r.at(-1) || 0;
  $("roots").replaceChildren();
  for (let t of r) {
    let b = document.createElement("button");
    b.textContent = "c = " + t.toFixed(8);
    b.onclick = () => {
      stop();
      focus = c = t;
      hunt();
    };
    $("roots").append(b);
  }
  put(
    "status",
    r.length === 2
      ? "Two crossings. Select one to inspect it."
      : r.length
        ? "One tangency at the middle."
        : error(0) < 0
          ? "Below π throughout. Widen the window."
          : "Above π throughout. Narrow the window.",
  );
  hunt();
}
function stop() {
  cancelAnimationFrame(frame);
  frame = 0;
  put("scan", "▶ Scan");
  put("play", "▶ Play");
}
function tick(time) {
  let dt = Math.min(0.05, (time - last) / 1000);
  last = time;
  if (hunting) {
    c = clip(c + (dir * dt * limit()) / 4, -limit(), limit());
    if (Math.abs(c) >= limit()) dir = -Math.sign(c);
    hunt();
  } else {
    a = clip(
      $("mode").selectedIndex
        ? A(W(a) - (dir * dt * M) / 4)
        : a + dir * dt * 7.5,
      60,
      120,
    );
    if (a >= 120 - 1e-9) dir = -1;
    if (a <= 60 + 1e-9) dir = 1;
    swing();
  }
  frame = requestAnimationFrame(tick);
}
function play() {
  if (frame) return stop();
  $("snap").checked = false;
  put(hunting ? "scan" : "play", "Ⅱ Pause");
  last = performance.now();
  frame = requestAnimationFrame(tick);
}
function tab(h) {
  stop();
  hunting = h;
  $("swing").hidden = h;
  $("hunt").hidden = !h;
  $("motion").setAttribute("aria-pressed", !h);
  $("search").setAttribute("aria-pressed", h);
  if (h) update();
  else swing();
  scrollTo(0, 0);
}
$("play").onclick = $("scan").onclick = play;
$("motion").onclick = () => tab(false);
$("continue").onclick = $("search").onclick = () => tab(true);
function move(v) {
  stop();
  let s = +$("step").value;
  a = clip($("snap").checked ? 60 + s * Math.round((v - 60) / s) : v, 60, 120);
  swing();
}
for (let t of [60, 75, 90, 105, 120]) {
  let b = document.createElement("button");
  b.textContent = t + "°";
  b.onclick = () => {
    $("snap").checked = false;
    move(t);
  };
  $("presets").append(b);
}
$("angle").oninput = (e) => move(+e.target.value);
$("snap").onchange = $("step").onchange = () => move(a);
$("links").onchange = $("magnify").onchange = swing;
$("width").oninput = (e) => {
  L = +e.target.value;
  update();
};
$("center").oninput = (e) => {
  stop();
  c = +e.target.value * limit();
  hunt();
};
$("series").onchange = update;
$("terms").oninput = update;
$("factor").onchange = hunt;
function preset(v) {
  L = v;
  c = 0;
  update();
}
$("narrow").onclick = () => preset(0.193);
$("two").onclick = () => preset(0.2);
$("touch").onclick = () => {
  let l = 0.19,
    h = 0.21;
  for (let i = 0; i < 53; i++) {
    L = (l + h) / 2;
    if (error(0) > 0) h = L;
    else l = L;
  }
  preset(L);
};
$("construct").onclick = () => {
  let u = Math.sqrt(2 + Math.sqrt(2 + Math.sqrt(2)));
  $("series").checked = true;
  preset(2 * Math.sqrt((2 - u) / (2 + u)));
};
for (let id of ["minus", "plus"])
  $(id).onclick = () => {
    stop();
    let [l, h] = bounds.zoom;
    c =
      clip(c >= l && c <= h ? c : focus, l, h) +
      ((id === "plus" ? 1 : -1) * (h - l)) / 30;
    hunt();
  };
for (let id of ["map", "disk", "plot", "zoom"]) {
  const el = $(id);
  let upper = false;
  function drag(e, start) {
    let p = new DOMPoint(e.clientX, e.clientY).matrixTransform(
      el.getScreenCTM().inverse(),
    );
    if (start) upper = p.y < (id === "plot" ? 60 : 120);
    if (id === "map")
      return move(
        upper
          ? Math.atan2(342 - p.y, p.x - 180) / rad
          : A(((p.x - 180) * M) / 150),
      );
    if (id === "disk") return move(A((p.x - 170) / 118));
    stop();
    let [lo, hi] = bounds[id];
    c =
      id === "plot" && upper
        ? ((p.x - 180) * M) / 150
        : lo + (hi - lo) * clip((p.x - 30) / 300, 0, 1);
    hunt();
  }
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId);
    drag(e, true);
  };
  el.onpointermove = (e) => {
    if (el.hasPointerCapture(e.pointerId)) drag(e, false);
  };
}
swing();
