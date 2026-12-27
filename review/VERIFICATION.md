# Review log

## 2026-12-14 · Offline handoff

Clean copy on macOS with Node 26.13.1, npm 11.20.0 and headless Google Chrome. The playable artifact matches the original 3D build. Only the review materials and the 20-match completion assertion in rounds.mjs changed for this handoff.

| Check | Evidence | Result |
| --- | --- | --- |
| Install and bundle | npm ci --offline --no-audit --no-fund with a populated local cache, then npm run build and a binary comparison | Identical 3,287,380-byte HTML |
| Rule simulation | npm test | 3,000 rounds, longest chain 27, 546 blocked rounds |
| Accelerated gameplay | npm run browser | 20 matches, 82 rounds, 407 draws, 18 player passes, 735 player moves |
| Pointer and camera | node interaction.mjs | Dragged a legal tile, observed Rəşad thinking and the turn returning, then leaned in. No page errors recorded |
| Visual review | [Wide](view.jpg), [leaned in](lean.jpg), [portrait](phone.jpg) | Board and hands visible. Portrait crops the outer hands and compresses the playing area |

Build SHA-256 at handoff

```text
64de2e1d542d7dcffc621d369b5f0abe44fa43c1cd073adb3d7ca43a27367f93
```

Deals vary across runs. Browser automation uses a desktop browser with software graphics allowed. This review did not measure phone performance, listen to audio, verify frame-by-frame contact, test native packages or run a network load test. The source has no multiplayer service, emotion controls or ambient audio mixer.

## 2026-12-14 · Expanded handoff

Reviewed the feature list against main.js, people.js, rules.mjs and index.html. The current game renders decorative tea and a single 3D duel. It has one bot strategy. Drinking tea, four seats, a selectable 2D board and difficulty choices are pending in ROADMAP.md sections 5–8. Updated the README and AI instructions. This documentation revision leaves the playable build and previous test results unchanged.

## 2026-12-14 · Live deploy, owner fixes and the 2D table

Deployed to https://cayxana-domino.fuadpirizade7.workers.dev with the owner's Cloudflare login (wrangler 4.173.1). The first requests returned Cloudflare error 1042 for about 30 s while the new workers.dev subdomain was set up.

**Owner requests in this pass.**

- **Sound.** Removed the filtered-noise room bed, the opponent breathing hiss every 4.7 s and the chair scrapes. Added a faint, distant murmur rendered once from resonant "syllables" into two buffers of 13.7 s and 17.3 s, at gains 0.09 and 0.07 under a room bus of 0.5. Clinks are quieter and rarer, every 4–14 s. Not judged by ear.
- **Openers.** Rəşad always led because round one was scripted for him and then the winner led. Now, offline and online, the holder of the highest double leads round one, and the opening seat alternates every round. Tested by match.test.mjs ("opening seat alternates every round, whoever wins").
- **Language.** All interface text, help, dialogs, bot descriptions, aria labels, server-error messages (translated on the client) and guest names (Qonaq) are in Azerbaijani. The page is lang="az".
- **Mobile.**
  - Portrait: the rack fits the visible width, tiles grew from about 35 px to 45 px, and the score panel moved into the empty floor area so it no longer covers Rəşad.
  - Short landscape screens: zoom in and tilt up slightly. A first attempt clipped the head and was reverted after the owner flagged it.
  - Status text sits bottom-right on short landscape screens.
  - Buttons are 44 px on touch screens, the page respects safe areas, and touch is forgiving: a tap within 36 px picks the nearest tile.
  - Checked with mobile.mjs at 390 × 844, 844 × 390 and 360 × 640 (touch emulation).
- **Performance and motion.**
  - Camera smoothing is time-based, so it looks the same at 60 and 120 Hz.
  - The shadow map redraws every frame only while something moves, otherwise every third frame.
  - Tile shadow planes update only when they move, and per-frame hand searches and allocations are gone.
  - Touch devices get a 1024 shadow map and a 1.5 pixel-ratio cap. Resolution steps down after slow frames and back up after smooth ones.
  - Dealt tiles arc in, and slammed tiles rock and settle. Not profiled on phones.
- **Separate rooms.** New server test: three rooms play interleaved at once. Every message stays in its own room, each pair agrees, and a seat token from one room is refused by another ("That room is full").
- **2D table.**
  - Built in flat.mjs, with the 3D view's felt and walnut, ivory tiles with bevels, brass studs and engraved pips.
  - Tiles fly in from your side or Rəşad's and slam down, with a dust ring and a board shake that is stronger for Rəşad. The same slam and scrape sounds play, timed to the landing.
  - The rack deals in a cascade, drawn tiles slide in from the stock, and playable tiles glow.
  - Tile size is fixed for the round and proportional to the table (at most 46 px on desktop, about 27 px on phones), after the owner found them too big.
  - A 2D/3D toggle is saved per device, and the 3D loop sleeps while 2D is shown. Animations stop under prefers-reduced-motion.
- **Bug found in live testing.** After an accepted move, the client could send the next action before the new board arrived over a real network, and the server rejected it as stale. The client now stays pending until the new revision arrives. server.test.mjs waits the same way.

| Check | Result |
| --- | --- |
| npm test | 30 of 30 (24 engine and scene, 6 server) |
| SERVER_URL=<live> server.test.mjs (before the pending fix) | 5 of 6 on the live Worker. The full-match test hit the stale race above, which is now fixed |
| npm run browser probe, interaction.mjs, audio.mjs, online.mjs, mobile.mjs | Pass, no page errors (see the final run below) |
| flat2d.mjs | 2D at 1280 × 800, 390 × 844 and 844 × 390. Played by tapping, toggled to 3D and back mid-match with the hand unchanged, view remembered after reload, a mid-slam capture taken. No page errors |

**Final run on the deployed build** (SHA-256 e40637fd1a4fbf474d985f9fe6317929394fb600f6451e04ddf48300e7627ba8, version aa1e5345):

| Check | Result |
| --- | --- |
| SERVER_URL=<live> server.test.mjs | 6 of 6 on Cloudflare. The full match took 4 rounds and 145 actions in 21.7 s, about 150 ms per action including the acknowledgement and the new state, from this Mac. Three rooms at once did not mix |
| SERVER_URL=<live> online.mjs | Two Chrome clients on the live site, 30 mouse actions, a forced disconnect and a reload, agreement on everything, no page errors |
| npm test, interaction.mjs, audio.mjs, online.mjs, mobile.mjs | Pass |
| rounds.mjs | Pass, 4 runs in a row after fixing a harness race. When Rəşad opens, his opening move used real timers before the accelerated loop took over and looked like a stall. The probe now waits for the player's turn |

**Limitations.** Sound, motion and frame rate have not been checked on a real phone or by ear. The 2D view covers the duel only. Latency was measured from one Mac only.

## 2026-12-14 · Cloudflare Workers port

Same Mac. Added wrangler 4.173.1 as an exact dev dependency. Local runs used wrangler dev (workerd) with no Cloudflare account. **Not deployed**: wrangler whoami reports no login yet.

**Files.** New: room.mjs (shared room logic), worker.mjs (Worker and the Room Durable Object), wrangler.jsonc. Changed: server.mjs (rebuilt on room.mjs with the Worker's URLs), main.js (the client uses POST /api/room and /api/room/CODE, saves the seat token per room, backs off when reconnecting, defaults to the page's own server), build.mjs (dist/index.html), server.test.mjs and online.mjs (SERVER_URL, force clicks on the Start/End labels that move with the camera), package.json (cloud and deploy scripts), .gitignore.

**Protocol change.** Rooms are addressed by code: POST /api/room returns {code} and the socket opens at /api/room/CODE. Tokens belong to a room seat rather than a global session. Room state is plain JSON, saved to Durable Object storage after every accepted action and every new seat, and reloaded when the object wakes.

| Check | Evidence | Result |
| --- | --- | --- |
| Node server | npm test | 28 of 28 (23 engine and scene, 5 server). A full match through two WebSocket clients |
| Worker, local workerd | SERVER_URL=http://127.0.0.1:8788 node --test server.test.mjs | 5 of 5, the same cases as Node, including duplicate IDs, forged seats, reconnect, socket replacement, a full room, bad codes and leaving. GET / served the 3.3 MB game |
| Two Chrome clients on the Worker | SERVER_URL=http://127.0.0.1:8788 node online.mjs, 3 runs | Pass: 18, 30 and 22 mouse actions with matching revision, board, scores and counts. Survived a forced disconnect and a page reload. No page errors |
| Durable Object restart | Phase script in the scratchpad: a mid-game room at rev 5, then wrangler dev stopped and restarted, then both reconnected with saved tokens | Same seats, board and both hands restored, both online, two more moves accepted (rev 7) |
| Offline and Node regressions | npm run browser probe, interaction.mjs, audio.mjs, online.mjs | All pass, 20 matches at each level. No page errors |

**Bug found and fixed.** Under hibernation the Durable Object must answer a client's close frame. Without that, Chrome delayed onclose, so a dropped player reconnected late. webSocketClose now completes the handshake.

Build SHA-256

```text
5b95255251b648ca539b4698e02366c95218a9997c8581a23015372615d5017a
```

**Limitations.** Everything ran in Cloudflare's local runtime on this Mac. Real latency, Cloudflare's placement of rooms, free-plan limits and hibernation on Cloudflare's network are unmeasured until deployment. No phones were tested. The earlier limits still apply: no turn deadlines, and leaving ends the match. There are no accounts or TLS on the local server. The deployed Worker uses Cloudflare's HTTPS.

**Next task.** After the owner runs wrangler login: deploy, then run online.mjs and server.test.mjs with SERVER_URL set to the workers.dev address, and try two real phones on mobile data.

## 2026-12-14 · Authoritative two-player room

Same machine and tools as the entry below. Added the ws 8.23.2 dependency (pinned exactly) for the server.

**Files.** New: server.mjs (HTTP and WebSocket room server), table.mjs (the client's placeholder scene), server.test.mjs, online.mjs. Changed: match.mjs (fairOpen option; the round result field hands is renamed left), main.js (event-driven turn flow for both modes, online client, invite menu, auto-rejoin), index.html (online button, opponent name), rounds.mjs (probe), audio.mjs (forced Draw click), package.json and package-lock.json (ws; test, server and online scripts), .gitignore.

**Design.** The server alone shuffles from crypto.randomInt, deals, validates and scores through match.mjs. Guests receive a random session token and a name. A room has a five-letter invite code with no 0, O, 1 or I. The seat comes from the session, never from the message. Every action carries an action ID and the room revision. A repeated ID gets the stored answer back and is applied once. Each client gets only view(state, seat): its own hand, the board, both counts, the stock size, scores, revision and pass evidence. Online round one is led by the holder of the highest double, who may open with any tile. Offline duels keep the scripted double-six opener. The game now animates only confirmed events in both modes. Hidden tiles are face-down placeholders that change places with the real tile when it is revealed.

| Check | Evidence | Result |
| --- | --- | --- |
| Engine and scene tests | npm test (match.test.mjs) | 23 of 23 pass, adding the fair opening and a 150-match check that the placeholder scene never needs a rebuild and never shows an opponent's tile. Revealed tiles changed places with placeholders more than 100 times |
| Server with two WebSocket clients | npm test (server.test.mjs) | 5 of 5 pass. The server deals and each client sees only its own hand. Out-of-turn, illegal (the opponent's tile), stale, duplicate-ID and forged-seat actions are rejected. Two clients played a whole match and agreed on revision, board, scores, counts and stock after every action, then a rematch reset the score. A reconnect with the token restored the seat, hand and presence. Bad codes, full rooms, junk and leaving were also tested |
| Two isolated Chrome clients | node online.mjs (5 runs in a row, then once more in the full pass) | Created and joined through the menu with a lower-case code. The invite dialog closed when the match started. 13–30 mouse actions per run, including draws. One client's socket was force-closed mid-game: the other showed it offline, then it reconnected with a full resync. Both pages ended on the same revision, board, scores and counts. No server message contained hands, seed or shuffle state. Every action was accepted. After a page reload the saved token rejoined the room with the same hand. No page errors |
| Offline regression | npm run browser, node interaction.mjs, node audio.mjs | 20 matches at each level. Drag, lean and audio checks unchanged. No page errors |
| Visual review | online-invite.jpg, online-a.jpg, online-b.jpg, view.jpg | Invite code readable. The two result dialogs mirror each other (23–0 and 0–23). The globe button sits with the other controls |

Build SHA-256

```text
120f59042c9ecd63142f7c56afbb7fb15a96540988fbb6d129f694e553edce30
```

**Limitations.** Everything ran on one Mac against localhost. There are no turn deadlines, so a player who never returns blocks the room until the ten-minute session sweep. A player who leaves ends the match for both. The flood guard is per socket only. There is no TLS, account system or abuse protection beyond that guard, so this is for local and LAN testing only. Playwright reports the Draw button as unstable because it follows the camera sway each frame. The tests click it with force; check it by hand on phones. Disconnects were not timed to land during a draw or a slam, and animations per event were not counted.

**Next task.** Verify synchronization: reconnects timed to a draw and a slam, turn timeouts, a browser rematch, public matchmaking and real app backgrounding.

## 2026-12-14 · Match engine, bot levels and audio mixer

macOS, Node 26.13.1, npm 11.20.0, headless Google Chrome with software WebGL. Baseline before editing: build identical to the handoff hash, npm test and npm run browser green.

**Files.** New: match.mjs (engine), bots.mjs (Easy, Medium, Hard), bot-worker.mjs, match.test.mjs, levels.mjs, audio.mjs. Changed: rules.mjs (seeded shuffle), main.js (engine client, opponent picker, mixer, room bed), index.html (level chip, picker styles), build.mjs (embeds the worker), rounds.mjs and rounds.js (probe uses the engine, 20 matches per level, timer queue persists between runs), package.json (test and levels scripts).

**Roadmap items ticked.** 1 First task, 4 Independent mute, 6 Score the team round, 8 Easy, Medium, Hard and Verify difficulty. Partial and left open: 6 Generalize the rules (engine only), 8 Choose an opponent (duel only), 4 Atmosphere (not judged by ear).

| Check | Evidence | Result |
| --- | --- | --- |
| Rule simulation | npm test (sim.mjs) | 3,000 rounds, longest chain 27, 477 blocked |
| Engine tests | npm test (node --test match.test.mjs) | 21 of 21 pass. Valid and invalid ends, draw with a playable tile, empty stock, consecutive passes, ties, the 49 and 50 point boundary, stale and duplicate revisions, JSON replay of whole 2- and 4-seat matches and of a mid-game round trip, four-seat deal, teammate out, four passes, equal team totals, threshold, rotating opener, rematch, no leaked tiles in views, hidden-hand invariance for all levels, bots never draw while a play exists |
| Difficulty | node levels.mjs 500 (500 seeded deals × 2 seat orders per pair, budget unlimited so results are deterministic) | See table below. 0 illegal moves in 157,987 decisions |
| Accelerated gameplay | npm run browser | 20 matches at each level. Easy 118 rounds, Medium 77, Hard 70. No stalls |
| Pointer and camera | node interaction.mjs | Dragged a legal tile, turn returned, leaned in. No page errors |
| Mixer, picker, worker | node audio.mjs on the shipped Çayxana.html | Gains start at master 1, effects 1, room 0.55. Room off leaves effects at 1. Master off reads 0 immediately. Settings persist after reload. Background suspends the context and resume restarts it with one context and no new ambience loops. Level chip opens three choices and saves Hard. Four player turns against Hard, three decisions answered by the worker. No page errors |
| Visual review | view.jpg, phone.jpg, levels.jpg | Level chip fits the score panel at 1280 × 800 and 390 × 844. Board, hands and Draw unchanged |

| Table | Pair | Stronger wins | Weaker wins | Ties | Avg points per round for stronger |
| --- | --- | --- | --- | --- | --- |
| Duel | Medium vs Easy | 66.3% | 33.3% | 0.4% | +7.65 |
| Duel | Hard vs Easy | 72.1% | 27.4% | 0.5% | +10.07 |
| Duel | Hard vs Medium | 57.5% | 42.0% | 0.5% | +3.60 |
| 2v2 | Medium vs Easy | 56.6% | 40.3% | 3.1% | +2.18 |
| 2v2 | Hard vs Easy | 68.5% | 30.5% | 1.0% | +5.79 |
| 2v2 | Hard vs Medium | 54.3% | 43.1% | 2.6% | +1.99 |

Decision time on this Mac (Node, single thread): Easy and Medium under 0.2 ms max. Hard mean 1.72 ms, p95 6.82 ms, max 105 ms. In the browser Hard runs in a worker with a 400 ms budget. The main thread falls back to Medium if no reply arrives in 1.6 s, and runs Hard with a 60 ms budget when workers are unavailable.

Build SHA-256

```text
d8c9455aab6fde559cfc0150970738f74edac4451191e46f4df7d0837738e441
```

**Limitations.** Audio checks read gain values and context state. Nobody listened to the room bed, and it was not tested on phones. Suspend and resume were simulated with a visibilitychange event, not a real app background. Hard timings come from a desktop CPU. The four-seat rules exist only in the engine and its tests: there is no four-seat table on screen. The probe build has no worker, so npm run browser exercises Hard on the main thread. No network, phone performance or store build work was done.

**Next task.** Section 1: create the authoritative two-player room on top of match.mjs. Its createMatch({ scriptedOpen: false }), apply() with revisions and view() are ready for the server, clients and reconnects.

## Template for the next review

- Date, change and affected files
- Roadmap item and prior behavior
- Device, OS, runtime and test commands
- Observed result and linked evidence
- Remaining issues and untested cases
- Next action

## 2026-12-14 (later): full-screen 2D, café sound, drinking tea

Files: index.html, flat.mjs, main.js, people.js, build.mjs, cafe.mp3 (new), tea.mjs (new), README.md, ROADMAP.md.

- **2D table:** the felt covers the whole screen; the player's tiles sit on a walnut rail. flat2d.mjs passes at desktop, phone and phone-landscape sizes.
- **Room sound:** "Restaurant ambience" (pdsounds.org, public domain, via Wikimedia Commons, 76 s). Converted to mono 56 kbps MP3 with a 3 s crossfaded loop seam, low-passed at 2.6 kHz, gain 0.16 on the room bus. The synthesised murmur was removed. audio.mjs passes. Not judged by ear.
- **Tea:**
  - Tap the glass, use the button by it, or press T. In 2D there is a glass indicator.
  - Phase timing follows Murphy et al. 2006 (J NeuroEng Rehabil 3:18, drinking from a glass: reach 1.21 s, transport 1.15, drink 1.71, back 1.77, return 1.00), played about 25% faster, with minimum-jerk easing.
  - In people.js the hand follows the forearm when it holds a glass: the palm faces the glass waist and all fingers wrap it. This removes the kinked wrist the owner reported.
  - Rəşad sips while the player thinks, and his head moves only slightly.
  - The tea level drops while the glass tilts, the surface stays level, and steam fades with the level. An empty glass offers a refill.
  - A tile move with the same hand ends a sip cleanly, and switching views mid-sip returns the glass home.
  - tea.mjs passes: phases captured, cues fire once, refill works, five rapid taps give one sip, a tile played mid-sip works, and a mid-sip 2D switch returns the glass home.
- **Other checks:** npm test 30/30. interaction, audio, mobile and flat2d pass.
- **Limitations:**
  - The hand poses were judged from screenshots only, not in motion on a phone.
  - The lvl chip is still a small tap target (58×36), unchanged.
- **Next:** facial expressions and hand quality (§2–3), then the four-player table (§6).

## 2026-12-14 (evening): grip, Rəşad's arm, tea sounds, 2D motion

The owner reported three problems: fingers passing through the glass, Rəşad's drinking arm looking wrong, and tea sounds being almost inaudible. They also asked for more motion in 2D.

- **people.js grip:**
  - The hand grips the glass at the narrow waist (0.23 above the pivot).
  - The palm sits 0.88 off the glass axis.
  - The wrist bends so the fingers wrap level instead of following the forearm.
  - The palm comes from the hand's own side, so it never crosses the body or covers the face.
  - Finger wrap is reduced so the fingertips rest on the glass.
- **Rəşad:** the glass is held further from his face and his head dips slightly. In frame captures his arm stays on his own side through all six phases.
- **Sounds:** lift ring and saucer clack are about 4× louder, plus a three-part slurp. All still play on the fx bus.
- **2D motion:** a breathing lamp light, a drifting warm highlight, tiles that sway in the hand, steam over the tea glass, and a nudge when the turn changes. All of it is off under prefers-reduced-motion.
- **Checks:** npm test 30/30. tea, interaction, audio, mobile and flat2d pass.
- **Not done:** judged from still frames only, not by ear or on a phone.
