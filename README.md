# Sahara Switchback GP

[![make.fun](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/laithzz21/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/laithzz21/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

A complete top-down circuit racer that plays offline in a desktop browser
from static files. Three laps against seven rivals on two original circuits
(Sahara Switchback and Palm Coast Loop): drift the hairpins with Space, ride
a rival's slipstream, hit the glowing boost pads on corner exits, and keep
off the dust — it is slow. The HUD shows the lap counter, race position,
standings, a live minimap of the whole circuit and a big speed readout; the
chequered start/finish line counts every lap and decides the result.

Controls: W A S D or arrow keys drive, Space drifts, or hold the mouse
button to accelerate and steer toward the pointer. 1/2 pick the circuit on
the title screen, P pauses, R restarts, M mutes.

Play it by serving `game/` with any static file server and opening
`index.html`. Hand in with `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts`,
which copies `game/` and `screenshots/` to the output and writes
`dossier.json` there.
