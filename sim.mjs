import { set, deal, choose, play, options, ends } from "./rules.mjs";
import assert from "node:assert/strict";
let max = 0,
  blocked = 0;
for (let i = 0; i < 3000; i++) {
  let [a, b, d] = deal(i % 2),
    board = [],
    p = 0,
    passes = 0,
    missing = new Set();
  while (a.length && b.length && passes < 2) {
    let h = p ? b : a,
      m = choose(h, board, missing, d.length);
    assert.equal(
      new Set([...a, ...b, ...d, ...board.map((o) => o.t)]).size,
      28,
    );
    if (!m) {
      assert(!h.some((t) => options(t, board).length));
      if (d.length) {
        h.push(d.pop());
        continue;
      }
      passes++;
    } else {
      assert(options(m.t, board).includes(m.i));
      play(board, m.t, m.i);
      h.splice(h.indexOf(m.t), 1);
      passes = 0;
      assert(board.every(({ v }, j) => !j || board[j - 1].v[1] === v[0]));
    }
    p = 1 - p;
  }
  if (passes === 2) blocked++;
  max = Math.max(max, board.length);
}
console.log("3000 rounds, longest", max, "blocked", blocked);
