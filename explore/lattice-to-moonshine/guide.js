const lessons = [
  [
    "The lattice pendulum",
    "Keep both sticks one unit long. Swing the second stick through 90°. What changes when you cross the middle?",
    "The two diagonals exchange lengths. Their squared lengths always add to 4. The signed disk position remembers the side, while the shape invariant j gives the same value at mirror angles.",
  ],
  [
    "A longer pendulum",
    "Hold the right endpoint on the wall x = ½. Try R = 1.42 and then √2. Where does the square of the endpoint land?",
    "Since τ² = τ − R², the square lands on the same lattice exactly when R² is an integer. Every product then reduces to a + bτ with integer coefficients.",
  ],
  [
    "What breaks in 15?",
    "Compare two rings. Reduce both integer coordinates modulo 2, leaving four possible categories. Can two nonzero categories multiply to zero?",
    "In 15, 2 divides the product without dividing either factor. In 19, each nonzero row permutes the categories. This proves that 2 is prime there. Unique factorization for the whole ring takes a separate argument.",
  ],
  [
    "Companion shapes",
    "Choose a discriminant. How many distinct lattice shapes share that arithmetic? Choose each class to read its coordinates.",
    "Complex multiplication gives a monic integer polynomial with one root j per class. With a single class the polynomial is linear, so j must be an integer. A real j alone does not guarantee that.",
  ],
  [
    "Climb the boundary",
    "Select 19, 43, 67 and 163. Then compare 27 with 31. Does climbing higher guarantee more nines?",
    "Height makes the modular correction small. A class number of one supplies the integer target. Both ingredients matter.",
  ],
  [
    "The twelve nines",
    "Select 163. Reveal 12 places, then one more. Can increasing precision ever turn that 2 into a 9?",
    "The gap is about 7.499 × 10⁻¹³. Subtract that from 1 and the first twelve places become nines. The thirteenth is already fixed.",
  ],
  [
    "Complete the integer",
    "Start with zero corrections. Add them one at a time and see how closely you can reconstruct 744 − j.",
    "At 163, j = −640320³ exactly. Only the truncated reconstruction has a numerical error. The gap between the exponential and the integer is real.",
  ],
  [
    "Where the Monster enters",
    "Choose a layer. The same number appears in the lattice expansion and in a count of dimensions. Why?",
    "The Monster acts on the graded space. Its role here is to explain the coefficients. Complex multiplication explains the exact integer at 163. These are separate features of the same function.",
  ],
];
const key = "universal.moonshine.v1";
let state = {
  step: 0,
  angle: 75,
  r: 1.42,
  ring: 15,
  disc: 15,
  point: 0,
  layer: 1,
};
try {
  const saved = JSON.parse(localStorage.getItem(key));
  if (saved && lessons[saved.step] && values[saved.d]) {
    Object.assign(state, saved);
    d = saved.d;
    el("precision").value = saved.precision;
    el("terms").value = saved.terms;
  }
} catch {}
function persist() {
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        ...state,
        d,
        precision: el("precision").value,
        terms: el("terms").value,
      }),
    );
    el("saved").textContent = "Chapter and settings saved on this device.";
  } catch {
    el("saved").textContent =
      "Storage unavailable. Progress lasts until you close this lab.";
  }
}
const buttons = (name, items) =>
  items
    .map(
      (x) =>
        '<button data-field="' +
        name +
        '" data-value="' +
        x +
        '" aria-pressed="' +
        (name === "r"
          ? { 1.42: 1.42, "√2": 2, 2: 4, "√5": 5 }[x] === state.r
          : state[name] === x - (name === "point" ? 1 : 0)) +
        '"> ' +
        (name === "point" ? "Class " + x : x) +
        "</button>",
    )
    .join("");
const svg = (s) =>
  '<svg viewBox="0 0 340 225" aria-hidden="true">' + s + "</svg>";
const line = (x, y, X, Y, c = "#6ce1ca") =>
  '<path d="M' +
  x +
  " " +
  y +
  " L" +
  X +
  " " +
  Y +
  '" stroke="' +
  c +
  '" stroke-width="2"/>';
const dot = (x, y, c = "#ffc26e", r = 5) =>
  '<circle cx="' + x + '" cy="' + y + '" r="' + r + '" fill="' + c + '"/>';
function motion() {
  const a = (state.angle * Math.PI) / 180,
    x = Math.cos(a),
    y = Math.sin(a),
    w = x / (1 + y);
  el("figure").innerHTML =
    svg(
      '<path d="M40 41.077 A120 120 0 0 1 160 41.077" stroke="#91aecb" fill="none"/>' +
        '<polygon points="100,145 220,145 ' +
        (220 + x * 120) +
        "," +
        (145 - y * 120) +
        " " +
        (100 + x * 120) +
        "," +
        (145 - y * 120) +
        '" fill="#204358" stroke="#77b4b5"/>' +
        line(100, 145, 100 + x * 120, 145 - y * 120) +
        line(100, 145, 220, 145, "#ffc26e") +
        line(100, 145, 220 + x * 120, 145 - y * 120, "#8caed8") +
        line(220, 145, 100 + x * 120, 145 - y * 120, "#cf9ee6") +
        dot(100 + x * 120, 145 - y * 120) +
        line(35, 196, 305, 196) +
        dot(170, 196, "white", 2) +
        dot(170 + (135 * w) / (2 - Math.sqrt(3)), 196),
    ) +
    "<code>θ = " +
    state.angle +
    "°　 w = " +
    w.toFixed(5) +
    "<br>" +
    (2 + 2 * x).toFixed(3) +
    " + " +
    (2 - 2 * x).toFixed(3) +
    " = 4</code>";
  persist();
}
function content() {
  const { step, ring, disc, point, layer } = state;
  if (step === 0)
    return (
      '<div id=figure></div><label>Angle from 60° to 120°<input type=range id=swing min=60 max=120 value="' +
      state.angle +
      '"></label>' +
      buttons("angle", [60, 75, 90, 105, 120]) +
      '<p>The line magnifies the central segment of the Poincaré disk. Its coordinate is w = cos θ / (1 + sin θ). The numbers above are the squared diagonal lengths.</p><details><summary>Can the pendulum measure π?</summary>The two endpoints lie at w = ±(2 − √3). The full swing covers one sixth of the circle. Integrating the angular speed gives π = 12 arctan(2 − √3). Try adding terms below.<label>Terms<input id="piTerms" type="range" min="1" max="12" value="1"></label><code id="piOut">1 term · 3.215390309173</code>Use 12(a − a³/3 + a⁵/5 − …), where a = 2 − √3.</details>'
    );
  if (step === 1) {
    const n = state.r === 1.42 ? 2.0164 : state.r;
    let dots = "";
    for (let i = -5; i <= 1; i++)
      dots +=
        dot(265 + 42 * i, 172, "#8daac8", 3) +
        dot(286 + 42 * i, 172 - 42 * Math.sqrt(n - 0.25), "#8daac8", 3);
    const y = 172 - 42 * Math.sqrt(n - 0.25);
    return (
      "Choose R " +
      buttons("r", ["1.42", "√2", "2", "√5"]) +
      svg(
        dots +
          line(265, 172, 286, y) +
          line(286, y, 286 - 42 * n, y, "#ffc26e") +
          dot(286, y) +
          dot(286 - 42 * n, y, "#ffc26e", 2) +
          '<text x="279" y="' +
          (y - 12) +
          '" fill="white">τ</text><text x="' +
          (275 - 42 * n) +
          '" y="' +
          (y - 12) +
          '" fill="white">τ²</text>' +
          '<text x="12" y="204" fill="#ffc26e">Horizontal shift = ' +
          n +
          "</text>",
      ) +
      (n === 2.0164
        ? "The gold point misses by 0.0164 units. At this scale that is less than a pixel."
        : "Exact hit. The shift is " + n + " lattice steps.") +
      "<p>τ = ½ + i√(R² − ¼). Squaring keeps the imaginary coordinate and subtracts R² from the real one.</p>"
    );
  }
  if (step === 2) {
    const names = ["0", "1", "τ", "1+τ"];
    return (
      "Universe " +
      buttons("ring", [15, 19]) +
      "<p>τ(1−τ) = " +
      (ring + 1) / 4 +
      ". Use τ² = τ − " +
      (ring + 1) / 4 +
      " and discard even multiples.</p><table>" +
      [0, 1, 2, 3]
        .map(
          (i) =>
            "<tr>" +
            [0, 1, 2, 3]
              .map((j) => {
                if (!i || !j)
                  return (
                    "<th>" + (names[i + j] || "×").replace(/^0$/, "×") + "</th>"
                  );
                const v =
                  ((i & j & 1) ^ (i & j & 2 ? ((ring + 1) / 4) % 2 : 0)) +
                  2 * ((i * (j >> 1) + j * (i >> 1) + (i >> 1) * (j >> 1)) % 2);
                return "<td>" + (v ? names[v] : "<strong>0</strong>") + "</td>";
              })
              .join("") +
            "</tr>",
        )
        .join("") +
      "</table><p>" +
      (ring === 15
        ? "4 = 2·2 = τ(1−τ). All four factors are irreducible because no lattice point has squared length 2. The two factorizations differ even allowing signs and reordering."
        : "Follow multiplication by τ along the row. 1 → τ → 1+τ → 1. Each starting category can be recovered.") +
      "</p>"
    );
  }
  if (step === 3) {
    const pairs =
      disc === 15
        ? [
            [1, 1],
            [2, 1],
          ]
        : disc === 23
          ? [
              [1, 1],
              [2, 1],
              [2, -1],
            ]
          : [[1, 1]];
    let dots = "";
    const xy = ([a, b]) => [
      170 + (140 * b) / a,
      217 - (28 * Math.sqrt(disc)) / a,
    ];
    pairs.forEach(
      (pair, i) =>
        (dots += dot(...xy(pair), i === point ? "#ffc26e" : "#76dfcb", 6)),
    );
    const [a, b] = pairs[point];
    return (
      "d " +
      buttons("disc", [15, 19, 23, 163]) +
      svg(
        line(30, 10, 30, 169) +
          line(310, 10, 310, 169) +
          '<path d="M30 168.503 A280 56 0 0 1 310 168.503" stroke="#6ce1ca" fill="none"/>' +
          dots,
      ) +
      "<small>Fundamental domain with compressed height · choose a class below</small><br>" +
      buttons(
        "point",
        pairs.map((_, i) => i + 1),
      ) +
      "<code>τ = (" +
      b +
      " + i√" +
      disc +
      ") / " +
      2 * a +
      "</code><p>" +
      pairs.length +
      " distinct " +
      (pairs.length === 1 ? "shape" : "shapes") +
      ". " +
      {
        15: "Both j values are real and irrational. Their sum is −191025.",
        19: "j = −96³.",
        23: "One real j and a complex conjugate pair.",
        163: "j = −640320³.",
      }[disc] +
      "</p><details><summary>How are they counted?</summary>Enumerate primitive triples A, B, C with B² − 4AC = −d and |B| ≤ A ≤ C. On ties |B| = A or A = C keep B ≤ 0 for this right-wall convention. Each gives τ = (−B + i√d)/(2A). You only need A ≤ √(d/3).</details>"
    );
  }
  if (step === 7) {
    const coeff = ["", "196884", "21493760", "864299970"][layer];
    return (
      "<p>Think of the lattice as a torus by gluing opposite sides of its cell. A theory with Monster symmetry counts states on this torus. Its generating function has to respect changes of torus basis.</p>Layer " +
      buttons("layer", [1, 2, 3]) +
      "<aside>Term in j − 744<code>" +
      coeff +
      " × q^" +
      layer +
      "</code>Dimension of V<sub>" +
      (layer + 1) +
      "</sub><code>" +
      coeff +
      "</code></aside><p>" +
      [
        "",
        "196884 = 1 + 196883. At 163 this layer gives the first correction, 196884/X.",
        "21493760 = 1 + 196883 + 21296876. Its contribution is subtracted in the correction.",
        "The third correction adds 864299970/X³. Each power of 1/X makes the next contribution tiny.",
      ][layer] +
      "</p><details><summary>Why this exact function?</summary>The Monster module’s graded dimension is modular invariant and holomorphic in the upper half-plane. It starts with q⁻¹ and has zero constant term. Subtract j − 744 and the difference has no pole anywhere on the compact modular curve, so it is constant. Its constant term is zero. This fixes every coefficient.</details>"
    );
  }
  return "";
}
el("chapter").innerHTML = lessons
  .map(
    ([title], i) =>
      '<option value="' + i + '">' + (i + 1) + " · " + title + "</option>",
  )
  .join("");
function renderLesson() {
  const i = state.step;
  el("chapter").value = i;
  el("progress").value = i + 1;
  el("heading").textContent = lessons[i][0];
  el("prompt").textContent = lessons[i][1];
  el("takeaway").textContent = lessons[i][2];
  el("lesson").innerHTML = content();
  if (i === 0) {
    motion();
    el("piTerms").oninput = (e) => {
      let sum = 0;
      for (let i = 0; i < +e.target.value; i++)
        sum +=
          (12 * (-1) ** i * (2 - Math.sqrt(3)) ** (2 * i + 1)) / (2 * i + 1);
      el("piOut").textContent = e.target.value + " terms · " + sum.toFixed(12);
    };
    el("swing").oninput = (e) => {
      state.angle = +e.target.value;
      motion();
      document
        .querySelectorAll("[data-field=angle]")
        .forEach((b) =>
          b.setAttribute("aria-pressed", +b.dataset.value === state.angle),
        );
    };
  }
  el("explore").hidden = i < 4 || i > 6;
  el("geometry").hidden = i !== 4;
  el("digits").hidden = i !== 5;
  el("correction").hidden = i !== 6;
  el("back").disabled = i === 0;
  el("forward").textContent = i === 7 ? "Review from start" : "Next →";
  draw();
}
el("lesson").onclick = (e) => {
  const { field, value } = e.target.dataset;
  if (!field) return;
  if (field === "disc") state.point = 0;
  state[field] =
    field === "r"
      ? { 1.42: 1.42, "√2": 2, 2: 4, "√5": 5 }[value]
      : +value - (field === "point" ? 1 : 0);
  renderLesson();
};
function go(i) {
  state.step = i;
  renderLesson();
  window.scrollTo(0, 0);
}
el("back").onclick = () => go(state.step - 1);
el("forward").onclick = () => go((state.step + 1) % 8);
el("chapter").onchange = (e) => go(+e.target.value);
el("reset").onclick = () => {
  state = {
    step: 0,
    angle: 75,
    r: 1.42,
    ring: 15,
    disc: 15,
    point: 0,
    layer: 1,
  };
  d = 163;
  el("precision").value = 18;
  el("terms").value = 1;
  go(0);
};
renderLesson();
