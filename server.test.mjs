// Two isolated WebSocket clients against a room server. By default this
// starts the local Node server. Set SERVER_URL to test another one, e.g. the
// Worker under `npm run cloud`:  SERVER_URL=http://localhost:8788 node --test server.test.mjs
import test from "node:test";
import assert from "node:assert/strict";
import { startServer } from "./server.mjs";
import { decide } from "./bots.mjs";

let srv, base;
test.before(async () => {
  if (process.env.SERVER_URL) base = process.env.SERVER_URL.replace(/\/$/, "");
  else {
    srv = await startServer({ port: 0 });
    base = srv.url;
  }
});
test.after(() => srv?.close());

const createRoom = async () => (await (await fetch(base + "/api/room", { method: "POST" })).json()).code;

const everyone = [];
test.after(() => everyone.forEach((c) => c.ws.close()));
/** A client that records every message and can wait for one. */
function client(code, token) {
  let ws = new WebSocket(base.replace(/^http/, "ws") + "/api/room/" + code),
    inbox = [],
    waiters = [],
    c = { ws, inbox, token, all: [] };
  everyone.push(c);
  ws.onmessage = (e) => {
    let m = JSON.parse(e.data);
    c.all.push(m);
    if (m.t === "welcome") c.token = m.token;
    if (m.t === "state") c.state = m;
    let w = waiters.findIndex((w) => w.pred(m));
    if (w >= 0) waiters.splice(w, 1)[0].ok(m);
    else inbox.push(m);
  };
  c.send = (m) => ws.send(JSON.stringify(m));
  c.next = (pred = () => true, ms = 5000) => {
    let i = inbox.findIndex(pred);
    if (i >= 0) return Promise.resolve(inbox.splice(i, 1)[0]);
    return new Promise((ok, fail) => {
      waiters.push({ pred, ok });
      setTimeout(() => fail(Error("timeout waiting")), ms);
    });
  };
  c.closed = new Promise((ok) => (ws.onclose = ok));
  c.open = new Promise((ok) => (ws.onopen = ok)).then(() => {
    c.send({ t: "hello", token });
    return c;
  });
  c.close = () => ws.close();
  return c;
}
const is = (t) => (m) => m.t === t;
let aid = 0;
async function act(c, action, rev = c.state.view.rev) {
  let id = "a" + ++aid;
  c.send({ t: "act", aid: id, rev, action });
  let ack = await c.next((m) => m.t === "ack" && m.aid === id);
  // an accepted action is followed by the new state; wait for it (real networks)
  if (ack.ok) await c.next((m) => m.t === "state" && m.view?.rev > rev);
  return ack;
}
async function pair() {
  let code = await createRoom();
  assert.match(code, /^[A-HJ-NP-Z2-9]{5}$/);
  let a = await client(code).open;
  await a.next(is("welcome"));
  let room = await a.next(is("state"));
  assert.equal(room.view, null, "waiting for a friend");
  let b = await client(code.toLowerCase()).open;
  await a.next((m) => m.t === "state" && m.view);
  await b.next((m) => m.t === "state" && m.view);
  return [a, b, code];
}
// wait until both clients have seen the same revision
async function settle(a, b) {
  for (let i = 0; i < 100 && a.state.view.rev !== b.state.view.rev; i++)
    await new Promise((r) => setTimeout(r, 10));
  await new Promise((r) => setTimeout(r, 15));
}

test("invite room: server deals; each client sees only its own hand", async () => {
  let [a, b] = await pair(),
    va = a.state.view,
    vb = b.state.view;
  assert.equal(a.state.seat, 0);
  assert.equal(b.state.seat, 1);
  assert.deepEqual(va.counts, [7, 7]);
  assert.equal(va.stock, 14);
  assert.equal(va.board.length, 0, "fair opening: no scripted double six");
  assert.equal(va.turn, vb.turn);
  assert.equal(new Set([...va.hand, ...vb.hand]).size, 14);
  for (let m of a.all) for (let id of vb.hand) assert.ok(!(m.view?.hand ?? []).includes(id));
  // state messages carry no hidden hands, shuffle state or session tokens
  assert.ok(!/"hands"|"seed"|"rand"|"token"/.test(JSON.stringify(a.all.filter((m) => m.t === "state"))));
  a.close();
  b.close();
});

test("rejects out-of-turn, illegal, stale and duplicate actions", async () => {
  let [a, b] = await pair(),
    mover = a.state.view.turn === 0 ? a : b,
    other = mover === a ? b : a,
    v = mover.state.view;
  let r = await act(other, { type: "play", id: other.state.view.hand[0], end: 1 });
  assert.equal(r.error, "out of turn");
  r = await act(mover, { type: "play", id: other.state.view.hand[0], end: 1 });
  assert.equal(r.error, "tile not in hand", "cannot play the opponent's tile");
  r = await act(mover, { type: "play", id: v.hand[0], end: 1 }, v.rev - 1);
  assert.equal(r.error, "stale");
  mover.send({ t: "act", aid: "dup", rev: v.rev, action: { type: "play", id: v.hand[0], end: 1 } });
  mover.send({ t: "act", aid: "dup", rev: v.rev, action: { type: "play", id: v.hand[0], end: 1 } });
  let x = await mover.next((m) => m.t === "ack" && m.aid === "dup"),
    y = await mover.next((m) => m.t === "ack" && m.aid === "dup");
  assert.deepEqual(x, y);
  assert.equal(x.ok, true);
  await settle(a, b);
  assert.equal(mover.state.view.board.length, 1, "applied once");
  assert.equal(mover.state.view.rev, v.rev + 1);
  // the seat comes from the connection, never from the message
  r = await act(mover, { type: "play", seat: 1 - mover.state.seat, id: mover.state.view.hand[0], end: 1 });
  assert.equal(r.error, "out of turn");
  a.close();
  b.close();
});

test("two clients play a whole match and always agree", async () => {
  let [a, b] = await pair(),
    clients = [a, b],
    rounds = 0,
    moves = 0;
  for (let n = 0; n < 2000; n++) {
    await settle(a, b);
    let va = a.state.view,
      vb = b.state.view;
    assert.equal(va.rev, vb.rev);
    assert.deepEqual(va.board, vb.board);
    assert.deepEqual(va.scores, vb.scores);
    assert.deepEqual(va.counts, vb.counts);
    assert.equal(va.stock, vb.stock);
    if (va.phase !== "play") {
      rounds++;
      if (va.phase === "over") break;
      assert.ok((await act(clients[rounds % 2], { type: "next" })).ok);
      continue;
    }
    let c = clients[va.turn],
      d = decide(c.state.view, "medium"),
      r = await act(c, { type: d.type, id: d.id, end: d.end });
    assert.ok(r.ok, r.error);
    moves++;
  }
  assert.equal(a.state.view.phase, "over");
  assert.ok(Math.max(...a.state.view.scores) >= 50);
  console.log("online match:", rounds, "rounds,", moves, "actions, score", a.state.view.scores.join("-"));
  assert.ok((await act(b, { type: "next" })).ok, "rematch");
  await settle(a, b);
  assert.deepEqual(a.state.view.scores, [0, 0]);
  a.close();
  b.close();
});

test("reconnect with the token restores seat, hand and presence", async () => {
  let [a, b, code] = await pair(),
    hand = b.state.view.hand,
    token = b.token;
  b.close();
  let gone = await a.next((m) => m.t === "state" && m.players[1] && !m.players[1].online);
  assert.equal(gone.players[1].online, false);
  let b2 = await client(code, token).open,
    w = await b2.next(is("welcome")),
    s = await b2.next(is("state"));
  assert.equal(w.seat, 1);
  assert.equal(s.code, code);
  assert.equal(s.sync, true);
  assert.deepEqual(s.view.hand, hand);
  assert.ok(await a.next((m) => m.t === "state" && m.players[1]?.online));
  // a second socket with the same token replaces the first
  let b3 = await client(code, token).open;
  await b3.next(is("state"));
  await b2.closed;
  a.close();
  b3.close();
});

test("bad codes, full rooms, junk and leaving", async () => {
  let [a, b, code] = await pair();
  let bad = await client("ZZZZZ").open;
  assert.equal((await bad.next(is("error"))).error, "No room with that code");
  let odd = await client("bad!!").open;
  assert.equal((await odd.next(is("error"))).error, "No room with that code");
  let c = await client(code).open;
  assert.equal((await c.next(is("error"))).error, "That room is full");
  a.ws.send("not json");
  a.send({ t: "act", action: { type: "pass" } });
  assert.equal((await a.next(is("ack"))).error, "missing aid");
  b.send({ t: "leave" });
  let w = await a.next((m) => m.t === "state" && m.view === null);
  assert.equal(w.players[1], null, "seat freed, room waits for a new guest");
  let d = await client(code).open;
  assert.ok((await d.next((m) => m.t === "state" && m.view)).view);
  a.close();
  b.close();
  d.close();
});

test("separate rooms play at the same time without mixing", async () => {
  let rooms = await Promise.all([pair(), pair(), pair()]),
    codes = rooms.map((r) => r[2]);
  assert.equal(new Set(codes).size, 3, "every room has its own code");
  // interleave moves across all rooms
  for (let step = 0; step < 12; step++)
    for (let [a, b] of rooms) {
      let v = a.state.view;
      if (v.phase !== "play") continue;
      let c = [a, b][v.turn],
        d = decide(c.state.view, "medium"),
        r = await act(c, { type: d.type, id: d.id, end: d.end });
      assert.ok(r.ok, r.error);
    }
  for (let [i, [a, b, code]] of rooms.entries()) {
    await settle(a, b);
    // every message a player got belongs to its own room
    for (let m of [...a.all, ...b.all]) if (m.t === "state") assert.equal(m.code, code);
    assert.deepEqual(a.state.view.board, b.state.view.board);
    assert.equal(a.state.view.rev, b.state.view.rev);
    // the two players of this room are the only ones in it
    assert.deepEqual(a.state.players.map((p) => p.name), b.state.players.map((p) => p.name));
    for (let [j, [x]] of rooms.entries())
      if (j !== i) assert.notDeepEqual(x.state.players.map((p) => p.name), a.state.players.map((p) => p.name));
  }
  // a seat token from one room is worthless in another (that room is full)
  let [[a1], [, , code2]] = rooms,
    intruder = await client(code2, a1.token).open;
  assert.equal((await intruder.next(is("error"))).error, "That room is full");
  for (let [a, b] of rooms) (a.close(), b.close());
});
