# Binary Sniper

A standalone, zero-dependency 2D tactical range-finder game that visualizes **Binary Search & Bisection Bounds** in real time.

## Algorithm & Complexity

- **Core Algorithm:** Binary Search / Bisection Bounds (`Low`, `Mid`, `High` pointer narrowing)
- **Time Complexity:** $O(\log N)$ — each probe eliminates half of the remaining search space `[Low, High]`
- **Space Complexity:** $O(1)$ auxiliary state for pointer bounds (`Low`, `Mid`, `High`)
- **Ammo Budget:** $\lceil \log_2(N) \rceil$ probes (`7` for `1..100`, `10` for `1..1000`, `14` for `1..10000`)

## Features

- **Interactive 60fps Canvas Range-Finder:** Live `Low` / `Mid` / `High` bracket narrowing, shaded eliminated dead-zones, laser probe tracers, particle feedback, and floating telemetry popups.
- **Tactical HUD:** Real-time `LOW BOUND`, `MIDPOINT`, `HIGH BOUND`, `AMMO LEFT`, `SEARCH SPACE`, and `EFFICIENCY` score cards.
- **Difficulty Modes:** Switch between `1..100`, `1..1K`, and `1..10K` calibration rails.
- **Midpoint Assist & Solver:** Toggle `MID ASSIST`, snap to $\lfloor (Low + High) / 2 \rfloor$, `STEP` one optimal bisection at a time, or `AUTO-SOLVE`.
- **Synthesized Web Audio SFX:** Zero external audio assets — all clicks, probe lasers, telemetry tones, and victory chords are generated via the Web Audio API with a Mute toggle.

## Controls

- **Mouse / Touch:** Move or drag across the calibration rail to aim; click/release to fire.
- **UI Controls:** Use the coordinate number input, slider, and action buttons (`FIRE PROBE`, `SNAP MID`, `STEP`, `AUTO-SOLVE`, `RESET`).
- **Keyboard:**
  - `ArrowLeft` / `ArrowRight` — Fine aim adjustment (`Shift` + Arrow for coarse jump)
  - `M` — Snap aim to current Midpoint
  - `Enter` / `Space` — Fire probe
  - `R` — Reset mission

## How to Run Locally

Open `index.html` directly in any modern browser, or serve the folder with any static HTTP server:

```bash
npx serve .
```
