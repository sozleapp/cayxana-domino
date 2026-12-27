// Difficulty check: every pair of levels over seeded deals with seats swapped
// (duel) and team seats rotated (2v2). Usage: node levels.mjs [deals=500]
import { createMatch, apply, view } from "./match.mjs";
import { decide, LEVELS } from "./bots.mjs";

const deals = +process.argv[2] || 500;
const times = Object.fromEntries(LEVELS.map((l) => [l, []]));
let failures = 0;

/** Play one round from a seeded deal. seatLevels[i] is the level at seat i. */
function round(seats, seed, seatLevels) {
  let s = createMatch({ seats, seed, scriptedOpen: false, target: 1e9 });
  while (s.phase === "play") {
    let l = seatLevels[s.turn],
      t = performance.now(),
      a = decide(view(s, s.turn), l, { seed, budget: Infinity });
    times[l].push(performance.now() - t);
    let r = apply(s, a);
    if (!r.ok) {
      failures++;
      throw Error(`illegal ${l} move: ${r.error}`);
    }
    s = r.state;
  }
  return s.result;
}

function compare(seats, a, b) {
  let wins = [0, 0],
    ties = 0,
    margin = 0,
    n = 0;
  for (let d = 0; d < deals; d++)
    for (let swap of [0, 1]) {
      // team/seat 0 plays level x; swapping gives each level each seat
      let [x, y] = swap ? [b, a] : [a, b],
        lv = seats === 2 ? [x, y] : [x, y, x, y],
        r = round(seats, 1000 + d, lv),
        aTeam = swap ? 1 : 0;
      n++;
      if (r.winner < 0) ties++;
      else wins[r.winner === aTeam ? 0 : 1]++;
      margin += r.winner < 0 ? 0 : r.winner === aTeam ? r.points : -r.points;
    }
  return {
    table: seats === 2 ? "duel" : "2v2",
    match: `${a} vs ${b}`,
    rounds: n,
    [`${a} win %`]: +((100 * wins[0]) / n).toFixed(1),
    [`${b} win %`]: +((100 * wins[1]) / n).toFixed(1),
    "tie %": +((100 * ties) / n).toFixed(1),
    [`avg pts for ${a}`]: +(margin / n).toFixed(2),
  };
}

let rows = [];
for (let seats of [2, 4])
  for (let [a, b] of [
    ["medium", "easy"],
    ["hard", "easy"],
    ["hard", "medium"],
  ]) {
    let r = compare(seats, a, b);
    rows.push(r);
    console.log(JSON.stringify(r));
  }
let q = (xs, p) => xs.slice().sort((a, b) => a - b)[Math.floor(p * (xs.length - 1))];
console.log("\nIllegal moves:", failures);
for (let l of LEVELS)
  console.log(
    `${l}: ${times[l].length} decisions, mean ${(times[l].reduce((a, b) => a + b, 0) / times[l].length).toFixed(2)} ms, p95 ${q(times[l], 0.95).toFixed(2)} ms, max ${Math.max(...times[l]).toFixed(1)} ms`,
  );
