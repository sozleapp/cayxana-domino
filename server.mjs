// Local room server for online duels: the same room logic (room.mjs) and the
// same URLs as the Cloudflare Worker (worker.mjs), for testing on your own
// machine or LAN.
//
//   npm run server            → http://localhost:8787 (also serves the game)
//   PORT=9000 node server.mjs
//
//   POST /api/room            → {code}   create a room
//   GET  /api/room/CODE       → WebSocket into that room (see room.mjs)
import http from "node:http";
import fs from "node:fs";
import { WebSocketServer } from "ws";
import {
  createRoom,
  hello,
  message,
  snapshot,
  newCode,
  validCode,
  MAX_MESSAGE,
  IDLE_MS,
} from "./room.mjs";

export function startServer({ port = 8787, html = "Çayxana.html", log = () => {} } = {}) {
  const rooms = new Map(); // code -> {room, sockets: Map(ws -> seat)}

  const online = (r) => [0, 1].map((i) => [...r.sockets.values()].includes(i));
  const send = (ws, m) => ws.readyState === 1 && ws.send(JSON.stringify(m));
  const broadcast = (r, sync = false) => {
    let on = online(r);
    for (let [ws, seat] of r.sockets) send(ws, snapshot(r.room, seat, on, sync));
  };

  const server = http.createServer((req, res) => {
    let cors = { "access-control-allow-origin": "*" };
    if (req.method === "OPTIONS") {
      res.writeHead(204, { ...cors, "access-control-allow-methods": "POST" });
      return res.end();
    }
    if (req.method === "POST" && req.url === "/api/room") {
      let code;
      do code = newCode();
      while (rooms.has(code));
      rooms.set(code, { room: createRoom(code), sockets: new Map() });
      log("room", code, "created");
      res.writeHead(200, { ...cors, "content-type": "application/json" });
      return res.end(JSON.stringify({ code }));
    }
    if (req.url === "/" || req.url === "/index.html") {
      res.writeHead(200, { "content-type": "text/html; charset=utf-8" });
      return fs.createReadStream(new URL(html, import.meta.url)).pipe(res);
    }
    res.writeHead(404).end();
  });

  const wss = new WebSocketServer({ server, maxPayload: MAX_MESSAGE });
  wss.on("connection", (ws, req) => {
    let code = decodeURIComponent(req.url.match(/^\/api\/room\/([^/?]*)/)?.[1] ?? "").toUpperCase(),
      r = validCode(code) && rooms.get(code),
      seat = -1,
      bucket = { at: Date.now(), n: 0 };
    if (!r) {
      send(ws, { t: "error", error: "No room with that code" });
      return ws.close(4004, "no room");
    }
    ws.on("message", (data) => {
      let now = Date.now(); // flood guard: 30 messages per second per socket
      if (now - bucket.at > 1000) bucket = { at: now, n: 0 };
      if (++bucket.n > 30) return;
      let raw = String(data);
      if (seat < 0) {
        let m;
        try {
          m = JSON.parse(raw);
        } catch {}
        if (m?.t !== "hello") return send(ws, { t: "error", error: "say hello first" });
        let h = hello(r.room, typeof m.token === "string" ? m.token : null);
        if (h.error) {
          send(ws, { t: "error", error: h.error });
          return ws.close(4009, "full");
        }
        // one socket per seat: a newer connection replaces the old one
        for (let [other, s] of r.sockets) if (s === h.seat) {
          r.sockets.delete(other);
          other.close(4000, "replaced");
        }
        seat = h.seat;
        r.sockets.set(ws, seat);
        send(ws, h.reply);
        if (h.started) log("room", code, "started");
        return broadcast(r, true);
      }
      let out = message(r.room, seat, raw);
      if (out.reply) send(ws, out.reply);
      if (out.left) {
        r.sockets.delete(ws);
        seat = -1;
      }
      if (out.changed) broadcast(r, !!out.left);
    });
    ws.on("close", () => {
      if (r.sockets.get(ws) === undefined) return;
      r.sockets.delete(ws);
      broadcast(r);
    });
  });

  const sweep = setInterval(() => {
    for (let [code, r] of rooms)
      if (!r.sockets.size && Date.now() - r.room.touched > IDLE_MS) rooms.delete(code);
  }, 60000);
  sweep.unref();

  return new Promise((ok) =>
    server.listen(port, () =>
      ok({
        port: server.address().port,
        url: `http://localhost:${server.address().port}`,
        rooms,
        close: () =>
          new Promise((done) => {
            clearInterval(sweep);
            for (let c of wss.clients) c.terminate();
            wss.close();
            server.close(done);
          }),
      }),
    ),
  );
}

if (process.argv[1] && import.meta.url.endsWith(process.argv[1].split("/").pop())) {
  let { port } = await startServer({
    port: +process.env.PORT || 8787,
    log: (...a) => console.log(new Date().toISOString(), ...a),
  });
  console.log(`Çayxana room server on http://localhost:${port}`);
}
