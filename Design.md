# Penalty Shooter Design

This puts the rules in `Concept.md` on screen. All numbers are for a **1280 x 720 screen**, and positions are `x, y` in px from the top left.

## 1. Screen size

- Base screen: 1280 x 720 (16:9)
- The whole screen scales evenly to fit the window. It never scrolls.
- **Wide windows** (computers, phones held sideways) use the 1280 x 720 layout. Buttons are 72px high on the base screen, so on a small window they get smaller.
- **Tall windows** (phones held upright) use a 720 x 1280 layout. The stadium is the same 1280 x 720 picture, scaled to 0.9 and centered, so the fans at the sides are cut off. The two fan groups sit above the goal. The scoreboard is at the top and all buttons are at the bottom, 100px high (about 52px on a 390px wide phone).
- Turning the phone changes only the layout, not the match.

## 2. Colors (HEX)

| Used for | Color |
|---|---|
| P1 Messi (sky blue) | `#38BDF8` |
| P2 Arsenal (red) | `#EF0107` |
| Gold (scoreboard border, Confirm button) | `#FBBF24` |
| Light gold (score numbers) | `#FDE68A` |
| Dark gold (button shadow) | `#B45309` |
| Scoreboard and panel background (navy) | `#0F172A` |
| White text, goal, pitch lines | `#FFFFFF` |
| Sky top / bottom | `#7DD3FC` / `#E0F2FE` |
| Grass light / dark stripe | `#4ADE80` / `#22C55E` |
| GOAL / SAVE text | `#FBBF24` / `#FFFFFF` |

Text color: `#0F172A` on sky blue and gold buttons, `#FFFFFF` on red and navy.

## 3. Daytime stadium (drawn with code)

`stadium_bg.jpg` is a night picture, so it is not used.

| Part | Position and size |
|---|---|
| Sky | y 0-340 |
| Grass | y 340-720, 38px horizontal stripes in two colors |
| Goal | `goal.png` at x 242, y 126, 796px wide. The 6 zones (x 280-1000, y 150-390) sit inside the posts. |
| Goal line | y 390, 4px thick |
| Ball | center 640, 600 / 48px across |

## 4. The 6 goal zones

Each zone is **240 x 120px**.

| | Left (x 280-520) | Center (x 520-760) | Right (x 760-1000) |
|---|---|---|---|
| Top (y 150-270) | 1 | 2 | 3 |
| Bottom (y 270-390) | 4 | 5 | 6 |

## 5. Scoreboard

- Position: x 240, y 6 / size 800 x 96
- Background `#0F172A`, 4px `#FBBF24` border, 16px corners
- Left: `P1 MESSI` (`#38BDF8` band) and score
- Center: `Round 1/5` (`Extra 1` in extra rounds)
- Right: score and `P2 ARSENAL` (`#EF0107` band)
- Score numbers 48px, names 24px
- 5 kick dots under each name (14px across, gold for a goal, gray `#475569` for a miss)

## 6. The 3 screen steps for 2 players

`(1) Kicker aims -> (2) Hand over -> (3) Goalkeeper picks` -> shot result -> swap roles and go to (1)

### (1) Kicker aims

| Item | x, y | Size |
|---|---|---|
| Guide text "P1, take aim" | centered, 114 | 24px text |
| Left panel | 24, 432 | 320 x 272 |
| 3 start position buttons (Left/Center/Right) | 36, 444 | 92 x 72 each, 10 gap |
| 3 direction buttons | 36, 532 | 92 x 72 each, 10 gap |
| 2 height buttons (High/Low) | 36, 620 | 143 x 72 each, 10 gap |
| Right panel | 936, 512 | 320 x 192 |
| Fire Shot button (on/off) | 948, 524 | 296 x 72 |
| Confirm button | 948, 608 | 296 x 84 |

- Show an aim line (dashed `#FBBF24`, 5px) to the zone for the chosen direction and height.
- Confirm turns on only after both direction and height are chosen.
- Once Fire Shot is used, its button is gray and cannot be pressed.
- Kicker picture: 300px high, feet at y 700, center x: left 480 / center 540 / right 780
- Start position only changes how it looks. Direction and height decide the zone.

### (2) Hand over (cover screen)

- Cover the whole screen with **100% solid** `#0F172A` (nothing shows through).
- Big text: "Pass to P2" / centered, y 260 / 56px
- Small text: "Kicker, look away for a moment" / y 340 / 24px
- "Goalkeeper ready" button: x 440, y 440 / 400 x 96 / goalkeeper's color
- It never moves on by itself. The button must be pressed.

### (3) Goalkeeper picks

- **Hide everything** about the aim: aim line, aim buttons and whether Fire Shot is used.
- The kicker picture is always in the center (x 540), whatever the start position was.
- Guide text "P2, pick where to save" / centered, y 114 / 24px
- Split the goal into 6 zones with white dashed lines. Each whole zone (240 x 120) is a button.
- The zone under the mouse is tinted with the goalkeeper's color at 35% opacity.
- One click decides.
- Goalkeeper: `gk_center.png`, 200px high, center x 640, feet at y 390

- "Mind Reading" button: x 948, y 620 / 296 x 72, on a navy panel. Gray once used.
- Above the button, in 18px white text: "Marks one box in red. 65% chance it is the kicker's box. Once per match."
- Pressing it gives one zone a solid 8px `#EF0107` outline (right 65% of the time). The button then says "65% sure: red box".

### First page and CPU waiting screen

- **Background music** (`assets/bgm.m4a`, about 3 minutes, looped): starts on the first page and plays through the match. It stops on the end-of-match screen and starts again from the top after "Play again". A 🔊/🔇 button (88 x 72, top right; under the scoreboard on the upright screen) turns it off and on. It is hidden during the intro video. The button turns the sound effects off too.
- **Sound effects** (`assets/sfx_fire.m4a`, `sfx_net.m4a`, `sfx_crowd.m4a`), at half volume so they sit under the music like in the intro video:
  - Fire Shot kicked: a 2-second fire whoosh that follows the ball.
  - Goal: the net ripples as the ball arrives.
  - Goal or save: the crowd cheers (from the intro clip's crowd).

- **Intro video** (`assets/intro.mp4`, 13.5 seconds, 720p): shows on a black cover when the page opens, before the first page. A gold "Tap to start" button starts it with sound, because browsers block sound until a tap. A "Skip" button sits in the bottom right. When the video ends or is skipped, the first page appears. "Play again" goes to the first page, without the intro.

- **First page:** solid navy cover with "PENALTY SHOOTER" and "How many players?". Two big buttons: **1P** (sky blue, "vs CPU") and **2P** (red, "two friends"). Side by side on the wide screen, one above the other on the upright screen.
- **CPU waiting screen:** solid navy cover with "CPU is choosing." (56px), "Please wait a moment." (24px) and a spinning ring. It shows while the CPU picks its kick.
- In 1P mode the scoreboard and result card say "CPU ARSENAL". "Play again" goes back to the first page.

## 7. Shot result

| Step | Time | What happens |
|---|---|---|
| Kick | 0.3s | Swap the `ready` picture for the `kick` picture |
| Slow-motion ball camera | 2.6s (Fire Shot 2.0s) | The ball flies in a curve. The camera zooms to 1.8x, follows it and looks from the side. Black bars show at top and bottom. |
| Result text | 0.7s | "GOAL!" or "SAVE!" 96px, y 440 |
| Celebration | until "Next" | Goal: kicker `win` picture, confetti, screen shake (`gk_burnt` after a Fire Shot). Save: keeper `gk_win`, kicker `lose` picture. |

- Manual aim: drag the arrow tip (72px handle) anywhere in the goal. The zone under the tip counts.
- The ball uses `ball.png`, or `ball_fire.png` when Fire Shot is on. The goalkeeper screen always shows the normal ball.
- If the zone was right but a Fire Shot still goes in, show "Fire Shot broke through!"
- "Next" button: x 490, y 620 / 300 x 80
- Fans: 240px wide, standing on the goal line. Argentina (P1) at x 1, Arsenal (P2) at x 1039. They shout before a kick. After it, a group shouts and jumps if its player scored or the other player missed, and is sad otherwise.

## 8. End of match

- **Winner video** first (`assets/win_p1.mp4` when P1 wins, `assets/win_p2.mp4` when P2 or the CPU wins, 4 seconds each): the winner lifts the trophy on a black cover, like the intro. The background music pauses, and the video is silent if the sound is turned off. A "Skip" button sits in the bottom right. When the video ends or is skipped, the result card below appears.

- Result card in the middle: x 320, y 140 / 640 x 420 / navy background, gold border
- Shows: winner, final score, both players' kick dots, "Beat my record!"
- "Save picture" button: x 340, y 600 / 290 x 80
- "Play again" button: x 650, y 600 / 290 x 80
- The saved picture has the score and result card, and no real names.

## 9. Pictures used

| File | Used for |
|---|---|
| `assets/p1_ready.png`, `assets/p1_kick.png` | P1 kicker |
| `assets/p2_ready.png`, `assets/p2_kick.png` | P2 kicker |
| `assets/gk_center.png`, `assets/gk_left.png`, `assets/gk_right.png` | Goalkeeper (both players) |
| `assets/p1_win.png`, `p1_lose.png`, `p2_win.png`, `p2_lose.png`, `gk_win.png`, `gk_burnt.png` | Celebration |
| `assets/ball.png`, `assets/ball_fire.png` | Ball and Fire Shot |
| `assets/fans_p1_happy.png`, `fans_p1_sad.png`, `fans_p2_happy.png`, `fans_p2_sad.png` | Fans beside the goal |
| `assets/goal.png` | Goal and net |
| `ref_ui.jpg` | Only a reference for scoreboard and button shapes |

`wall_stand.png`, `wall_jump.png` and `stadium_bg.jpg` are not used. Keep each picture's proportions and do not flip it (the shirt number would be backwards).
