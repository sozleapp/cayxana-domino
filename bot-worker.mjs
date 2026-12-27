// Runs bot decisions (Hard search) off the animation thread.
import { decide } from "./bots.mjs";
onmessage = ({ data: { view, level, seed } }) =>
  postMessage({ rev: view.rev, action: decide(view, level, { seed, budget: 400 }) });
