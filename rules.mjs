export const set = Array.from({ length: 7 }, (_, a) =>
  Array.from({ length: 7 - a }, (_, i) => [a, a + i]),
).flat();
export const sum = (t) => t[0] + t[1],
  total = (h) => h.reduce((s, t) => s + sum(t), 0);
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export function shuffle(d, random = Math.random) {
  for (let i = d.length - 1; i; i--) {
    let j = Math.floor(random() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}
export function deal(first, random = Math.random) {
  let d = shuffle(set.slice(), random);
  if (first) {
    let j = d.indexOf(set[27]);
    [d[j], d[7]] = [d[7], d[j]];
    if (!d.slice(0, 7).some((t) => t.includes(6))) return deal(true, random);
  }
  return [d.splice(0, 7), d.splice(0, 7), d];
}
export const ends = (b) => [b[0]?.v[0], b.at(-1)?.v[1]];
export function options(t, b) {
  if (!b.length) return [1];
  let [l, r] = ends(b);
  return [0, 1].filter((i) => t.includes(i ? r : l));
}
export function play(b, t, i) {
  let v = t.slice();
  if (b.length && v[1 - i] !== ends(b)[i]) v.reverse();
  b[i ? "push" : "unshift"]({ t, v });
}
export function choose(hand, board, missing, stock) {
  let unseen = set.filter(
    (t) => !hand.includes(t) && !board.some((o) => o.t === t),
  );
  let best = -Infinity,
    move;
  for (let t of hand)
    for (let i of options(t, board)) {
      let rest = hand.filter((x) => x !== t),
        b = board.slice();
      play(b, t, i);
      let e = ends(b),
        coverage = rest.filter((x) => e.some((n) => x.includes(n))).length;
      let risks = unseen
        .filter((x) => e.some((n) => x.includes(n)))
        .map((x) => (x.some((n) => missing.has(n)) ? (stock ? 0.28 : 0) : 1));
      let score =
        sum(t) * 0.82 +
        coverage * 3.6 +
        (t[0] === t[1] ? 2.4 : 0) -
        risks.reduce((s, x) => s + x, 0) * 1.2;
      if (rest.length && !coverage) score -= 6;
      if (!stock && !risks.some(Boolean))
        score += coverage ? 25 : total(rest) < total(unseen) ? 50 : -50;
      if (score > best) {
        best = score;
        move = { t, i };
      }
    }
  return move;
}
