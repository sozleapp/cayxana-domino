window.runRounds = () => {
  let queue = (window.timerQueue ??= []),
    prev = window.setTimeout;
  window.setTimeout = (fn) => queue.push(fn);
  let draws = 0,
    passesSeen = 0,
    matches = 0,
    rounds = 0,
    plays = 0;
  for (let n = 0; n < 10000 && matches < 20; n++) {
    if (queue.length) {
      queue.shift()();
      continue;
    }
    if (over) {
      if (!modal.open) throw Error("missing result");
      rounds++;
      if (Math.max(...scores) >= 50) matches++;
      $("dialog button").click();
      continue;
    }
    if (turn || busy) throw Error("stalled");
    if (can()) {
      let t = hands[0].find((x) => options(x, board).length);
      move(t, options(t, board)[0]);
      plays++;
    } else {
      if ($("#draw").disabled) throw Error("draw disabled");
      if (stock.length) draws++;
      else passesSeen++;
      $("#draw").click();
    }
  }
  window.setTimeout = prev;
  return { rounds, matches, draws, passesSeen, plays };
};
