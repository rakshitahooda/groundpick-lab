# GroundPick Lab

[![Checks](https://github.com/rakshitahooda/groundpick-lab/actions/workflows/checks.yml/badge.svg?branch=main)](https://github.com/rakshitahooda/groundpick-lab/actions/workflows/checks.yml)

GroundPick Lab is an original, offline-first object-picking simulator inspired by language-grounding challenges in robotics. Explore a small synthetic scene, select the object named by an instruction, inspect a transparent baseline prediction, add a phrase-to-object correction for the current browser session, and compare two policies on a fixed synthetic benchmark.

## Run locally on Windows

The app has no package-install step and needs no model download. It uses browser JavaScript modules, so serve the folder over localhost rather than opening `index.html` directly.

1. Extract the ZIP.
2. Open PowerShell in the extracted `groundpick-lab` folder.
3. Start the local server:

   ```powershell
   py -m http.server 8000 --bind 127.0.0.1
   ```

   If `py` is not installed but Python is, use `python -m http.server 8000 --bind 127.0.0.1`.
4. Open [http://localhost:8000](http://localhost:8000) in your browser. Keep the PowerShell window open while using the demo; press Ctrl+C there to stop it.

The server binds only to your own computer. This localhost address works on the computer running the server, not on another person's device or from Wabi's computer.

## Run locally on macOS or Linux

The same localhost rule applies: serve the folder with Python 3 and open the local address in a browser on this computer.

```bash
cd groundpick-lab
python3 -m http.server 8000 --bind 127.0.0.1
```

Then open http://localhost:8000 in your browser. Leave the terminal open while using the demo; press Ctrl+C there to stop it. The command is the same on macOS and Linux; if `python3` is missing, install Python 3 from python.org or your package manager first.

## Use the demo

Click an object to select it, then choose **Check my pick** for feedback or **Ask the baseline** to inspect the rule-based prediction. If the baseline misses a phrase, add a correction in the panel and rerun the benchmark.

## How it works

- **Baseline:** matches canonical object labels in the instruction and ignores negated mentions.
- **GroundPick:** uses those labels plus a small, explicit synonym table (`engine.mjs`). Its rules and selected phrase are visible; it is not a trained language model.
- **Human correction:** adds a phrase-to-object mapping in memory for the current browser session. It is a toy correction loop, not DAgger training or persistent learning.
- **Benchmark:** 16 hand-written target/distractor scenarios. The included Node tests verify the fixed results (8/16 baseline and 16/16 with the supplied synonym table). Those numbers describe only this synthetic rule test, not physical robot success, visual recognition, or generalization.

## Check the logic

With Node.js installed, run this in PowerShell from the project folder:

```powershell
node --test engine.test.mjs
```

On macOS or Linux the command is identical:

```bash
node --test engine.test.mjs
```

## Scope and next step

The scene illustrations and labels are synthetic. There is no camera, detector, robot arm, grasp planner, collected dataset, real-world trial, or learned model. A responsible next iteration would connect an actual perception model and robot/simulator, collect held-out scenes, log failure categories, and report independent trial counts before making performance claims.

## Files

- `index.html` - demo interface.
- `app.mjs` - browser entry point.
- `engine.mjs` - rule engine and the small explicit synonym table.
- `engine.test.mjs` - Node tests for the engine and benchmark.
- `styles.css` - page styles.

## License

This project is released under the MIT License. See [LICENSE](LICENSE) for details.
