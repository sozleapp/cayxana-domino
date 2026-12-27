// Top-down 2D table. It reads the same match the 3D scene shows and sends the
// same actions, so a player can switch views mid-match. DOM + SVG: the felt
// and walnut come from the 3D textures, tiles fly in and slam, the board
// shakes, the rack deals and draws with motion. Tap, drag or keyboard.
//
// createFlat(root, api)
//   api.state() → { hand, board, oppCount, stock, turn, myTurn, canPlay,
//                   scores, oppName, openEnds, lastIndex, ev, rev, round }
//   api.ends(tile) → legal ends [0 start, 1 end]
//   api.play(tile, end)  api.draw()  api.art() → {felt, wood} image URLs
// returns { render(), show(on), cancel() }

const PIPS = {
  0: [],
  1: [[0, 0]],
  2: [[-1, 1], [1, -1]],
  3: [[-1, 1], [0, 0], [1, -1]],
  4: [[-1, -1], [-1, 1], [1, -1], [1, 1]],
  5: [[-1, -1], [-1, 1], [0, 0], [1, -1], [1, 1]],
  6: [[-1, -1], [-1, 0], [-1, 1], [1, -1], [1, 0], [1, 1]],
};

// shared SVG paint: ivory body, bevel light, engraved pips, brass stud
const DEFS = `<svg width="0" height="0" style="position:absolute" aria-hidden="true"><defs>
<linearGradient id="f-ivory" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fffaf0"/><stop offset=".55" stop-color="#f7e8c8"/><stop offset="1" stop-color="#e3cfa6"/></linearGradient>
<linearGradient id="f-edge" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".2" stop-color="#fff" stop-opacity="0"/><stop offset=".85" stop-color="#7a5a32" stop-opacity="0"/><stop offset="1" stop-color="#7a5a32" stop-opacity=".45"/></linearGradient>
<radialGradient id="f-pip" cx=".4" cy=".35" r=".7"><stop offset="0" stop-color="#4a4038"/><stop offset=".6" stop-color="#17130e"/><stop offset="1" stop-color="#000"/></radialGradient>
<radialGradient id="f-brass" cx=".35" cy=".3" r=".8"><stop offset="0" stop-color="#fff1bf"/><stop offset=".45" stop-color="#e5ad58"/><stop offset="1" stop-color="#7d5420"/></radialGradient>
<linearGradient id="f-back" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#244444"/><stop offset="1" stop-color="#0f2222"/></linearGradient>
<filter id="f-shadow" x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="3" stdDeviation="2.4" flood-color="#000" flood-opacity=".55"/></filter>
</defs></svg>`;

/** SVG markup for one tile face, a on top and b below, 40 × 80 units. */
export function tileSVG([a, b], cls = "") {
  let half = (n, cy) =>
    PIPS[n]
      .map(([x, y]) => `<circle cx="${20 + x * 10}" cy="${cy + y * 10}" r="4.3"/><circle class="pl" cx="${19.2 + x * 10}" cy="${cy - 1 + y * 10}" r="1.3"/>`)
      .join("");
  return `<g class="tile ${cls}"><rect class="body" x="1" y="1" width="38" height="78" rx="7"/><rect class="bevel" x="1" y="1" width="38" height="78" rx="7"/><line x1="7" y1="40" x2="33" y2="40"/>${half(a, 20)}${half(b, 60)}<circle class="stud" cx="20" cy="40" r="2.6"/></g>`;
}
export const backSVG = () =>
  `<g class="back"><rect x="1" y="1" width="38" height="78" rx="7"/><rect class="trim" x="5" y="5" width="30" height="70" rx="4"/><path class="star" d="M20 28l3.5 8.5 8.5 3.5-8.5 3.5-3.5 8.5-3.5-8.5-8.5-3.5 8.5-3.5z"/></g>`;

/**
 * Snake the chain into rows of `cols` tile widths. Returns per tile
 * {x, y, rot} in tile-width units (a tile is 1 × 2), rot ±90 for tiles lying
 * along a row and 0 for doubles and the turn tiles.
 */
export function chain(board, cols) {
  let out = [],
    x = 0,
    y = 0,
    dir = 1,
    used = 0;
  for (let i = 0; i < board.length; i++) {
    let { v } = board[i],
      dbl = v[0] === v[1],
      w = dbl ? 1 : 2;
    if (used + w > cols && used > 0) {
      // turn: one standing tile at the row end, then come back
      let tx = x - dir * 0.5;
      y += 1.5;
      out.push({ x: tx, y, rot: 0, v });
      y += 1.5;
      x = tx - dir * 0.5;
      dir = -dir;
      used = 1;
      continue;
    }
    out.push({ x: x + (dir * w) / 2, y, rot: dbl ? 0 : dir > 0 ? -90 : 90, v });
    x += dir * w;
    used += w;
  }
  return out;
}

export function createFlat(root, api) {
  root.innerHTML = `${DEFS}
<div class="f-top"><span class="f-opp"><i class="f-dot"></i><b></b><span class="f-think"><i></i><i></i><i></i></span></span><span class="f-backs"></span><span class="f-stock"></span><button class="f-tea" aria-label="Çay iç"><svg viewBox="0 0 24 32"><clipPath id="f-glass"><path d="M5 2h14c-3 9 4 12-1 26H6C1 14 8 11 5 2Z"/></clipPath><rect class="f-tealevel" x="0" y="0" width="24" height="32" clip-path="url(#f-glass)"/><path class="f-teaglass" d="M5 2h14c-3 9 4 12-1 26H6C1 14 8 11 5 2Z"/></svg></button><span class="f-score"></span></div>
<div class="f-frame"><div class="f-board"><svg class="f-svg" role="img" aria-label="Masa"></svg><div class="f-ends"></div></div></div>
<div class="f-actions"></div>
<div class="f-hand" role="group" aria-label="Sənin daşların"></div>`;
  let $ = (s) => root.querySelector(s),
    svg = $(".f-svg"),
    picked = null,
    drag = null,
    on = false,
    seenRev = -1,
    seenRound = -1,
    handSeen = new Set(),
    boardKey = "",
    handKey = "",
    painted = false;

  function paint() {
    // the same felt and walnut as the 3D table
    if (painted) return;
    painted = true;
    let { felt, wood } = api.art();
    // the felt covers the whole screen; the rack sits on a walnut rail
    document.body.style.setProperty("--felt", `url(${felt})`);
    document.body.style.setProperty("--wood", `url(${wood})`);
  }

  function pick(t) {
    if (!api.state()?.myTurn) return;
    let ends = api.ends(t),
      s = api.state();
    if (!ends.length) return;
    // one choice (or both ends show the same number): play at once
    if (ends.length === 1 || s.openEnds[0] === s.openEnds[1]) return api.play(t, ends.at(-1));
    picked = picked === t ? null : t;
    render();
  }

  function render() {
    if (!on) return;
    let s = api.state();
    if (!s) return;
    paint();
    let fresh = s.rev !== seenRev,
      newRound = s.round !== seenRound;
    seenRev = s.rev;
    seenRound = s.round;

    // opponent strip
    let opp = $(".f-opp");
    opp.querySelector("b").textContent = s.oppName;
    opp.classList.toggle("now", s.turn === 1);
    $(".f-backs").innerHTML = Array.from(
      { length: s.oppCount },
      (_, i) => `<svg viewBox="0 0 40 80" style="--i:${i}">${backSVG()}</svg>`,
    ).join("");
    $(".f-backs").setAttribute("aria-label", s.oppCount + " daş");
    $(".f-stock").textContent = s.stock ? "Bazar · " + s.stock : "Bazar boşdur";
    // tea: the glass fills to the current level; tap to sip or refill
    let tea = $(".f-tea"),
      lvl = s.teaLevel ?? 1;
    tea.querySelector(".f-tealevel").setAttribute("y", 4 + 24 * (1 - lvl));
    tea.ariaLabel = lvl <= 0.02 ? "Çay təzələ" : "Çay iç";
    tea.classList.toggle("empty", lvl <= 0.02);
    tea.onclick = () => api.tea();
    $(".f-score").innerHTML = `Sən <b>${s.scores[0]}</b> – <b>${s.scores[1]}</b> ${s.oppName}`;

    // board
    let board = $(".f-board"),
      box = board.getBoundingClientRect(),
      // one fixed tile size for the whole round, proportional to the table
      tw = Math.max(26, Math.min(46, box.width / 13)),
      cols = Math.max(5, Math.floor(box.width / tw) - 2),
      pos = chain(s.board, cols),
      xs = pos.flatMap((p) => [p.x - 1, p.x + 1]),
      ys = pos.flatMap((p) => [p.y - 1, p.y + 1]);
    if (!pos.length) (xs = [-3, 3]), (ys = [-2, 2]);
    let minX = Math.min(...xs) - 0.8,
      maxX = Math.max(...xs) + 0.8,
      minY = Math.min(...ys) - 0.9,
      maxY = Math.max(...ys) + 0.9;
    // a short chain stays at the same tile size instead of filling the table
    let span = Math.max(maxX - minX, ((maxY - minY) * box.width) / Math.max(1, box.height), box.width / tw);
    let cx = (minX + maxX) / 2;
    (minX = cx - span / 2), (maxX = cx + span / 2);
    let vh = (span * box.height) / Math.max(1, box.width),
      cy = (minY + maxY) / 2;
    vh = Math.max(vh, maxY - minY);
    (minY = cy - vh / 2), (maxY = cy + vh / 2);
    let key = s.rev + "|" + s.board.length + "|" + Math.round(box.width) + "x" + Math.round(box.height);
    if (key !== boardKey) {
    boardKey = key;
    svg.setAttribute("viewBox", `${minX * 40} ${minY * 40} ${(maxX - minX) * 40} ${(maxY - minY) * 40}`);
    let ev = s.ev || {},
      landing = fresh && ev.type === "play" ? s.lastIndex : -1,
      from = ev.side === 1 ? -1 : 1; // opponent tiles come from the top
    svg.innerHTML = pos
      .map((p, i) => {
        let anim =
          i === landing
            ? ` class="drop ${from < 0 ? "opp" : "me"}" style="--dy:${(from < 0 ? minY - p.y - 2 : maxY - p.y + 2) * 40}px;--r:${from < 0 ? -24 : 18}deg"`
            : "";
        return `<g transform="translate(${p.x * 40} ${p.y * 40}) rotate(${p.rot})"><g${anim}><g transform="translate(-20 -40)" filter="url(#f-shadow)">${tileSVG(p.v, i === s.lastIndex ? "last" : "")}</g></g></g>${
          i === landing ? `<circle class="dust" cx="${p.x * 40}" cy="${p.y * 40}" r="34"/>` : ""
        }`;
      })
      .join("");
    if (landing >= 0) {
      // the table jumps with the slam: harder when the opponent hits it
      board.classList.remove("shake", "shake-hard");
      void board.offsetWidth;
      board.classList.add(from < 0 ? "shake-hard" : "shake");
    }
    }

    // open ends: labels at the two ends of the chain
    let endsEl = $(".f-ends"),
      legal = picked ? api.ends(picked) : [];
    endsEl.innerHTML = "";
    if (pos.length) {
      let k = Math.min(box.width / ((maxX - minX) * 40), box.height / ((maxY - minY) * 40)),
        ox = (box.width - (maxX - minX) * 40 * k) / 2,
        oy = (box.height - (maxY - minY) * 40 * k) / 2,
        at = (p) => [ox + (p.x - minX) * 40 * k, oy + (p.y - minY) * 40 * k];
      [0, 1].forEach((end) => {
        let p = pos[end ? pos.length - 1 : 0],
          [x, y] = at(p),
          b = document.createElement("button");
        b.className = "f-end" + (legal.includes(end) ? " ok" : "");
        b.textContent = (end ? "Son · " : "Baş · ") + s.openEnds[end];
        b.style.left = x + "px";
        b.style.top = y + (end ? 1 : -1) * Math.max(30, 52 * k) + "px";
        b.disabled = !legal.includes(end);
        b.onclick = () => {
          let t = picked;
          picked = null;
          api.play(t, end);
        };
        endsEl.append(b);
      });
    }

    // actions
    let act = $(".f-actions");
    act.innerHTML = "";
    if (picked && legal.length === 2) {
      for (let end of [0, 1]) {
        let b = document.createElement("button");
        b.className = "gold";
        b.textContent = end ? "Sona qoy · " + s.openEnds[1] : "Başa qoy · " + s.openEnds[0];
        b.onclick = () => {
          let t = picked;
          picked = null;
          api.play(t, end);
        };
        act.append(b);
      }
    } else if (s.myTurn && !s.canPlay) {
      let b = document.createElement("button");
      b.className = "gold pulse";
      b.textContent = s.stock ? "Bazardan götür · " + s.stock : "Növbəni ötür";
      b.onclick = () => api.draw();
      act.append(b);
    }

    // rack: new round deals in, a drawn tile slides in from the stock
    let hand = $(".f-hand"),
      hk = s.hand.map((t) => t.join()).join(" ") + "|" + s.myTurn + "|" + picked;
    if (hk === handKey) return;
    handKey = hk;
    if (newRound) handSeen = new Set();
    hand.innerHTML = "";
    s.hand.forEach((t, i) => {
      let ok = s.myTurn && api.ends(t).length > 0,
        b = document.createElement("button"),
        isNew = !handSeen.has(t);
      b.className =
        "f-tile" +
        (ok ? " ok" : s.myTurn ? " nope" : "") +
        (t === picked ? " picked" : "") +
        (isNew ? (newRound || handSeen.size === 0 ? " dealt" : " drawn") : "");
      b.style.setProperty("--i", i);
      b.disabled = !ok;
      b.setAttribute("aria-label", t[0] + " və " + t[1]);
      b.innerHTML = `<svg viewBox="0 0 40 80">${tileSVG(t)}</svg>`;
      b.onclick = () => {
        if (!drag?.moved) pick(t);
      };
      b.onpointerdown = (e) => {
        if (!ok) return;
        drag = { t, x: e.clientX, y: e.clientY, moved: false };
        b.setPointerCapture(e.pointerId);
      };
      b.onpointermove = (e) => {
        if (drag?.t !== t) return;
        let dx = e.clientX - drag.x,
          dy = e.clientY - drag.y;
        if (!drag.moved && Math.hypot(dx, dy) < 10) return;
        drag.moved = true;
        b.style.transform = `translate(${dx}px, ${dy}px) rotate(${Math.max(-12, Math.min(12, dx / 14))}deg) scale(1.12)`;
        b.classList.add("dragging");
      };
      b.onpointerup = b.onpointercancel = (e) => {
        if (drag?.t !== t) return;
        let d = drag;
        b.style.transform = "";
        b.classList.remove("dragging");
        setTimeout(() => (drag = null));
        if (!d.moved || e.type === "pointercancel") return;
        // dropped on the table: the nearest legal end; back on the rack: cancel
        if (e.clientY > board.getBoundingClientRect().bottom) return;
        let ends = api.ends(t);
        if (ends.length === 1 || s.openEnds[0] === s.openEnds[1]) return api.play(t, ends.at(-1));
        let marks = [...root.querySelectorAll(".f-end")].map((m) => m.getBoundingClientRect()),
          dist = (end) => (marks[end] ? Math.hypot(marks[end].x - e.clientX, marks[end].y - e.clientY) : Infinity);
        api.play(t, dist(0) <= dist(1) ? 0 : 1);
      };
      hand.append(b);
    });
    handSeen = new Set(s.hand);
  }

  return {
    render,
    show(v) {
      on = v;
      root.hidden = !v;
      picked = null;
      drag = null;
      // coming back: no replayed slam or deal
      let st = api.state();
      seenRev = st?.rev ?? -1;
      seenRound = st?.round ?? -1;
      handSeen = new Set(st?.hand ?? []);
      boardKey = handKey = "";
      render();
    },
    cancel() {
      picked = null;
      drag = null;
      render();
    },
  };
}
