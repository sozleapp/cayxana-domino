// Match engine: turns, draws, passes, scoring, round resets and win detection.
// No DOM, Three.js or timers. State is plain JSON. Tiles are stable IDs 0–27
// (the index into `set` from rules.mjs). Shuffles use a seeded generator whose
// position is stored in the state, so a saved action list replays identically.
import { set, deal, shuffle } from "./rules.mjs";

export const DOUBLE_SIX = 27;
export const tile = (id) => set[id];
export const idOf = (t) => set.indexOf(t);
export const pips = (id) => set[id][0] + set[id][1];

function random(s) {
  // mulberry32 with its position kept in s.rand
  return () => {
    s.rand = (s.rand + 0x6d2b79f5) >>> 0;
    let t = s.rand;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const teamOf = (s, seat) => (s.seats === 4 ? seat % 2 : seat);
export const nextSeat = (s, seat) => (seat + 1) % s.seats;
export const ends = (s) => [s.board[0]?.v[0], s.board.at(-1)?.v[1]];

/** Ends (0 = start, 1 = end) where tile id can be placed. */
export function endsFor(s, id) {
  if (!s.board.length) return [1];
  let t = set[id],
    e = ends(s);
  return [0, 1].filter((i) => t.includes(e[i]));
}
export function legal(s, seat = s.turn) {
  let out = [];
  for (let id of s.hands[seat]) for (let end of endsFor(s, id)) out.push({ id, end });
  return out;
}
export const canPlay = (s, seat = s.turn) =>
  s.hands[seat].some((id) => endsFor(s, id).length);

function place(s, id, end) {
  let v = set[id].slice();
  if (s.board.length && v[1 - end] !== ends(s)[end]) v.reverse();
  s.board[end ? "push" : "unshift"]({ id, v });
  return v;
}

function startRound(s) {
  let r = random(s);
  s.board = [];
  s.passes = 0;
  s.phase = "play";
  s.result = null;
  s.missing = Array.from({ length: s.seats }, () => []);
  s.last = { type: "deal", round: s.round };
  if (s.seats === 2) {
    let scripted = s.round === 1 && s.scriptedOpen;
    let [a, b, c] = deal(scripted, r).map((h) => h.map(idOf));
    s.hands = [a, b];
    s.stock = c;
    if (scripted) {
      s.opener = 1;
      s.hands[1].splice(s.hands[1].indexOf(DOUBLE_SIX), 1);
      place(s, DOUBLE_SIX, 1);
      s.last = { type: "open", seat: 1, id: DOUBLE_SIX, end: 1, round: 1 };
      s.turn = 0;
    } else {
      if (s.round === 1 && s.fairOpen) {
        // Online: the highest double leads (else the heaviest tile); any tile may open.
        let best = -1;
        s.hands.forEach((h, seat) =>
          h.forEach((id) => {
            let [a, b] = set[id],
              rank = (a === b ? 100 : 0) + a + b;
            if (rank > best) [best, s.opener] = [rank, seat];
          }),
        );
      }
      s.turn = s.opener;
    }
  } else {
    let d = shuffle(set.map((_, i) => i), r);
    s.hands = [0, 1, 2, 3].map((i) => d.slice(i * 7, i * 7 + 7));
    s.stock = [];
    if (s.round === 1) {
      s.opener = s.hands.findIndex((h) => h.includes(DOUBLE_SIX));
      let h = s.hands[s.opener];
      h.splice(h.indexOf(DOUBLE_SIX), 1);
      place(s, DOUBLE_SIX, 1);
      s.last = { type: "open", seat: s.opener, id: DOUBLE_SIX, end: 1, round: 1 };
      s.turn = nextSeat(s, s.opener);
    } else s.turn = s.opener;
  }
}

/**
 * New match. seats: 2 (draw game) or 4 (partners opposite: seats 0+2 vs 1+3,
 * no stock). The scripted double-six opener is for offline duels; pass
 * scriptedOpen: false, fairOpen: true for online play, where the holder of the
 * highest double leads round one.
 */
export function createMatch({
  seats = 2,
  target = 50,
  seed = (Math.random() * 2 ** 32) >>> 0,
  scriptedOpen = seats === 2,
  fairOpen = false,
} = {}) {
  if (seats !== 2 && seats !== 4) throw Error("seats must be 2 or 4");
  let s = {
    v: 1,
    seats,
    target,
    seed: seed >>> 0,
    rand: seed >>> 0,
    scriptedOpen,
    fairOpen,
    round: 1,
    scores: [0, 0],
    opener: 1,
    rev: 0,
  };
  startRound(s);
  return s;
}

export const teamPips = (s) => {
  let t = [0, 0];
  s.hands.forEach((h, seat) => {
    t[teamOf(s, seat)] += h.reduce((a, id) => a + pips(id), 0);
  });
  return t;
};

function score(s, reason, seat) {
  let p = teamPips(s),
    winner,
    points;
  if (reason === "out") {
    winner = teamOf(s, seat);
    points = p[1 - winner];
  } else {
    winner = p[0] === p[1] ? -1 : p[0] < p[1] ? 0 : 1;
    points = Math.abs(p[0] - p[1]);
  }
  if (winner >= 0) s.scores[winner] += points;
  let done = Math.max(...s.scores) >= s.target;
  s.result = {
    reason,
    seat,
    winner,
    points,
    pips: p,
    left: s.hands.map((h) => h.reduce((a, id) => a + pips(id), 0)),
    match: done ? (s.scores[0] > s.scores[1] ? 0 : 1) : null,
  };
  s.phase = done ? "over" : "scored";
  // The opening seat rotates each round, so nobody leads every time.
  s.opener = nextSeat(s, s.opener);
}

const reject = (s, error) => ({ ok: false, error, state: s });

/**
 * Apply one action and return { ok, state, error }. The input state is never
 * mutated. Actions: {type:"play", seat, id, end} {type:"draw", seat}
 * {type:"pass", seat} {type:"next"}. An optional rev must equal state.rev,
 * which rejects stale and duplicate submissions.
 */
export function apply(state, a) {
  if (!a || typeof a !== "object") return reject(state, "bad action");
  if (a.rev !== undefined && a.rev !== state.rev) return reject(state, "stale");
  let s = structuredClone(state);
  if (a.type === "next") {
    if (s.phase === "play") return reject(state, "round in progress");
    if (s.phase === "over") {
      s.scores = [0, 0];
      s.round = 1;
    } else s.round++;
    startRound(s);
    s.rev++;
    return { ok: true, state: s };
  }
  if (s.phase !== "play") return reject(state, "round over");
  if (a.seat !== s.turn) return reject(state, "out of turn");
  let seat = a.seat,
    hand = s.hands[seat];
  if (a.type === "play") {
    if (!hand.includes(a.id)) return reject(state, "tile not in hand");
    if (!endsFor(s, a.id).includes(a.end)) return reject(state, "illegal end");
    hand.splice(hand.indexOf(a.id), 1);
    let v = place(s, a.id, a.end);
    s.passes = 0;
    s.last = { type: "play", seat, id: a.id, end: a.end, v };
    if (!hand.length) score(s, "out", seat);
    else s.turn = nextSeat(s, seat);
  } else if (a.type === "draw") {
    if (canPlay(s, seat)) return reject(state, "has a playable tile");
    if (!s.stock.length) return reject(state, "stock empty");
    let id = s.stock.pop();
    hand.push(id);
    // Lacked these numbers before drawing; the new tile weakens the inference.
    s.missing[seat] = ends(s).filter((n) => n !== undefined);
    s.last = { type: "draw", seat, id };
  } else if (a.type === "pass") {
    if (canPlay(s, seat)) return reject(state, "has a playable tile");
    if (s.stock.length) return reject(state, "must draw");
    s.passes++;
    s.missing[seat] = [...new Set([...s.missing[seat], ...ends(s)])];
    s.last = { type: "pass", seat };
    if (s.passes === s.seats) score(s, "blocked", seat);
    else s.turn = nextSeat(s, seat);
  } else return reject(state, "unknown action");
  s.rev++;
  return { ok: true, state: s };
}

/** What one seat may know: own hand, public board, counts and pass evidence. */
export function view(s, seat) {
  let last = s.last;
  if (last?.type === "draw" && last.seat !== seat) last = { type: "draw", seat: last.seat };
  return {
    seat,
    seats: s.seats,
    target: s.target,
    round: s.round,
    rev: s.rev,
    phase: s.phase,
    turn: s.turn,
    passes: s.passes,
    scores: s.scores.slice(),
    board: s.board.map((o) => ({ id: o.id, v: o.v.slice() })),
    hand: s.hands[seat].slice(),
    counts: s.hands.map((h) => h.length),
    stock: s.stock.length,
    missing: s.missing.map((m) => m.slice()),
    last,
    result: s.result,
  };
}
