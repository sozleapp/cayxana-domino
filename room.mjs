// One online duel room, independent of the transport. The local Node server
// (server.mjs) and the Cloudflare Durable Object (worker.mjs) both run this.
// The room is plain JSON so a Durable Object can store it and wake from
// hibernation. The transport tracks which socket holds which seat.
//
// Protocol on wss://…/api/room/CODE
//   client → {t:"hello", token?}  {t:"act", aid, rev, action:{type, id?, end?}}  {t:"leave"}
//   server → {t:"welcome", token, name, seat}  {t:"state", …}  {t:"ack", aid, ok, error?}
//            {t:"error", error}
import { createMatch, apply, view } from "./match.mjs";

export const CODE = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no 0/O, 1/I
export const MAX_MESSAGE = 2048;
export const IDLE_MS = 24 * 60 * 60 * 1000; // forget a room after a day untouched

const randomInt = (n) => crypto.getRandomValues(new Uint32Array(1))[0] % n;
export const newCode = () =>
  Array.from({ length: 5 }, () => CODE[randomInt(CODE.length)]).join("");
export const validCode = (c) => /^[A-HJ-NP-Z2-9]{5}$/.test(c);
const newToken = () =>
  btoa(String.fromCharCode(...crypto.getRandomValues(new Uint8Array(18))))
    .replaceAll("+", "-")
    .replaceAll("/", "_");

export function createRoom(code) {
  return { code, seats: [null, null], state: null, acks: [[], []], touched: Date.now() };
}

/** What one seat receives. online[i] says whether seat i has a live socket. */
export function snapshot(room, seat, online, sync = false) {
  return {
    t: "state",
    code: room.code,
    seat,
    sync,
    players: room.seats.map((s, i) => (s ? { name: s.name, online: !!online[i] } : null)),
    view: room.state ? view(room.state, seat) : null,
  };
}

/**
 * A socket says hello. Returns {seat, reply} or {error}. A known token gets
 * its seat back; otherwise a free seat is taken. Filling the second seat
 * starts a match dealt by the server.
 */
export function hello(room, token) {
  room.touched = Date.now();
  let seat = token ? room.seats.findIndex((s) => s?.token === token) : -1;
  let started = false;
  if (seat < 0) {
    seat = room.seats.indexOf(null);
    if (seat < 0) return { error: "That room is full" };
    room.seats[seat] = { token: newToken(), name: "Qonaq " + (1000 + randomInt(9000)) };
    room.acks[seat] = [];
    if (room.seats.every(Boolean) && !room.state) {
      room.state = createMatch({
        seed: crypto.getRandomValues(new Uint32Array(1))[0],
        scriptedOpen: false,
        fairOpen: true,
      });
      started = true;
    }
  }
  let s = room.seats[seat];
  return { seat, started, reply: { t: "welcome", token: s.token, name: s.name, seat } };
}

/**
 * A message from the socket holding `seat`. Returns {reply, changed}:
 * reply goes to the sender, and changed means everyone needs a new snapshot.
 */
export function message(room, seat, raw) {
  if (typeof raw !== "string" || raw.length > MAX_MESSAGE) return {};
  let m;
  try {
    m = JSON.parse(raw);
  } catch {
    return {};
  }
  if (!m || typeof m !== "object") return {};
  room.touched = Date.now();
  if (m.t === "leave") {
    room.seats[seat] = null;
    room.acks[seat] = [];
    room.state = null; // a duel cannot go on with one seat; wait for a new guest
    return { changed: true, left: true };
  }
  if (m.t !== "act") return { reply: { t: "error", error: "unknown message" } };
  let aid = String(m.aid ?? "").slice(0, 40);
  if (!aid) return { reply: { t: "ack", aid, ok: false, error: "missing aid" } };
  let acks = room.acks[seat],
    prior = acks.find(([id]) => id === aid);
  if (prior) return { reply: prior[1] }; // duplicate: same answer, no second move
  let answer = (ok, error) => {
    let r = { t: "ack", aid, ok, ...(error && { error }) };
    acks.push([aid, r]);
    if (acks.length > 64) acks.shift();
    return r;
  };
  if (!room.state) return { reply: answer(false, "no match") };
  let a = m.action || {},
    action = { type: a.type, seat, rev: m.rev };
  if (a.type === "play") Object.assign(action, { id: a.id, end: a.end });
  let r = apply(room.state, action);
  if (!r.ok) return { reply: answer(false, r.error) };
  room.state = r.state;
  return { reply: answer(true), changed: true };
}
