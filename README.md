# Scarlet Deluge

A fast, modern bullet-hell shoot 'em up for the browser, built with three.js. Inspired by Cave's shooters and by the Arrange mode of *Crimzon Clover*.

There is no build step. Serve the folder with any web server (MAMP, GitHub Pages) and open it, or run:

    node tools/serve.mjs

and go to http://localhost:8123.

## Controls

| | Keyboard | Controller | Touch |
|---|---|---|---|
| Move | Arrows / WASD | Stick / D-pad | Drag anywhere |
| Shot | J / Z | A | Automatic |
| Focus (lock-on) | K / X / Shift | X / RB / RT | Button, or a second finger |
| Bank power-up | C | Y / LB | Button |
| Break | Space | LT | Button |
| Bomb | L / V | B | Button |
| Pause | Esc / P | Start | II |

Auto-fire is off by default and can be turned on in Options.

The first run opens with a short tutorial. Skip it with Bank or Bomb, or replay it from Options.

## Systems

- **Lock-on:** hold Focus to open a large circle that paints enemies (the guns stop meanwhile), release to launch one missile per lock. Each LOCK level gives more locks and a bigger, quicker circle. Volley size is the score multiplier.
- **Power meter:** green capsules move the cursor along SHOT, LOCK, WING, SHIELD, BOMB. Bank levels up the lit slot.
- **Break:** fill the gauge for a powered-up state that turns bullets into gold. Refill it during Break for Double Break.
- **Quality:** Auto picks low, medium, high or ultra for the device, then adjusts resolution and effects to hold frame rate.

## Code map

- `src/core`: input, audio (all sound and music is synthesised), quality, saves
- `src/render`: post-processing, stage scenery, procedural ship models, sprites, GPU particles
- `src/game`: player, enemies, bullets, and `level1.js` with the whole stage script and both bosses
- `src/ui`: HUD and menus
- `tools/bot.js`: autopilot for balance testing, see the comment at the top
- `vendor/three.bundle.js`: three.js r188 (MIT) plus two geometry helpers. Fonts are under the SIL Open Font License.
