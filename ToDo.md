# Penalty Shooter To-Do

Rules are in `Concept.md`. Screen numbers and colors are in `Design.md`.

## Files

| File | Job |
|---|---|
| `index.html` | What is on the screen (scoreboard, buttons, goal, pictures) |
| `style.css` | Colors, positions, sizes, animations |
| `game.js` | Rules (turns, score, goal or save, screen changes) |

## Steps

Build **one at a time**. When it passes its check, tick it and move on.

- [ ] **1) v1 screen skeleton**
  - Build: the 3 files, the 1280 x 720 screen with scaling, scoreboard, 6 goal zones, aim buttons, Confirm button
  - No pictures yet, only colored boxes and text.
  - Check: opening `index.html` shows the screen, and buttons stay at least 52px high when the window shrinks.

- [ ] **2) 3-step 2-player screens**
  - Build: aim -> hand over -> goalkeeper pick -> result, 5-round score, early finish, extra rounds, Fire Shot (70%), end of match and play again
  - Check: two people can play a whole match. The goalkeeper screen shows no aim line or Fire Shot sign.

- [ ] **3) v2 graphics**
  - Build: daytime sky, stands, striped grass, goal, kicker and goalkeeper pictures, gold scoreboard
  - Check: colors and positions match `Design.md`, and no picture is stretched or flipped.

- [ ] **4) Camera effects**
  - Build: 1.15x zoom toward the goal on the kick (0.6s), screen shake on a goal (0.3s), ball flight and fire tail, "Save picture" on the result screen
  - The scoreboard and buttons do not zoom or shake.
  - Check: the screen returns to normal size afterward, and the saved picture opens.

- [ ] **5) GitHub deploy**
  - Build: commit and push, turn on GitHub Pages, add the game link and how to play to `README.md`
  - Before publishing: ask a teacher whether pictures that look like real players may be public, and check there are no real names, school or photos.
  - Check: the game link opens and a full match can be played.
