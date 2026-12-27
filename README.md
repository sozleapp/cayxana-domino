# Çayxana Domino

**A seat at an Azerbaijani tea house, in your browser.** Rəşad sits across the table. The armudu glasses are steaming, there is a carpet on the wall, and you play dominoes the way they are meant to be played: by slamming the tile down.

**[▶ Play it now](https://cayxana-domino.fuadpirizade7.workers.dev/)** · free, no account, no install

![Seated across from Rəşad in the 3D tea house](review/view.jpg)

## The story

Dominoes in a çayxana is not only a board game. It is the tea, the noise, the person opposite you and the sound of the tile hitting the table. Most online versions keep the rules and drop all of that. This one tries to keep it.

So you sit at the table in first person. You can lift your glass, take a sip and put it back on its saucer. Rəşad plays at Easy, Medium or Hard, and he only ever sees what a real opponent would see: his own tiles and the table. You can also send a friend a five-letter code and play them instead. If you just want the board, one button switches to a clean 2D view in the middle of the match.

![The same match in the 2D view](review/flat.jpg)

It is the second game in a small collection of Azerbaijani games for the web. The first is [Sözlə](https://github.com/sozleapp/sozle), a daily word game. More are planned.

**Still in progress:** four-player tables on screen (the rules engine already supports them), facial reactions, better hands, and Android and iOS builds. The [roadmap](ROADMAP.md) marks what is finished, partial and not started.

## Play and deploy

**Play now** — open [Çayxana.html](Çayxana.html) in a WebGL 2 browser. Everything needed to play against Rəşad is embedded. No server, account or installation is required. Use landscape for the widest view.

**Play a friend online (free, always on)** — the game and its rooms run on Cloudflare Workers with Durable Objects, on the free plan. Deploy it once:

```sh
npx wrangler login      # once: opens Cloudflare in your browser, click Allow
npm run deploy          # builds, then uploads the game and the room server
```

Wrangler prints the address, for example `https://cayxana-domino.<your-subdomain>.workers.dev`. Send that link to friends. Each player presses the globe button. One creates an invite and the others enter its five-letter code. A reload or a dropped connection rejoins the same seat. Redeploy after every change with `npm run deploy`.

Free-plan limits at the time of writing: 100,000 Durable Object requests a day. Incoming WebSocket messages count 20 to a request and outgoing messages are free. A full match uses fewer than 10 requests. If a limit is reached, new actions fail until 00:00 UTC. Check Cloudflare's current pricing page before relying on these numbers.

**Local testing** — `npm run server` runs the same rooms on http://localhost:8787 with Node. `npm run cloud` runs the real Worker locally on http://localhost:8788. Neither needs an account.

**Continue development** — start with [AGENTS.md](AGENTS.md), the [development checklist](ROADMAP.md) and the [verified baseline](review/VERIFICATION.md). Keep the whole folder together. The source is editable and the included HTML is a generated copy.

## Brief for the next AI

> Review this project before editing. Check each ROADMAP.md item against the actual source and tests. Tell me what is done, partial or missing. When asked to implement, begin with the first unfinished foundation task unless I specify another priority. Preserve offline play, the Azerbaijani tea house, realistic first-person presence and strong tile slams. Rebuild, test, document evidence and leave the remaining tasks unchecked. Tell me what you could not verify.

The intended release is a downloadable game for Google Play and the Apple App Store. This folder currently contains a browser game with a local bot and two-player online rooms by invite code. Native projects, public matchmaking, account storage and store submissions remain future work. The planning target is 10,000 installs and a peak of 1,000 online players. No server capacity has been measured.

## Requested upgrades

Most of these are future tasks. The current build has a 3D duel against Rəşad at Easy, Medium or Hard. The four-seat rules exist in the engine but not on screen yet. You can already drink your tea. See [the checklist](ROADMAP.md) for individual tests and completion status.

| Feature | Intended experience |
| --- | --- |
| Tea and room | Tap your armudu glass to pick it up, sip and put it down. See the tea level change and hear the glass touch the saucer. |
| Four players | Keep the duel and add a four-seat table with bots or online players. The proposed first variant pairs opposite seats in 2v2 teams. |
| Clean 2D view | Switch between an uncluttered overhead board and the seated 3D view during the same match. |
| Bot difficulty | Choose Easy, Medium or Hard for each computer opponent. Vary strategy and playing style while keeping hidden hands private. |

## Controls and game rules

- Select a matching tile or drag it toward an open end. If both ends are distinct and legal, choose a side. Draw when blocked and pass once the pile is empty.
- The 2D/3D button switches between the seated 3D table and a clean top-down 2D table in the same match. The choice is saved on the device.
- Press Space or scroll to lean in and back. The speaker opens sound settings with separate switches for all sound, effects and tea house ambience, saved on the device. Audio starts after a pointer press. The level beside Rəşad's score picks Easy, Medium or Hard. The help button shows rules and can reset the match.
- Each player starts with seven tiles from a double-six set. The holder of the highest double opens round one, then the opening player alternates every round. The interface is in Azerbaijani.
- Empty your hand to score the remaining opponent pips. Two passes end a blocked round. The lower pip count scores the difference. Ties score zero. First to 50 wins. Reloading clears the current match.

## Rebuild from source

Use a recent Node.js release with npm. The baseline used Node 26.13.1 and npm 11.20.0. In a terminal inside the extracted project folder, run the following commands.

```sh
npm ci
npm run build
npm test
```

The first install usually needs internet access. Dependencies are pinned by package-lock.json. Open the newly generated Çayxana.html and refresh after each build. Keep the accented filename intact. Opening index.html directly only loads the template. If the game is blank, check browser WebGL 2 support and look for a console error.

### Browser checks

Install Google Chrome locally for the Playwright tests. The dependency playwright-core does not bundle Chrome. Run these commands from the same directory.

```sh
npm run browser
node interaction.mjs
```

| Check | What it verifies | Limits |
| --- | --- | --- |
| npm test | sim.mjs runs 3,000 randomized rounds. match.test.mjs tests the engine's rules, scoring, revisions, replay, four seats, bot fairness and the client scene. server.test.mjs drives the room server with two WebSocket clients | No graphics |
| npm run levels | levels.mjs plays every pair of bot levels over 500 seeded deals with seats swapped, for the duel and 2v2. Reports win rates, points, illegal moves and decision times | About two minutes. Pass a smaller number for a quick run |
| npm run browser | Rebuilds, captures desktop and phone-sized views with test.mjs, then exercises 20 matches at each level through rounds.mjs and rounds.js | Timers are accelerated. The player picks a legal tile programmatically. The probe has no worker, so Hard runs on the main thread |
| SERVER_URL=http://127.0.0.1:8788 node --test server.test.mjs | The server tests against the Worker under npm run cloud | Local workerd runtime, not Cloudflare's network |
| npm run online | Starts a server (or uses SERVER_URL), then two isolated Chrome clients create and join a room, play by mouse, drop and restore a connection, reload, and compare what both received | Same machine and localhost only. No real network conditions |
| node flat2d.mjs | Plays the 2D table by tapping on desktop and phone sizes, toggles views mid-match, captures a mid-slam frame | Software graphics |
| node mobile.mjs | Phone-sized 3D captures with touch emulation and a tap-target size check | Emulation, not a device |
| node audio.mjs | Checks the mixer gains, saved sound settings, suspend and resume, the opponent picker and Hard decisions from the worker in the shipped HTML | Reads gain values. It does not listen to the output |
| node interaction.mjs | Uses a real mouse gesture in Chrome and presses Space. Asserts a playable target exists and checks for page errors | Assumes a 1280 × 800 viewport and the current rack coordinates. Inspect the printed turns and screenshots |

The tests write view.jpg, phone.jpg, lean.jpg, levels.jpg and probe.html in the root. The review/ folder keeps the original references separate. Never ship probe.html as the game. It exposes test-only state. A simulated viewport does not establish phone compatibility.

## How it was built

The first prototype used a background panorama. This edition builds the room and the opponent in 3D. The live scene uses Three.js, JavaScript modules, browser pointer events and Web Audio. esbuild turns the project into a single offline file.

| Source | Responsibilities and entry points |
| --- | --- |
| index.html | HUD, buttons, dialogs and responsive styles. Preserve the GAME script placeholder for build.mjs |
| build.mjs | Bundles bot-worker.mjs as text, then main.js. Also copies the result to dist/index.html for the Worker. with the GLB as bytes and JPGs as data URLs. Inserts the result into the template and appends the Three.js license |
| match.mjs | The match engine. createMatch(), apply(state, action) and view(state, seat) handle turns, draws, passes, scoring, rounds and the match for two seats or four in 2v2. Plain JSON state, tile IDs 0–27, seeded shuffles and a revision number. No DOM, Three.js or timers |
| room.mjs | One duel room as plain JSON: seat tokens, guest names, the server-side deal, validation through match.mjs, per-seat snapshots, action IDs and revisions. Shared by both servers |
| worker.mjs and wrangler.jsonc | Cloudflare Worker. Serves dist/ as static files. Each invite code is a SQLite-backed Durable Object holding its room, with WebSocket hibernation and a one-day idle alarm |
| server.mjs | The same rooms and URLs on Node with ws, for local and LAN tests. Also serves the built HTML at / |
| flat.mjs | The 2D table: snake layout, SVG tiles, slam and deal motion, tap, drag and keyboard. Reads the same state as the 3D scene |
| table.mjs | reconcile() keeps the scene's face-down placeholders in step with the views a client receives, so the client never needs hidden tiles |
| bots.mjs and bot-worker.mjs | decide(view, level) for Easy, Medium and Hard. Bots read only a seat's view. Hard samples hidden hands from public information and plays rounds out. The worker runs it off the animation thread |
| rules.mjs | The 28 canonical tile arrays, seeded random numbers, shuffle, legal ends, oriented placement and the Medium move selection |
| main.js | Renderer, camera, procedural felt and wood, tea, tile meshes, score display, input, audio mixer and room ambience, animation loop. It sends actions to match.mjs and animates the results |
| people.js | furnish() creates the room, scan-based head, sweater, player legs, two pairs of hands, lighting and furniture. Its returned update function runs each frame |
| package.json and package-lock.json | Commands and reproducible dependency versions. node_modules is intentionally excluded |

### Trace one move

1. createMatch() deals. start() copies the engine state into the scene and animates the deal. hit() raycasts the rack. options() returns legal ends, where 0 is the start and 1 the end. move() sends the play to the engine through act(), which rejects illegal, out-of-turn and stale actions.
2. The engine stores board tiles as { id, v } with v the board-facing numbers. sync() turns IDs back into the canonical tile arrays, because the pieces map and several includes() checks rely on array identity.
3. path() folds long boards into rows. layout() sets destinations with place(). tick() interpolates the transforms. carry() drives the moving tile and passes its target, side, reach and grip to the character update. slam() schedules impact audio and camera shake.
4. next() takes the engine's turn or calls finish() with the engine's result. bot() asks decide() for Rəşad's action at the chosen level, in the worker for Hard. The bot receives only view(): its hand, the public board, counts, the stock size and each seat's pass evidence.
5. Rendering and turn progression use separate clocks. Each accepted action produces a view, and deliver() queues the views. show() animates one confirmed event at a time and settle() moves on. Offline, send() applies actions to the local engine. Online, it sends them to server.mjs and waits for the server's view. A resync after a reconnect skips any queued animation. Turn deadlines are not implemented yet.

### Known limits

The arm solver and fingers follow procedural targets. Occasional tile and sleeve intersections are possible. The head scan has animated gaze and blinking but lacks selectable facial expressions. All audio is synthesized, including the new room bed, which has not yet been judged by ear. Master mute silences scheduled sounds at once. Current optimizations include merged static furniture and a 1.7 pixel-ratio cap. Profile on devices before claiming a frame rate.

## Licence

The code is released under the [MIT licence](LICENSE). It does not cover the third-party material below, which keeps its own terms:

- The head scan and its maps (LeePerrySmith.glb, Map-COL.jpg and Infinite-Level_02_Tangent_SmoothUV.jpg) are under [CC BY 3.0](LeePerrySmith_License.txt) and need attribution.
- cafe.mp3 is based on a public domain recording.
- Three.js has its own [MIT licence](Three-LICENSE.txt).

Çayxana.html is a build that contains all of these, so keep the credits if you share it.

## Assets and attribution

Keep LeePerrySmith.glb, Map-COL.jpg, Infinite-Level_02_Tangent_SmoothUV.jpg and carpet.jpg beside people.js. Its scan reader expects this particular GLB layout. A replacement face rig will need a compatible import path. cafe.mp3 is "Restaurant ambience" by stephan (pdsounds.org, public domain, via [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:Restaurant_ambience.ogg)), converted to mono with its loop seam crossfaded. Preserve [the scan license](LeePerrySmith_License.txt), [Three.js license](Three-LICENSE.txt) and in-game credits.


The character adapts Infinite, 3D Head Scan by Lee Perry-Smith / Infinite Realities, based on www.triplegangers.com, under Creative Commons Attribution 3.0 Unported. Geometry and texture maps from the Three.js examples. The scan was fitted to a procedural body, given a modified neck and scalp, facial hair shading, eyes and cap, and animated. See LeePerrySmith_License.txt.

https://github.com/mrdoob/three.js/tree/dev/examples/models/gltf/LeePerrySmith

https://creativecommons.org/licenses/by/3.0/

Three.js is distributed under the MIT license, included in the HTML build.

The carpet texture in carpet.jpg was created using the built-in imagegen tool with this prompt.

A single richly detailed flat seamless-looking textile material texture map for a 3D game, 2:1 landscape ratio. One antique Azerbaijani Quba wool carpet laid horizontally. Large stepped octagonal medallions on dark brick red madder ground with midnight indigo and ivory intricate geometric floral buta motifs, traditional intricate thin multiple borders, visible realistic worn fine wool pile texture. Orthographic, absolutely edge to edge, no floor or background, even flat lighting, no perspective, no shadows, no fringe, no objects or text.
