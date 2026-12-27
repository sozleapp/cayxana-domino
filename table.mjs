// Keeps one seat's scene consistent with the views it receives. The client
// never knows the opponent's tiles or the stock, so face-down placeholders
// stand in for them. When a hidden tile is revealed (the opponent plays it or
// I draw it) it trades places with a placeholder; `swaps` lists those pairs so
// the scene can exchange the two meshes before animating.
import { set } from "./rules.mjs";

/** prev: {mine, theirs, stock} tile ids from the last call, or null to rebuild. */
export function reconcile(prev, v) {
  let opp = 1 - v.seat,
    mine = v.hand.slice(),
    onBoard = new Set(v.board.map((o) => o.id));
  const rebuild = () => {
    let unseen = set
      .map((_, i) => i)
      .filter((i) => !mine.includes(i) && !onBoard.has(i));
    return {
      mine,
      theirs: unseen.slice(0, v.counts[opp]),
      stock: unseen.slice(v.counts[opp]),
      swaps: [],
      rebuilt: !!prev,
    };
  };
  if (!prev) return rebuild();
  let theirs = prev.theirs.slice(),
    stock = prev.stock.slice(),
    swaps = [],
    ev = v.last || {};
  if (ev.type === "play" && ev.seat === opp) {
    let k = theirs.indexOf(ev.id);
    if (k >= 0) theirs.splice(k, 1);
    else {
      let j = stock.indexOf(ev.id),
        p = theirs.pop();
      if (j < 0 || p === undefined) return rebuild();
      stock[j] = p;
      swaps.push([ev.id, p]);
    }
  } else if (ev.type === "draw" && ev.seat === opp) {
    if (!stock.length) return rebuild();
    theirs.push(stock.pop());
  } else if (ev.type === "draw" && ev.seat === v.seat) {
    let top = stock.at(-1);
    if (top !== ev.id) {
      let j = stock.indexOf(ev.id),
        k = theirs.indexOf(ev.id);
      if (j >= 0) stock[j] = top;
      else if (k >= 0) theirs[k] = top;
      else return rebuild();
      swaps.push([ev.id, top]);
    }
    stock.pop();
  }
  let next = { mine, theirs, stock, swaps };
  // anything unexpected (missed message, reconnect): rebuild from the view
  let all = new Set([...mine, ...theirs, ...stock, ...onBoard]);
  if (
    all.size !== 28 ||
    theirs.length !== v.counts[opp] ||
    stock.length !== v.stock ||
    theirs.some((id) => mine.includes(id))
  )
    return rebuild();
  return next;
}
