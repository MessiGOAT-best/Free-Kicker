'use strict';

const ROUNDS = 5;
const FIRE_GOAL_CHANCE = 0.7; // when the goalkeeper picks the right zone
const MIND_RIGHT_CHANCE = 0.65; // Mind Reading marks the real zone
const CPU_THINK_MS = [1500, 2500]; // how long the CPU "chooses" a kick
const PLAYERS = [
  { id: 'p1', label: 'P1', name: 'MESSI', color: '#38BDF8', text: '#0F172A' },
  { id: 'p2', label: 'P2', name: 'ARSENAL', color: '#EF0107', text: '#FFFFFF' },
];
const KICKER_X = [480, 540, 780]; // left, center, right start
const BALL_START = { x: 640, y: 600 };
const ARROW_REST = { x: 640, y: 480 }; // arrow tip before the kicker aims
const AIM_AREA = { left: 300, right: 980, top: 170, bottom: 370 }; // where the arrow tip can go

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
let game;
let musicOn = true; // the player can turn all sound (music and effects) off

// Music plays on every screen except the intro video and the end of the match
const musicTime = () => !['intro', 'win', 'end'].includes(stage.dataset.screen);

function updateMusic() {
  const bgm = $('#bgm');
  if (musicOn && musicTime()) bgm.play().catch(() => {}); // browsers may wait for a tap
  else bgm.pause();
  $('#mute').innerHTML = musicOn ? '&#128266;' : '&#128263;';
}

// ---------- Sound effects ----------
// Web Audio, so effects can overlap and their volume also works on iPhones.

const SFX_VOLUME = 0.5; // softer than the music, like in the intro video
const sfx = { ctx: null, gain: null, buffers: {} };

// Browsers allow sound only after a tap, so this runs on every tap
function initSound() {
  if (sfx.ctx) {
    if (sfx.ctx.state === 'suspended') sfx.ctx.resume();
    return;
  }
  const AudioContextClass = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextClass) return;
  sfx.ctx = new AudioContextClass();
  sfx.gain = sfx.ctx.createGain();
  sfx.gain.gain.value = SFX_VOLUME;
  sfx.gain.connect(sfx.ctx.destination);
  for (const name of ['fire', 'net', 'crowd']) {
    fetch(`assets/sfx_${name}.m4a`)
      .then((response) => response.arrayBuffer())
      .then((data) => sfx.ctx.decodeAudioData(data))
      .then((buffer) => { sfx.buffers[name] = buffer; })
      .catch(() => {}); // the game works without the sound
  }
}

function playSound(name) {
  if (!musicOn || !sfx.ctx || !sfx.buffers[name]) return;
  const source = sfx.ctx.createBufferSource();
  source.buffer = sfx.buffers[name];
  source.connect(sfx.gain);
  source.start();
}

// ---------- Rules ----------

// cpu: true when P2 is the computer
function newGame(cpu) {
  game = { cpu, kicks: [[], []], fireUsed: [false, false], mindUsed: [false, false], kicker: 0, shot: null, winner: null };
  startAim();
}

const isCpu = (player) => game.cpu && player === 1;
const labelOf = (player) => (isCpu(player) ? 'CPU' : PLAYERS[player].label);

const goals = (player) => game.kicks[player].filter(Boolean).length;

// Returns the winner's number, or null while the match goes on.
function findWinner() {
  const [a, b] = [goals(0), goals(1)];
  const [takenA, takenB] = [game.kicks[0].length, game.kicks[1].length];
  if (takenA <= ROUNDS && takenB <= ROUNDS) {
    // Early finish: the other player cannot catch up any more
    if (a > b + (ROUNDS - takenB)) return 0;
    if (b > a + (ROUNDS - takenA)) return 1;
    return null;
  }
  // Extra rounds: decided only after both players have kicked
  if (takenA === takenB && a !== b) return a > b ? 0 : 1;
  return null;
}

function isGoal(shot, keeperZone) {
  if (keeperZone !== shot.zone) return true;
  return shot.fire && Math.random() < FIRE_GOAL_CHANCE;
}

// The zone Mind Reading marks: the real one, or else one of the other 5
function readMind(zone) {
  if (Math.random() < MIND_RIGHT_CHANCE) return zone;
  return (zone + 1 + Math.floor(Math.random() * 5)) % 6;
}

const zoneCenter = (zone) => ({ x: 400 + (zone % 3) * 240, y: 210 + Math.floor(zone / 3) * 120 });
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

// ---------- Screens ----------

function show(screen, guide = '') {
  stage.dataset.screen = screen;
  $('#guide').textContent = guide;
}

function showStart() {
  cancelAnimationFrame(game && game.frame);
  $('#intro-video').pause();
  show('start');
  updateMusic();
}

// The intro video plays once, when the page opens
function playIntro() {
  const video = $('#intro-video');
  $('#intro').classList.add('playing');
  video.currentTime = 0;
  video.play().catch(showStart); // if it cannot play, go straight to the mode choice
}

function setTurnColors() {
  const kicker = PLAYERS[game.kicker];
  const keeper = PLAYERS[1 - game.kicker];
  stage.style.setProperty('--turn', kicker.color);
  stage.style.setProperty('--turn-text', kicker.text);
  stage.style.setProperty('--keeper', keeper.color);
  stage.style.setProperty('--keeper-text', keeper.text);
}

function setKicker(pose, x) {
  const kicker = $('#kicker');
  kicker.src = `assets/${PLAYERS[game.kicker].id}_${pose}.png`;
  kicker.style.left = `${x}px`;
}

function placeKeeper(src, className, x, y) {
  const keeper = $('#keeper');
  if (keeper.getAttribute('src') !== src) keeper.src = src;
  keeper.className = className;
  keeper.style.left = `${x}px`;
  keeper.style.top = `${y}px`;
}

const resetKeeper = () => placeKeeper('assets/gk_center.png', 'center', 640, 190);

// Where the keeper is at part t (0 to 1) of the dive to a zone
function diveKeeper(zone, t) {
  const column = zone % 3;
  const end = zoneCenter(zone);
  const from = { x: 640, y: 290 };
  placeKeeper(`assets/gk_${['left', 'center', 'right'][column]}.png`, column === 1 ? 'middle' : 'dive',
    from.x + (end.x - from.x) * t, from.y + (end.y - from.y) * t);
}

// Draws the ball with its real size in the middle of (x, y)
function setBall({ x, y }, size, fire = false, angle = 0) {
  Object.assign($('#ball').style, { left: `${x}px`, top: `${y}px`, transform: `rotate(${angle}deg)` });
  const img = $('#ball img');
  const src = fire ? 'assets/ball_fire.png' : 'assets/ball.png';
  if (img.getAttribute('src') !== src) img.src = src;
  // the fire picture has flames around the ball, so its ball is off center
  const [width, left, top] = fire ? [362 / 286, 196 / 286, 328 / 286] : [282 / 276, 141 / 276, 145 / 276];
  Object.assign(img.style, { width: `${size * width}px`, left: `${-size * left}px`, top: `${-size * top}px` });
}

// Each group of fans is 'happy' (shouting) or 'sad'. They jump only after a kick.
function setFans(moods, jump = false) {
  moods.forEach((mood, player) => {
    const fans = $(`#fans${player}`);
    fans.src = `assets/fans_${PLAYERS[player].id}_${mood}.png`;
    fans.classList.toggle('jump', jump && mood === 'happy');
  });
}

function startAim() {
  game.shot = { start: 1, direction: null, height: null, zone: null, target: null, fire: false };
  setTurnColors();
  resetCamera();
  $('#confetti').innerHTML = '';
  $('#kicker').classList.remove('party');
  setBall(BALL_START, 48);
  resetKeeper();
  setFans(['happy', 'happy']);
  updateAim();
  if (isCpu(game.kicker)) {
    show('wait');
    const current = game; // ignore the timer if a new match has started
    setTimeout(() => {
      if (game === current && stage.dataset.screen === 'wait') cpuKick();
    }, CPU_THINK_MS[0] + Math.random() * (CPU_THINK_MS[1] - CPU_THINK_MS[0]));
  } else {
    show('aim', `${labelOf(game.kicker)}, take aim (drag the arrow!)`);
  }
  updateScoreboard(); // after show(): the round number depends on the screen
}

function updateArrow(tip) {
  const angle = Math.atan2(tip.y - BALL_START.y, tip.x - BALL_START.x) * 180 / Math.PI + 90;
  const line = $('#aim-line line');
  line.setAttribute('x2', tip.x);
  line.setAttribute('y2', tip.y);
  $('#arrow-head').setAttribute('transform', `translate(${tip.x} ${tip.y}) rotate(${angle})`);
  $('#handle').setAttribute('cx', tip.x);
  $('#handle').setAttribute('cy', tip.y);
}

function updateAim() {
  const shot = game.shot;
  for (const row of document.querySelectorAll('.row')) {
    for (const button of row.children) {
      button.classList.toggle('selected', shot[row.dataset.group] === Number(button.dataset.value));
    }
  }
  const used = game.fireUsed[game.kicker];
  const fire = $('#fire');
  fire.disabled = used;
  fire.classList.toggle('selected', shot.fire);
  $('#fire span').textContent = used ? 'Fire Shot used' : `Fire Shot: ${shot.fire ? 'ON' : 'OFF'}`;

  const ready = shot.direction !== null && shot.height !== null;
  shot.zone = ready ? shot.height * 3 + shot.direction : null;
  $('#confirm').disabled = !ready;
  updateArrow(ready ? shot.target || zoneCenter(shot.zone) : ARROW_REST);
  setBall(BALL_START, shot.fire ? 60 : 48, shot.fire);
  setKicker('ready', KICKER_X[shot.start]);
}

// Manual aim: the kicker drags the arrow tip into the goal
function dragArrow(event) {
  const box = $('#pitch').getBoundingClientRect();
  const scale = box.width / 1280;
  const x = clamp((event.clientX - box.left) / scale, AIM_AREA.left, AIM_AREA.right);
  const y = clamp((event.clientY - box.top) / scale, AIM_AREA.top, AIM_AREA.bottom);
  game.shot.target = { x, y };
  game.shot.direction = clamp(Math.floor((x - 280) / 240), 0, 2);
  game.shot.height = y < 270 ? 0 : 1;
  updateAim();
}

function confirmAim() {
  if (stage.dataset.screen !== 'aim' || game.shot.zone === null) return;
  if (game.shot.fire) game.fireUsed[game.kicker] = true;
  // Wipe every trace of the aim before the goalkeeper looks
  for (const button of document.querySelectorAll('.row button, #fire')) button.classList.remove('selected');
  updateArrow(ARROW_REST);
  setBall(BALL_START, 48); // a normal ball, so the keeper cannot tell
  setKicker('ready', KICKER_X[1]);
  if (game.cpu) return cpuKeep(); // the CPU goalkeeper needs no hand over
  $('#handover-title').textContent = `Pass to ${labelOf(1 - game.kicker)}`;
  show('handover');
}

// hint is the marked zone, or null if Mind Reading is not used on this kick
function updateMind(hint) {
  [...$('#zones').children].forEach((button, zone) => button.classList.toggle('hint', zone === hint));
  const used = game.mindUsed[1 - game.kicker];
  $('#mind').disabled = used;
  $('#mind span').textContent = !used ? 'Mind Reading' : hint === null ? 'Mind Reading used' : '65% sure: red box';
}

function useMind() {
  const keeper = 1 - game.kicker;
  if (stage.dataset.screen !== 'keeper' || game.mindUsed[keeper]) return;
  game.mindUsed[keeper] = true;
  updateMind(readMind(game.shot.zone));
}

function showKeeperScreen() {
  updateMind(null); // clear the last red box
  show('keeper', `${labelOf(1 - game.kicker)}, pick where to save`);
}

// ---------- The CPU player ----------

// The CPU is the kicker: it picks a zone and a point inside it, and may use its Fire Shot
function cpuKick() {
  const shot = game.shot;
  shot.zone = Math.floor(Math.random() * 6);
  shot.direction = shot.zone % 3;
  shot.height = Math.floor(shot.zone / 3);
  shot.target = {
    x: clamp(280 + shot.direction * 240 + 20 + Math.random() * 200, AIM_AREA.left, AIM_AREA.right),
    y: (shot.height === 0 ? 175 : 275) + Math.random() * 90,
  };
  shot.start = Math.floor(Math.random() * 3);
  const late = game.kicks[1].length >= ROUNDS - 2; // use it before the match runs out
  shot.fire = !game.fireUsed[1] && Math.random() < (late ? 0.6 : 0.25);
  if (shot.fire) game.fireUsed[1] = true;
  setBall(BALL_START, 48); // the human goalkeeper must not see a Fire Shot coming
  setKicker('ready', KICKER_X[1]);
  showKeeperScreen();
}

// The CPU is the goalkeeper: it guesses a zone, or uses Mind Reading and follows the red box
function cpuKeep() {
  const keeper = 1 - game.kicker;
  let zone = Math.floor(Math.random() * 6);
  const late = game.kicks[game.kicker].length >= ROUNDS - 2;
  if (!game.mindUsed[keeper] && Math.random() < (late ? 0.6 : 0.25)) {
    game.mindUsed[keeper] = true;
    game.shot.cpuMind = true;
    zone = readMind(game.shot.zone);
  }
  show('keeper');
  shoot(zone);
}

// ---------- Slow-motion ball camera ----------

function resetCamera() {
  cancelAnimationFrame(game.frame);
  stage.classList.remove('cinema');
  $('#world').style.transform = '';
}

// Draws one moment of the flight, p goes from 0 (kick) to 1 (goal line)
function renderFlight(p, keeperZone) {
  const shot = game.shot;
  const target = shot.target || zoneCenter(shot.zone);
  const bend = { x: (BALL_START.x + target.x) / 2, y: Math.min(BALL_START.y, target.y) - 120 };
  const along = (a, b, c) => (1 - p) ** 2 * a + 2 * (1 - p) * p * b + p ** 2 * c;
  const ball = { x: along(BALL_START.x, bend.x, target.x), y: along(BALL_START.y, bend.y, target.y) };
  // flames point back along the path; a normal ball just spins
  const heading = Math.atan2((1 - p) * (bend.y - BALL_START.y) + p * (target.y - bend.y),
    (1 - p) * (bend.x - BALL_START.x) + p * (target.x - bend.x)) * 180 / Math.PI;
  const size = (shot.fire ? 60 : 48) - (shot.fire ? 20 : 16) * p;
  setBall(ball, size, shot.fire, shot.fire ? heading + 90 - 180 : p * 540);
  if (p > 0.35) diveKeeper(keeperZone, Math.min(1, (p - 0.35) / 0.55));

  // Camera: zoom in, follow the ball and look from the side
  const zoom = 1 + 0.8 * Math.min(1, p * 3);
  const side = [16, 10, -16][shot.direction] * Math.min(1, p * 2);
  $('#world').style.transform =
    `perspective(1600px) rotateY(${side}deg) scale(${zoom}) translate(${(640 - ball.x) * Math.min(1, p * 4)}px, ${(360 - ball.y) * Math.min(1, p * 4)}px)`;
}

function shoot(keeperZone) {
  if (stage.dataset.screen !== 'keeper') return;
  const shot = game.shot;
  const goal = isGoal(shot, keeperZone);
  const duration = shot.fire ? 2000 : 2600;
  $('#result-text').textContent = '';
  $('#result-note').textContent = '';
  $('#next').style.visibility = 'hidden';
  show('shot');
  setKicker('kick', KICKER_X[shot.start]);

  setTimeout(() => {
    if (shot.fire) playSound('fire');
    stage.classList.add('cinema');
    const begin = performance.now();
    const step = (now) => {
      const t = clamp((now - begin) / duration, 0, 1);
      renderFlight(t * t * (3 - 2 * t) * 0.6 + t * 0.4, keeperZone); // slowest near both ends
      if (t < 1) game.frame = requestAnimationFrame(step);
    };
    game.frame = requestAnimationFrame(step);
  }, 300);

  // Timers, not animation frames, decide the result
  setTimeout(() => {
    cancelAnimationFrame(game.frame);
    renderFlight(1, keeperZone);
    showResult(goal, shot.fire && keeperZone === shot.zone);
    if (goal) playSound('net');
    setTimeout(() => playSound('crowd'), 150); // the fans cheer a goal or a save
  }, 300 + duration);
  setTimeout(() => celebrate(goal), 300 + duration + 700);
}

function showResult(goal, brokeThrough) {
  game.kicks[game.kicker].push(goal);
  game.winner = findWinner();
  updateScoreboard();
  const text = $('#result-text');
  text.textContent = goal ? 'GOAL!' : 'SAVE!';
  text.classList.toggle('goal', goal);
  const notes = [];
  if (goal && brokeThrough) notes.push('Fire Shot broke through!');
  if (game.shot.cpuMind) notes.push('CPU used Mind Reading');
  $('#result-note').textContent = notes.join('\n');
}

function celebrate(goal) {
  const { x, y } = { x: parseFloat($('#ball').style.left), y: parseFloat($('#ball').style.top) };
  const fire = game.shot.fire;
  resetCamera();
  setBall({ x, y }, fire ? 40 : 32, fire);

  // The kicker and the keeper are different players, each with a happy and a sad picture
  setKicker(goal ? 'win' : 'lose', 300);
  // Fans are happy when their player scores or the other player misses
  setFans([0, 1].map((player) => ((player === game.kicker) === goal ? 'happy' : 'sad')), true);
  if (!goal) placeKeeper('assets/gk_win.png', 'stand party', 640, 165);
  else if (fire) placeKeeper('assets/gk_burnt.png', 'stand', 640, 165);
  if (goal) {
    $('#kicker').classList.add('party');
    throwConfetti();
    const shake = $('#shake');
    shake.classList.remove('shaking');
    void shake.offsetWidth; // restart the animation
    shake.classList.add('shaking');
  }
  $('#next').style.visibility = 'visible';
}

function throwConfetti() {
  const colors = ['#38BDF8', '#EF0107', '#FBBF24', '#FFFFFF'];
  $('#confetti').innerHTML = Array.from({ length: 90 }, (_, i) =>
    `<i style="left:${Math.random() * stage.offsetWidth}px;background:${colors[i % 4]};animation-duration:${1.5 + Math.random() * 1.5}s;animation-delay:${Math.random() * 0.6}s"></i>`
  ).join('');
}

function next() {
  if (stage.dataset.screen !== 'shot') return;
  if (game.winner !== null) return showWin();
  game.kicker = 1 - game.kicker;
  startAim();
}

// The scoreboard shows the current set of 5 kicks
function dotsFor(player) {
  const round = currentRound();
  const first = Math.floor((round - 1) / ROUNDS) * ROUNDS;
  return Array.from({ length: ROUNDS }, (_, i) => {
    const result = game.kicks[player][first + i];
    return `<i class="${result === undefined ? '' : result ? 'goal' : 'miss'}"></i>`;
  }).join('');
}

// Both players have the same number of kicks only between rounds
function currentRound() {
  const [a, b] = game.kicks.map((list) => list.length);
  const roundJustFinished = a === b && a > 0 && stage.dataset.screen === 'shot';
  return roundJustFinished ? a : Math.min(a, b) + 1;
}

function updateScoreboard() {
  const round = currentRound();
  $('#round').textContent = round <= ROUNDS ? `Round ${round}/${ROUNDS}` : `Extra ${round - ROUNDS}`;
  for (const player of [0, 1]) {
    $(`#name${player}`).textContent = `${labelOf(player)} ${PLAYERS[player].name}`;
    $(`#score${player}`).textContent = goals(player);
    $(`#dots${player}`).innerHTML = dotsFor(player);
  }
}

// ---------- End of match ----------

// All kicks, not only the last five
const allDots = (player) => game.kicks[player].map((goal) => `<i class="${goal ? 'goal' : 'miss'}"></i>`).join('');

const winnerText = () => `${labelOf(game.winner)} ${PLAYERS[game.winner].name} WINS!`;

// The winner lifts the trophy: Messi's video for P1, the Arsenal player's for P2 or the CPU
function showWin() {
  show('win');
  updateMusic(); // the music pauses during the video
  const video = $(`#win-p${game.winner + 1}`);
  for (const other of document.querySelectorAll('.win-video')) other.classList.toggle('playing', other === video);
  video.muted = !musicOn;
  video.currentTime = 0;
  video.play().catch(showEnd); // if it cannot play, go straight to the end card
}

function showEnd() {
  if (stage.dataset.screen === 'end') return; // the video can end and be skipped at once
  for (const video of document.querySelectorAll('.win-video')) video.pause();
  $('#winner').textContent = winnerText();
  $('#final-score').textContent = `${goals(0)} : ${goals(1)}`;
  show('end');
  $('#bgm').currentTime = 0; // the next match starts the song from the top
  updateMusic();
  for (const player of [0, 1]) {
    $(`#end-label${player}`).textContent = labelOf(player);
    $(`#end-dots${player}`).innerHTML = allDots(player);
  }
}

// Draws the result card. No images are drawn, so saving also works from a local file.
function resultPicture() {
  const canvas = document.createElement('canvas');
  canvas.width = 1280;
  canvas.height = 720;
  const ctx = canvas.getContext('2d');
  const write = (text, x, y, size, color) => {
    ctx.font = `900 ${size}px system-ui, sans-serif`;
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
  };
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#0F172A';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.strokeStyle = '#FBBF24';
  ctx.lineWidth = 8;
  ctx.strokeRect(40, 40, 1200, 640);
  write('PENALTY SHOOTER', 640, 110, 40, '#FFFFFF');
  write(winnerText(), 640, 200, 64, '#FBBF24');
  write(`${goals(0)} : ${goals(1)}`, 640, 330, 120, '#FDE68A');
  for (const player of [0, 1]) {
    const y = 450 + player * 60;
    const kicks = game.kicks[player];
    const gap = Math.min(44, 700 / kicks.length);
    write(labelOf(player), 640 - (kicks.length * gap) / 2 - 40, y, 32, PLAYERS[player].color);
    kicks.forEach((goal, i) => {
      ctx.beginPath();
      ctx.arc(640 - ((kicks.length - 1) * gap) / 2 + i * gap, y, Math.min(14, gap / 3), 0, Math.PI * 2);
      ctx.fillStyle = goal ? '#FBBF24' : '#475569';
      ctx.fill();
    });
  }
  write('Beat my record!', 640, 610, 48, '#FFFFFF');
  return canvas.toDataURL('image/png');
}

function savePicture() {
  const link = document.createElement('a');
  link.href = resultPicture();
  link.download = 'penalty-shooter-result.png';
  link.click();
}

// ---------- Setup ----------

function fitStage() {
  // A window taller than wide (a phone held upright) gets its own layout
  const portrait = window.innerHeight > window.innerWidth;
  const [width, height] = portrait ? [720, 1280] : [1280, 720];
  const scale = Math.min(window.innerWidth / width, window.innerHeight / height);
  stage.dataset.layout = portrait ? 'portrait' : 'landscape';
  stage.style.transform = `scale(${scale})`;
  $('#frame').style.width = `${width * scale}px`;
  $('#frame').style.height = `${height * scale}px`;
}

for (let zone = 0; zone < 6; zone++) {
  const button = document.createElement('button');
  button.setAttribute('aria-label', `Zone ${zone + 1}`);
  button.style.left = `${280 + (zone % 3) * 240}px`;
  button.style.top = `${150 + Math.floor(zone / 3) * 120}px`;
  button.addEventListener('click', () => shoot(zone));
  $('#zones').append(button);
}

for (const row of document.querySelectorAll('.row')) {
  for (const button of row.children) {
    button.addEventListener('click', () => {
      game.shot[row.dataset.group] = Number(button.dataset.value);
      game.shot.target = null; // buttons aim at the middle of a zone
      updateAim();
    });
  }
}
const handle = $('#handle');
handle.addEventListener('pointerdown', (event) => { handle.setPointerCapture(event.pointerId); event.preventDefault(); });
handle.addEventListener('pointermove', (event) => { if (handle.hasPointerCapture(event.pointerId)) dragArrow(event); });
$('#fire').addEventListener('click', () => { game.shot.fire = !game.shot.fire; updateAim(); });
$('#mind').addEventListener('click', useMind);
$('#confirm').addEventListener('click', confirmAim);
$('#ready').addEventListener('click', showKeeperScreen);
$('#next').addEventListener('click', next);
$('#save').addEventListener('click', savePicture);
$('#again').addEventListener('click', showStart);
$('#intro-play').addEventListener('click', playIntro);
$('#mute').addEventListener('click', () => { musicOn = !musicOn; updateMusic(); });
// If the music could not start by itself, start it on the next tap
stage.addEventListener('pointerdown', () => {
  initSound();
  if ($('#bgm').paused) updateMusic();
});
$('#skip').addEventListener('click', showStart);
$('#win-skip').addEventListener('click', showEnd);
for (const video of document.querySelectorAll('.win-video')) {
  video.addEventListener('ended', showEnd);
  video.addEventListener('error', () => { if (stage.dataset.screen === 'win') showEnd(); });
}
$('#intro-video').addEventListener('ended', showStart);
$('#intro-video').addEventListener('error', () => { if (stage.dataset.screen === 'intro') showStart(); });
$('#play1').addEventListener('click', () => newGame(true));
$('#play2').addEventListener('click', () => newGame(false));
window.addEventListener('resize', fitStage);

// Load every picture now so poses change without a blink
for (const name of ['p1_ready', 'p1_kick', 'p2_ready', 'p2_kick', 'gk_center', 'gk_left', 'gk_right',
  'p1_win', 'p1_lose', 'p2_win', 'p2_lose', 'gk_win', 'gk_burnt', 'ball', 'ball_fire',
  'fans_p1_happy', 'fans_p1_sad', 'fans_p2_happy', 'fans_p2_sad']) {
  new Image().src = `assets/${name}.png`;
}

fitStage();
$('#bgm').volume = 0.4;
show('intro');
