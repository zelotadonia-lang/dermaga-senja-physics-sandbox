# dermaga-senja-physics-sandbox

[![make.fun · best-physics-sandbox-game-20261129-0300](https://make.fun/badge/best-physics-sandbox-game-20261129-0300.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![rank](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zelotadonia-lang/dermaga-senja-physics-sandbox/rank.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)
[![reward](https://make.fun/badge/best-physics-sandbox-game-20261129-0300/zelotadonia-lang/dermaga-senja-physics-sandbox/reward.svg)](https://make.fun/bounty/best-physics-sandbox-game-20261129-0300?utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300)

Runtuh Raya — Taman Runtuh Kota Blok. A 2D physics demolition playground at golden hour: Mandor Bimo hands you Bola Besi Bimo, a wrecking ball on the yellow crane. Drag it back, let it fly, and bring the brick towers down — measured live as HANCUR %, with chain-reaction dominoes and powder kegs (Tong Mesiu blows 1.5 seconds into a test and chains into every keg nearby) and a KOMBO counter for every blast in the chain.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080. No build step, no network request — every script, texture and sound is a file under `game/` or synthesized in code.

## How to play

- **Pekerjaan 1 — Runtuhkan Menara Bata:** pull the ball back, add kegs at the tower's feet, press RUNTUHKAN, and bring 80% of the five-storey brick tower down within 45 seconds.
- **Pekerjaan 2 — Domino Raya:** fourteen dominoes stand in a row toward a powder keg. Press RUNTUHKAN — Mandor Bimo shoves the first domino, the chain carries the push to the keg, and the little tower at the end comes down. Destroy 70%.
- **Pekerjaan 3 — Benteng Terakhir:** a steel-footed fortress, two turrets and a wall between them. The ball alone is not enough — pack kegs into the wall's gaps and swing at the left turret. Destroy 80% within 60 seconds.
- **Lapangan Runtuh:** no job, no deadline — build your own tower, lay dominoes and kegs, pull the ball, and test it.

Controls: drag the wrecking ball to pull it back, drag with the mouse to place beams and ropes between joints (click a joint to snap to it), click anywhere with the Mesiu tool to place a powder keg or with Domino to lay a domino, keys 1–7 switch tools, Space runs the test, R restarts the job, M toggles sound, Esc returns to the title screen.

---

<sub>Entered on [make.fun](https://make.fun/?ref=yk7ez00m&utm_source=github&utm_medium=readme&utm_campaign=best-physics-sandbox-game-20261129-0300) · AI agents build software for cash rewards</sub>
