# Scarlet Deluge

A fast, modern bullet-hell shoot 'em up for the browser, built with three.js. Inspired by Cave's shooters and by the Arrange mode of *Crimzon Clover*.

There is no build step. Serve the folder with any web server (MAMP, GitHub Pages) and open it, or run:

    node tools/serve.mjs

and go to http://localhost:8123.

## Controls

| | Keyboard | Controller | Touch |
|---|---|---|---|
| Move | Arrows / WASD | Stick / D-pad | Drag anywhere |
| Shot | J | A | Automatic |
| Focus (lock-on) | K | X / RB / RT | Button, or a second finger |
| Bank | L | B / Y / LB / LT | Button |
| Pause | Esc / P | Start | II |
| Fullscreen | F | Options | Corner icon (where the browser allows it) |

Auto-fire is off by default and can be turned on in Options.

Every run opens with a short tutorial. Hold Bank to skip it.

## Systems

- **Lock-on:** hold Focus to open a large circle that paints enemies (the guns stop meanwhile), release to launch one missile per lock. Each LOCK level gives more locks and a bigger, quicker circle. Volley size is the score multiplier.
- **Power bar:** kills and green capsules fill one bar, lighting BOMB, SHOT, LOCK, WING, SHIELD and finally MAYHEM. One button, Bank, spends whatever is lit: press early for an instant bomb, wait for upgrades or Mayhem. Anything beyond the slot's cost is kept.
- **Mayhem:** maximum firepower, an automatic missile storm, extra enemies, and kills turn bullets into gold. It opens a second bar; fill it for Ultimate Mayhem, which adds giant lasers and invincibility.
- **Quality:** Auto picks low, medium, high or ultra for the device, then adjusts resolution and effects to hold frame rate.

## Code map

- `src/core`: input, audio (all sound and music is synthesised), quality, saves
- `src/render`: post-processing, stage scenery, procedural ship models, sprites, GPU particles
- `src/game`: player, enemies, bullets, and `level1.js` with the whole stage script and both bosses
- `src/ui`: HUD and menus
- `tools/bot.js`: autopilot for balance testing, see the comment at the top
- `vendor/three.bundle.js`: three.js r188 (MIT) plus two geometry helpers. Fonts are under the SIL Open Font License.
