import test from "node:test";
import assert from "node:assert/strict";
import { set } from "./rules.mjs";
import {
  createMatch,
  apply,
  legal,
  endsFor,
  view,
  idOf,
  teamPips,
  DOUBLE_SIX,
} from "./match.mjs";
import { decide } from "./bots.mjs";

const id = (a, b) => idOf(set.find((t) => t[0] === Math.min(a, b) && t[1] === Math.max(a, b)));
const ok = (s, a) => {
  let r = apply(s, a);
  assert.ok(r.ok, r.error);
  return r.state;
};
const no = (s, a, why) => {
  let r = apply(s, a);
  assert.equal(r.ok, false);
  if (why) assert.equal(r.error, why);
  assert.equal(r.state, s);
};
/** Hand-built duel state for edge cases. */
function duel({ hands, stock = [], board = [], turn = 0, scores = [0, 0], target = 50 }) {
  let s = createMatch({ seed: 1, target });
  return Object.assign(s, {
    hands,
    stock,
    board: board.map(([a, b]) => ({ id: id(a, b), v: [a, b] })),
    turn,
    scores,
    passes: 0,
    missing: [[], []],
  });
}
const allTiles = (s) => [...s.hands.flat(), ...s.stock, ...s.board.map((o) => o.id)];

test("stable ids cover the double-six set", () => {
  assert.equal(set.length, 28);
  assert.deepEqual(set[DOUBLE_SIX], [6, 6]);
  assert.equal(idOf(set[13]), 13);
});

test("offline duel opens with Rəşad's double six and a legal reply", () => {
  for (let seed = 1; seed < 200; seed++) {
    let s = createMatch({ seed });
    assert.deepEqual(s.board, [{ id: DOUBLE_SIX, v: [6, 6] }]);
    assert.equal(s.turn, 0);
    assert.equal(s.hands[0].length, 7);
    assert.equal(s.hands[1].length, 6);
    assert.equal(s.stock.length, 14);
    assert.ok(legal(s, 0).length, "player has a 6");
    assert.equal(new Set(allTiles(s)).size, 28);
  }
});

test("fair online duel deals 7/7/14 with no scripted opener", () => {
  let s = createMatch({ seed: 9, scriptedOpen: false });
  assert.equal(s.board.length, 0);
  assert.deepEqual(s.hands.map((h) => h.length), [7, 7]);
  assert.equal(s.turn, 1);
});

test("online opening: holder of the highest double leads with any tile", () => {
  for (let seed = 1; seed < 300; seed++) {
    let s = createMatch({ seed, scriptedOpen: false, fairOpen: true }),
      rank = (h) => Math.max(...h.map((id) => (set[id][0] === set[id][1] ? 100 : 0) + set[id][0] + set[id][1]));
    assert.equal(s.board.length, 0);
    assert.equal(s.turn, rank(s.hands[0]) > rank(s.hands[1]) ? 0 : 1);
    assert.equal(legal(s).length, 7);
  }
});

test("valid and invalid ends", () => {
  let s = duel({ hands: [[id(6, 2), id(1, 1)], [id(0, 0)]], board: [[3, 6]] });
  assert.deepEqual(endsFor(s, id(6, 2)), [1]);
  no(s, { type: "play", seat: 0, id: id(6, 2), end: 0 }, "illegal end");
  no(s, { type: "play", seat: 0, id: id(1, 1), end: 1 }, "illegal end");
  no(s, { type: "play", seat: 0, id: id(0, 0), end: 1 }, "tile not in hand");
  no(s, { type: "play", seat: 1, id: id(0, 0), end: 1 }, "out of turn");
  let t = ok(s, { type: "play", seat: 0, id: id(6, 2), end: 1 });
  assert.deepEqual(t.board.map((o) => o.v), [[3, 6], [6, 2]]);
  assert.equal(t.turn, 1);
  let u = duel({ hands: [[id(3, 4), id(1, 1)], [id(0, 0)]], board: [[3, 6]] });
  u = ok(u, { type: "play", seat: 0, id: id(3, 4), end: 0 });
  assert.deepEqual(u.board[0].v, [4, 3], "flipped to match the start");
});

test("cannot draw or pass while holding a playable tile", () => {
  let s = duel({ hands: [[id(6, 2)], [id(0, 0)]], board: [[3, 6]], stock: [id(1, 2)] });
  no(s, { type: "draw", seat: 0 }, "has a playable tile");
  no(s, { type: "pass", seat: 0 }, "has a playable tile");
});

test("draw keeps the turn, records the miss, and pass needs an empty stock", () => {
  let s = duel({ hands: [[id(1, 1)], [id(0, 0)]], board: [[3, 6]], stock: [id(1, 2), id(6, 5)] });
  no(s, { type: "pass", seat: 0 }, "must draw");
  s = ok(s, { type: "draw", seat: 0 });
  assert.equal(s.turn, 0);
  assert.deepEqual(s.hands[0], [id(1, 1), id(6, 5)]);
  assert.deepEqual(s.missing[0], [3, 6]);
  assert.equal(view(s, 1).last.id, undefined, "drawn tile hidden from opponent");
  assert.equal(view(s, 0).last.id, id(6, 5));
  s = ok(s, { type: "play", seat: 0, id: id(6, 5), end: 1 });
  assert.equal(s.turn, 1);
});

test("empty stock: draw rejected, consecutive passes block the round", () => {
  let s = duel({ hands: [[id(1, 1)], [id(2, 2)]], board: [[3, 6]] });
  no(s, { type: "draw", seat: 0 }, "stock empty");
  s = ok(s, { type: "pass", seat: 0 });
  assert.equal(s.passes, 1);
  assert.equal(s.phase, "play");
  s = ok(s, { type: "pass", seat: 1 });
  assert.equal(s.phase, "scored");
  assert.equal(s.result.reason, "blocked");
  assert.equal(s.result.winner, 0);
  assert.equal(s.result.points, 2);
  assert.deepEqual(s.scores, [2, 0]);
  assert.equal(s.opener, 0, "opening seat alternates (was 1)");
});

test("the opening seat alternates every round, whoever wins", () => {
  let s = createMatch({ seed: 21, scriptedOpen: false, fairOpen: true }),
    openers = [s.turn];
  for (let r = 0; r < 6; r++) {
    // seat 1 wins every round by force: empty its hand
    s.hands[1] = [s.hands[1][0]];
    s.board = [];
    s.turn = 1;
    s = ok(s, { type: "play", seat: 1, id: s.hands[1][0], end: 1 });
    assert.equal(s.result.winner, 1);
    if (s.phase === "over") break;
    s = ok(s, { type: "next" });
    openers.push(s.turn);
  }
  for (let i = 1; i < openers.length; i++) assert.notEqual(openers[i], openers[i - 1]);
});

test("a play resets the pass streak", () => {
  let s = duel({ hands: [[id(1, 1)], [id(6, 2), id(5, 5)]], board: [[3, 6]] });
  s = ok(s, { type: "pass", seat: 0 });
  s = ok(s, { type: "play", seat: 1, id: id(6, 2), end: 1 });
  assert.equal(s.passes, 0);
});

test("tied blocked round scores zero and the opener alternates", () => {
  let s = duel({ hands: [[id(1, 2)], [id(0, 3)]], board: [[5, 6]] });
  s = ok(s, { type: "pass", seat: 0 });
  s = ok(s, { type: "pass", seat: 1 });
  assert.equal(s.result.winner, -1);
  assert.equal(s.result.points, 0);
  assert.deepEqual(s.scores, [0, 0]);
  assert.equal(s.opener, 0);
  s = ok(s, { type: "next" });
  assert.equal(s.round, 2);
  assert.equal(s.turn, 0);
  assert.equal(s.board.length, 0);
  assert.equal(new Set(allTiles(s)).size, 28);
});

test("going out scores the opponent's pips and 50 ends the match", () => {
  let s = duel({ hands: [[id(6, 2)], [id(6, 6), id(5, 4)]], board: [[3, 6]], scores: [30, 48] });
  s = ok(s, { type: "play", seat: 0, id: id(6, 2), end: 1 });
  assert.equal(s.result.reason, "out");
  assert.equal(s.result.points, 21);
  assert.deepEqual(s.scores, [51, 48]);
  assert.equal(s.phase, "over");
  assert.equal(s.result.match, 0);
  no(s, { type: "play", seat: 1, id: id(5, 4), end: 1 }, "round over");
  s = ok(s, { type: "next" });
  assert.deepEqual(s.scores, [0, 0]);
  assert.equal(s.round, 1);
  assert.deepEqual(s.board.map((o) => o.id), [DOUBLE_SIX], "rematch reopens with double six");
});

test("49 points does not finish the match", () => {
  let s = duel({ hands: [[id(6, 2)], [id(0, 1)]], board: [[3, 6]], scores: [48, 0] });
  s = ok(s, { type: "play", seat: 0, id: id(6, 2), end: 1 });
  assert.equal(s.scores[0], 49);
  assert.equal(s.phase, "scored");
});

test("stale and duplicate actions are rejected by revision", () => {
  let s = createMatch({ seed: 5 }),
    a = { ...legal(s, 0)[0], type: "play", seat: 0, rev: s.rev },
    t = ok(s, a);
  no(t, a, "stale");
  no(s, { type: "next" }, "round in progress");
  no(s, null, "bad action");
  no(s, { type: "fly", seat: 0 }, "unknown action");
});

/** Play a whole match with bots, recording every accepted action. */
function playMatch(opts, levels, seed = 7) {
  let s = createMatch(opts),
    log = [],
    rounds = 0;
  while (true) {
    if (s.phase !== "play") {
      rounds++;
      if (s.phase === "over") break;
      log.push({ type: "next" });
      s = ok(s, { type: "next" });
      continue;
    }
    let a = decide(view(s, s.turn), levels[s.turn], { seed, samples: 6 });
    log.push(a);
    s = ok(s, a);
    assert.equal(new Set(allTiles(s)).size, 28);
    assert.ok(s.board.every(({ v }, j) => !j || s.board[j - 1].v[1] === v[0]));
  }
  return { s, log, rounds };
}

test("a saved sequence replays identically after JSON serialization", () => {
  for (let seats of [2, 4]) {
    let opts = { seats, seed: 424242 },
      { s, log, rounds } = playMatch(opts, ["medium", "easy", "medium", "easy"]);
    assert.ok(rounds > 1);
    let saved = JSON.parse(JSON.stringify({ opts, log })),
      r = createMatch(saved.opts);
    for (let a of saved.log) r = ok(r, a);
    assert.equal(JSON.stringify(r), JSON.stringify(s));
    // and a state round-trips mid-game
    let mid = createMatch(opts);
    for (let a of log.slice(0, 9)) mid = ok(JSON.parse(JSON.stringify(mid)), a);
    let rest = mid;
    for (let a of log.slice(9)) rest = ok(rest, a);
    assert.equal(JSON.stringify(rest), JSON.stringify(s));
  }
});

// ---- Four seats, partners opposite (0+2 vs 1+3)

function four({ hands, board = [], turn = 0, scores = [0, 0] }) {
  let s = createMatch({ seats: 4, seed: 1 });
  return Object.assign(s, {
    hands,
    stock: [],
    board: board.map(([a, b]) => ({ id: id(a, b), v: [a, b] })),
    turn,
    scores,
    passes: 0,
    missing: [[], [], [], []],
  });
}

test("four seats: 7 each, no stock, double-six holder opens, clockwise turns", () => {
  for (let seed = 1; seed < 100; seed++) {
    let s = createMatch({ seats: 4, seed });
    assert.equal(s.stock.length, 0);
    assert.equal(new Set(allTiles(s)).size, 28);
    assert.equal(s.hands[s.opener].length, 6);
    assert.equal(s.turn, (s.opener + 1) % 4);
    let t = ok(s, legal(s).length ? { type: "play", seat: s.turn, ...legal(s)[0] } : { type: "pass", seat: s.turn });
    assert.equal(t.turn, (s.turn + 1) % 4);
  }
});

test("four seats: Draw is never legal and a pass is only allowed when blocked", () => {
  let s = four({ hands: [[id(1, 1)], [id(6, 2)], [id(0, 0)], [id(2, 2)]], board: [[3, 6]] });
  no(s, { type: "draw", seat: 0 }, "stock empty");
  s = ok(s, { type: "pass", seat: 0 });
  no(s, { type: "pass", seat: 1 }, "has a playable tile");
});

test("four seats: a teammate going out scores the other team's pips", () => {
  let s = four({
    hands: [[id(1, 1)], [id(5, 5)], [id(6, 2)], [id(4, 4), id(0, 1)]],
    board: [[3, 6]],
    turn: 2,
  });
  s = ok(s, { type: "play", seat: 2, id: id(6, 2), end: 1 });
  assert.equal(s.result.winner, 0);
  assert.equal(s.result.points, 10 + 9, "seats 1 and 3, not partner's 2 pips");
  assert.deepEqual(s.scores, [19, 0]);
});

test("four seats: four passes compare team totals; equal totals score zero", () => {
  let s = four({ hands: [[id(1, 1)], [id(2, 2)], [id(0, 1)], [id(0, 0)]], board: [[5, 6]] });
  for (let i = 0; i < 3; i++) {
    s = ok(s, { type: "pass", seat: i });
    assert.equal(s.phase, "play");
  }
  s = ok(s, { type: "pass", seat: 3 });
  assert.equal(s.result.reason, "blocked");
  assert.deepEqual(teamPips(s), [3, 4]);
  assert.equal(s.result.winner, 0);
  assert.equal(s.result.points, 1);
  let e = four({ hands: [[id(1, 1)], [id(0, 2)], [id(0, 1)], [id(0, 1)]], board: [[5, 6]] });
  for (let i = 0; i < 4; i++) e = ok(e, { type: "pass", seat: i });
  assert.equal(e.result.winner, -1);
  assert.deepEqual(e.scores, [0, 0]);
});

test("four seats: threshold, rotating opener and rematch", () => {
  let s = four({
    hands: [[id(6, 2)], [id(5, 5)], [id(1, 1)], [id(4, 4)]],
    board: [[3, 6]],
    scores: [40, 10],
  });
  s.opener = 1;
  s = ok(s, { type: "play", seat: 0, id: id(6, 2), end: 1 });
  assert.deepEqual(s.scores, [58, 10]);
  assert.equal(s.phase, "over");
  assert.equal(s.result.match, 0);
  s = ok(s, { type: "next" });
  assert.deepEqual(s.scores, [0, 0]);
  assert.equal(s.board.length, 1, "rematch reopens with double six");
  let r = four({ hands: [[id(1, 1)], [id(2, 2)], [id(0, 1)], [id(0, 0)]], board: [[5, 6]] });
  r.opener = 3;
  for (let i = 0; i < 4; i++) r = ok(r, { type: "pass", seat: i });
  r = ok(r, { type: "next" });
  assert.equal(r.round, 2);
  assert.equal(r.turn, 0, "opening seat rotates 3 -> 0");
  assert.equal(r.board.length, 0, "later rounds open freely");
  assert.equal(new Set(allTiles(r)).size, 28);
});

test("views never leak another seat's tiles, even to a partner", () => {
  let s = createMatch({ seats: 4, seed: 11 });
  for (let seat = 0; seat < 4; seat++) {
    let v = JSON.stringify(view(s, seat)),
      mine = view(s, seat);
    assert.deepEqual(mine.hand, s.hands[seat]);
    assert.ok(!("hands" in mine) && !("stock" in mine && Array.isArray(mine.stock)));
    assert.ok(!v.includes('"rand"'));
  }
});

test("bots: changing only hidden hands never changes the decision", () => {
  let checked = 0;
  for (let seed = 1; seed <= 60; seed++)
    for (let seats of [2, 4]) {
      let s = createMatch({ seats, seed, scriptedOpen: false });
      // advance a few plies so there is board and pass evidence
      for (let k = 0; k < (seed % 7) + 2 && s.phase === "play"; k++)
        s = ok(s, decide(view(s, s.turn), "medium"));
      if (s.phase !== "play") continue;
      let me = s.turn,
        hidden = [...s.hands.flatMap((h, i) => (i === me ? [] : h)), ...s.stock];
      // reshuffle the hidden tiles, keeping every count the same
      let alt = structuredClone(s),
        pool = hidden.slice().reverse();
      alt.hands = s.hands.map((h, i) => (i === me ? h.slice() : pool.splice(0, h.length)));
      alt.stock = pool;
      assert.notDeepEqual(alt.hands, s.hands);
      assert.deepEqual(view(alt, me), view(s, me));
      for (let l of ["easy", "medium", "hard"]) {
        let opts = { seed: 99, budget: Infinity, samples: 12 };
        assert.deepEqual(decide(view(alt, me), l, opts), decide(view(s, me), l, opts), l);
      }
      checked++;
    }
  assert.ok(checked > 80);
});

test("bots never draw or pass while a play exists, and never play illegally", () => {
  for (let seed = 1; seed <= 40; seed++)
    for (let l of ["easy", "medium", "hard"]) {
      let s = createMatch({ seed, scriptedOpen: seed % 2 === 0 });
      while (s.phase === "play") {
        let a = decide(view(s, s.turn), l, { seed, samples: 6 });
        if (legal(s).length) assert.equal(a.type, "play");
        s = ok(s, a);
      }
    }
});

test("client scene: placeholders track views without rebuilds or leaks", async () => {
  let { reconcile } = await import("./table.mjs"),
    swaps = 0;
  for (let seed = 1; seed <= 150; seed++) {
    let s = createMatch({ seed, scriptedOpen: seed % 2 === 0, fairOpen: true }),
      scene = [null, null];
    while (true) {
      for (let seat of [0, 1]) {
        let v = view(s, seat),
          fresh = !scene[seat] || ["deal", "open"].includes(v.last.type),
          r = reconcile(fresh ? null : scene[seat], v);
        assert.ok(!r.rebuilt, "incremental update needed a rebuild");
        assert.deepEqual(r.mine, s.hands[seat]);
        assert.equal(r.theirs.length, s.hands[1 - seat].length);
        assert.equal(r.stock.length, s.stock.length);
        assert.equal(new Set([...r.mine, ...r.theirs, ...r.stock, ...s.board.map((o) => o.id)]).size, 28);
        if (v.last.type === "play" && v.last.seat !== seat) assert.ok(!r.theirs.includes(v.last.id));
        swaps += r.swaps.length;
        scene[seat] = r;
      }
      if (s.phase === "over") break;
      s = ok(s, s.phase === "play" ? decide(view(s, s.turn), "easy", { seed }) : { type: "next" });
    }
  }
  assert.ok(swaps > 100, "revealed tiles traded places with placeholders");
});
