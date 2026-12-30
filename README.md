# Scarlet Deluge

A fast, modern bullet-hell shoot 'em up for the browser, built with three.js. Inspired by Cave's shooters and by the Arrange mode of *Crimzon Clover*.

![Title screen](docs/title.jpg)

| The Drowned Capital | Leviathan |
|---|---|
| ![Level 1](docs/level1.jpg) | ![Leviathan, the level 1 boss](docs/leviathan.jpg) |
| **Crossing the coast** | **Ammit** |
| ![The flight from level 1 to level 2](docs/crossing.jpg) | ![Ammit, the level 2 midboss](docs/ammit.jpg) |
| **Behemoth** | **Ultimate Mayhem** |
| ![Behemoth, the level 2 boss](docs/behemoth.jpg) | ![Ultimate Mayhem](docs/ultimate.jpg) |
| **Over the Ark** | **The Ark's bridge** |
| ![Water tanks on the Ark, level 3](docs/ark.jpg) | ![The shielded bridge of the Ark](docs/bridge.jpg) |
| **Ziz** | |
| ![Ziz, the level 3 boss](docs/ziz.jpg) | |

## Run it

There is no build step. Serve the folder with any web server (MAMP, GitHub Pages) and open it, or run:

    node tools/serve.mjs

and go to http://localhost:8123.

## Cheat code: pick a level

On the **title screen**, enter the code for your device:

| Device | Code |
|---|---|
| Keyboard | Type `NEPTUNE` |
| Touch | Tap the logo 7 times |
| Controller | Up Up Down Down Left Right Left Right |

A level picker opens. Start at the beginning of any level, or go straight to its boss. It uses the mode chosen on the title screen and gives you upgrades that fit the starting point. Scores from these runs are not saved.

## The journey

1. **The Drowned Capital.** The sea has taken the city, and something is draining it. Fly in over the rooftops to Leviathan.
2. **The Dry Sea.** Leviathan was only the drain. Follow its pipes west over the coast, into a desert that used to be an ocean, to Behemoth, which is holding all that water.
3. **The High Dark.** Half the sea is still missing, and one last pipe goes straight up. Climb through the clouds into orbit, where shots bounce off the walls and gravity bends them. Then knock out the engines of the Ark, the ship that drank the sea, and strip it from stern to bow: water tanks that blow up in chains, hangars, missile silos, gun batteries and a bridge that stays shielded until its four generators are gone. Ziz, the bird that covers the sun, is waiting at the far end.

The levels follow on from each other in one run, and your upgrades come with you.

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
- **Power bar:** kills and green capsules fill one bar, lighting BOMB, SHOT, LOCK, WING, SHIELD and finally MAYHEM. One button, Bank, spends whatever is lit: press early for an instant bomb, wait for upgrades or Mayhem. Anything beyond the slot's cost is kept. Kills and gold from a bomb give score but do not charge the bar, and each Mayhem makes the bar a little slower to fill.
- **Mayhem:** maximum firepower, an automatic missile storm, extra enemies, and kills turn bullets into gold. It opens a second bar; fill it for Ultimate Mayhem, which adds giant lasers and invincibility.
- **Quality:** Auto picks low, medium, high or ultra for the device, then adjusts resolution and effects to hold frame rate.

## Code map

- `src/core`: input, audio (all sound and music is synthesised), quality, saves
- `src/render`: post-processing, stage scenery (`stage.js` city, `desert.js` desert, `space.js` orbit, `ark.js` the giant ship), procedural models (`models.js`, `models2.js`, `models3.js`), sprites, GPU particles
- `src/game`: player, enemies, bullets, `campaign.js` (level order and the flight between levels), and one script per level: `level1.js`, `level2.js` and `level3.js`, with enemies in `enemies.js`, `enemies2.js` and `enemies3.js`
- `src/ui`: HUD and menus
- `tools/bot.js`: autopilot for balance testing, see the comment at the top
- `tools/makefont.mjs`: draws the game's own pixel-style font, `fonts/deluge-arcade.ttf`
- `vendor/three.bundle.js`: three.js r188 (MIT) plus two geometry helpers. Chakra Petch is under the SIL Open Font License.
