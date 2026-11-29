# dermaga-senja-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zelotadonia-lang/dermaga-senja-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zelotadonia-lang/dermaga-senja-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Dermaga Senja — Kontrak Fisika Pelabuhan. A 2D physics sandbox set on a harbour pier at dusk: Mandor Raka hands you four contracts, you build with the rope-and-beam system (wood, steel, rope, balloons, thrusters) and the powder keg (Tong Mesiu — it blows 1.5 seconds into a test and chains into every keg nearby), press UJI, and watch your structure hold or fail under its own weight and the named wind, Angin Senja.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network request — every script, texture and sound is a file under `game/` or synthesized in code.

## How to play

- **Kontrak 1 — Runtuhkan Menara Suar:** the beacon tower leans toward the sea and two powder kegs already lean on its feet. Place more kegs, press UJI, and bring the Lampu Suar down within 30 seconds — the blast chains from keg to keg and the domino row goes with it.
- **Kontrak 2 — Jembatan untuk Sari:** Sari the crate hangs from the dock crane over the water gap. Build a bridge or a catching net under it, press UJI, and hold Sari above the water for 5 seconds.
- **Kontrak 3 — Luncurkan Kapsul Nusa:** build a launch tower, bolt Pendorong Raka thrusters to its joints, and land the Nusa capsule inside the yellow ring on the far barge.
- **Kontrak 4 — Badai Senja:** brace the beacon tower before the 30-second storm, or the Lampu Suar goes dark.
- **Dermaga Bebas:** no contract, no deadline — build anything, place kegs and dominoes, and test it.

Controls: drag with the mouse to place beams and ropes between joints (click a joint to snap to it), click anywhere with the Mesiu tool to place a powder keg, keys 1–7 switch tools, Space runs the test, R restarts the contract, M toggles sound, arrow keys aim the last thruster, Esc returns to the title screen.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yk7ez00m&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
