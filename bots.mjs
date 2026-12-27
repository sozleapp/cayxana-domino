// Computer opponents. Every level reads only a seat's view() from match.mjs:
// its own hand, the public board, counts, stock size and pass evidence.
import { set, sum, total, options, play, choose, rng } from "./rules.mjs";

export const LEVELS = ["easy", "medium", "hard"];
export const BOTS = {
  easy: { name: "Rəşad", level: "Asan", style: "Rahat oynayır. Ən ağır daşlarından qurtulur və tez gedir." },
  medium: { name: "Rəşad", level: "Orta", style: "Sakit və diqqətlidir. Seçimlərini açıq saxlayır, sənin keçdiyin rəqəmləri yadda saxlayır." },
  hard: {
    name: "Rəşad",
    level: "Çətin",
    style: "Kəskin oynayır. Masanı oxuyur və gedişdən əvvəl ehtimal olunan cavabları hesablayır.",
  },
};

const team = (v, seat) => (v.seats === 4 ? seat % 2 : seat);
const toBoard = (b) => b.map((o) => ({ t: set[o.id], v: o.v.slice() }));

function moves(hand, board) {
  let out = [];
  for (let t of hand) for (let i of options(t, board)) out.push({ t, i });
  return out;
}
const noMove = (v) => ({ type: v.stock ? "draw" : "pass", seat: v.seat });
const asAction = (v, m) => ({ type: "play", seat: v.seat, id: set.indexOf(m.t), end: m.i });

/** Numbers the opposing seats are known to lack (pass history). */
function opponentMissing(v) {
  let out = new Set();
  for (let s = 0; s < v.seats; s++)
    if (team(v, s) !== team(v, v.seat)) v.missing[s].forEach((n) => out.add(n));
  return out;
}

function easy(v, random) {
  let hand = v.hand.map((id) => set[id]),
    board = toBoard(v.board),
    ms = moves(hand, board);
  if (!ms.length) return noMove(v);
  // Shed high pips, ignore evidence and replies, randomise near-equal moves.
  let best = -Infinity,
    pick;
  for (let m of ms) {
    let s = sum(m.t) + random() * 3;
    if (s > best) [best, pick] = [s, m];
  }
  return asAction(v, pick);
}

function medium(v) {
  let hand = v.hand.map((id) => set[id]),
    m = choose(hand, toBoard(v.board), opponentMissing(v), v.stock);
  return m ? asAction(v, m) : noMove(v);
}

// ---- Hard: determinised Monte Carlo over hidden hands sampled from public info

function sampleWorld(v, random) {
  let seen = new Set([...v.hand, ...v.board.map((o) => o.id)]),
    unseen = set.map((_, i) => i).filter((i) => !seen.has(i));
  for (let i = unseen.length - 1; i; i--) {
    let j = Math.floor(random() * (i + 1));
    [unseen[i], unseen[j]] = [unseen[j], unseen[i]];
  }
  let hands = Array.from({ length: v.seats }, () => []),
    room = v.counts.slice();
  room[v.seat] = 0;
  hands[v.seat] = v.hand.slice();
  let stock = [];
  // Shuffled order makes this uniform; pass evidence steers a tile away from
  // seats known to lack its numbers. Whatever is left over is the stock.
  for (let id of unseen) {
    let t = set[id],
      fits = [];
    for (let s = 0; s < v.seats; s++)
      if (room[s] && !t.some((n) => v.missing[s].includes(n))) fits.push(s);
    if (!fits.length) {
      stock.push(id);
      continue;
    }
    let s = fits[Math.floor(random() * fits.length)];
    hands[s].push(id);
    room[s]--;
  }
  for (let s = 0; s < v.seats; s++)
    while (room[s] > 0 && stock.length) {
      hands[s].push(stock.pop());
      room[s]--;
    }
  return { hands: hands.map((h) => h.map((id) => set[id])), stock: stock.map((id) => set[id]) };
}

/** Play the round out with the medium policy. Returns my team's point margin. */
function rollout(v, world, board, turn, passes) {
  let { hands, stock } = world;
  for (let n = 0; n < 200; n++) {
    let h = hands[turn],
      m = choose(h, board, new Set(), stock.length);
    if (m) {
      play(board, m.t, m.i);
      h.splice(h.indexOf(m.t), 1);
      passes = 0;
      if (!h.length) {
        let pts = [0, 0];
        hands.forEach((x, s) => (pts[team(v, s)] += total(x)));
        let w = team(v, turn);
        return (w === team(v, v.seat) ? 1 : -1) * pts[1 - w];
      }
    } else if (stock.length) {
      h.push(stock.pop());
      continue;
    } else if (++passes === v.seats) {
      let pts = [0, 0];
      hands.forEach((x, s) => (pts[team(v, s)] += total(x)));
      let mine = team(v, v.seat);
      return pts[1 - mine] - pts[mine];
    }
    turn = (turn + 1) % v.seats;
  }
  return 0;
}

function hard(v, random, { samples = 40, budget = 60, now = () => performance.now() } = {}) {
  let hand = v.hand.map((id) => set[id]),
    board = toBoard(v.board),
    ms = moves(hand, board);
  if (!ms.length) return noMove(v);
  let fallback = medium(v);
  if (ms.length === 1) return asAction(v, ms[0]);
  let worlds = [],
    start = now(),
    scores = ms.map(() => 0),
    n = 0;
  for (; n < samples; n++) {
    if (n >= 4 && now() - start > budget) break; // time ran out: use what we have
    let w = sampleWorld(v, random);
    worlds.push(w);
    ms.forEach((m, k) => {
      let b = board.map((o) => ({ t: o.t, v: o.v.slice() })),
        hs = w.hands.map((h) => h.slice());
      hs[v.seat] = hand.filter((t) => t !== m.t);
      play(b, m.t, m.i);
      let value;
      if (!hs[v.seat].length) {
        let pts = [0, 0];
        hs.forEach((x, s) => (pts[team(v, s)] += total(x)));
        value = pts[1 - team(v, v.seat)];
      } else
        value = rollout(v, { hands: hs, stock: w.stock.slice() }, b, (v.seat + 1) % v.seats, 0);
      scores[k] += value;
    });
  }
  if (!n) return fallback;
  let best = 0;
  scores.forEach((s, k) => s > scores[best] && (best = k));
  return asAction(v, ms[best]);
}

/**
 * Choose an action for one seat. `seed` makes the choice repeatable: the same
 * seed and the same visible information give the same decision.
 */
export function decide(v, level = "medium", { seed = 1, ...opts } = {}) {
  let key = seed ^ (v.rev * 2654435761) ^ (v.board.length << 20) ^ (v.seat << 28),
    random = rng(key >>> 0);
  if (level === "easy") return easy(v, random);
  if (level === "hard") return hard(v, random, opts);
  return medium(v);
}
