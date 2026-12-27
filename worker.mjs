// Cloudflare Worker for online duels. Static files (the game) come from
// dist/ through Workers static assets. Each invite code is one Durable Object
// that owns that room's match, using the same room.mjs as the local server.
// WebSockets use hibernation, so idle rooms cost nothing and wake on demand.
//
//   POST /api/room       → {code}
//   GET  /api/room/CODE  → WebSocket (see room.mjs)
import { DurableObject } from "cloudflare:workers";
import { createRoom, hello, message, snapshot, newCode, validCode, IDLE_MS } from "./room.mjs";

const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", "access-control-allow-origin": "*" },
  });

export default {
  async fetch(req, env) {
    let url = new URL(req.url);
    if (req.method === "OPTIONS")
      return new Response(null, {
        status: 204,
        headers: { "access-control-allow-origin": "*", "access-control-allow-methods": "POST" },
      });
    if (url.pathname === "/api/room" && req.method === "POST") {
      for (let i = 0; i < 5; i++) {
        let code = newCode(),
          res = await env.ROOMS.get(env.ROOMS.idFromName(code)).fetch("https://room/init", {
            method: "POST",
            headers: { "x-code": code },
          });
        if (res.ok) return json({ code });
      }
      return json({ error: "Could not create a room" }, 503);
    }
    let m = url.pathname.match(/^\/api\/room\/([^/]+)$/);
    if (m) {
      if (req.headers.get("upgrade") !== "websocket") return json({ error: "WebSocket only" }, 426);
      let code = decodeURIComponent(m[1]).toUpperCase();
      if (!validCode(code)) return reject("No room with that code");
      return env.ROOMS.get(env.ROOMS.idFromName(code)).fetch(req);
    }
    return env.ASSETS.fetch(req);
  },
};

/** Accept the socket only to explain the refusal, then close it. */
function reject(error) {
  let [client, server] = Object.values(new WebSocketPair());
  server.accept();
  server.send(JSON.stringify({ t: "error", error }));
  server.close(4004, "no room");
  return new Response(null, { status: 101, webSocket: client });
}

export class Room extends DurableObject {
  constructor(ctx, env) {
    super(ctx, env);
    // after hibernation the object restarts: reload the room first
    ctx.blockConcurrencyWhile(async () => {
      this.room = (await ctx.storage.get("room")) ?? null;
    });
  }
  async save() {
    await this.ctx.storage.put("room", this.room);
    await this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
  }
  sockets() {
    return this.ctx.getWebSockets().filter((ws) => ws.deserializeAttachment()?.seat >= 0);
  }
  broadcast(sync = false, skip) {
    let live = this.sockets().filter((ws) => ws !== skip),
      on = [0, 1].map((i) => live.some((ws) => ws.deserializeAttachment().seat === i));
    for (let ws of live)
      ws.send(JSON.stringify(snapshot(this.room, ws.deserializeAttachment().seat, on, sync)));
  }
  async fetch(req) {
    if (req.method === "POST") {
      if (this.room) return new Response("taken", { status: 409 });
      this.room = createRoom(req.headers.get("x-code"));
      await this.save();
      return new Response("ok");
    }
    if (!this.room) return reject("No room with that code");
    let [client, server] = Object.values(new WebSocketPair());
    this.ctx.acceptWebSocket(server);
    server.serializeAttachment({ seat: -1 });
    return new Response(null, { status: 101, webSocket: client });
  }
  async webSocketMessage(ws, data) {
    if (typeof data !== "string") return;
    let seat = ws.deserializeAttachment()?.seat ?? -1;
    if (seat < 0) {
      let m;
      try {
        m = JSON.parse(data);
      } catch {}
      if (m?.t !== "hello") return ws.send(JSON.stringify({ t: "error", error: "say hello first" }));
      let h = hello(this.room, typeof m.token === "string" ? m.token : null);
      if (h.error) {
        ws.send(JSON.stringify({ t: "error", error: h.error }));
        return ws.close(4009, "full");
      }
      // one socket per seat: a newer connection replaces the old one
      for (let other of this.sockets())
        if (other.deserializeAttachment().seat === h.seat) {
          other.serializeAttachment({ seat: -1 });
          other.close(4000, "replaced");
        }
      ws.serializeAttachment({ seat: h.seat });
      await this.save();
      ws.send(JSON.stringify(h.reply));
      return this.broadcast(true);
    }
    let out = message(this.room, seat, data);
    if (out.reply) ws.send(JSON.stringify(out.reply));
    if (out.left) ws.serializeAttachment({ seat: -1 });
    if (out.changed) {
      await this.save();
      this.broadcast(!!out.left);
    }
  }
  async webSocketClose(ws, code) {
    // finish the close handshake so the client sees onclose (and reconnects) at once
    try {
      ws.close(code === 1005 ? 1000 : code, "bye");
    } catch {}
    if ((ws.deserializeAttachment()?.seat ?? -1) < 0) return;
    ws.serializeAttachment({ seat: -1 });
    this.broadcast(false, ws);
  }
  async webSocketError(ws) {
    return this.webSocketClose(ws);
  }
  async alarm() {
    // untouched for a day: forget the room, unless someone is still connected
    if (this.sockets().length) return this.ctx.storage.setAlarm(Date.now() + IDLE_MS);
    this.room = null;
    await this.ctx.storage.deleteAll();
  }
}
