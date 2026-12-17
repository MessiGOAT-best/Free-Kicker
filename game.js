'use strict';

const ROUNDS = 5;
const FIRE_GOAL_CHANCE = 0.7; // when the goalkeeper picks the right zone
const PLAYERS = [
  { id: 'p1', label: 'P1', name: 'MESSI', color: '#38BDF8', text: '#0F172A' },
  { id: 'p2', label: 'P2', name: 'ARSENAL', color: '#EF0107', text: '#FFFFFF' },
];
const KICKER_X = [480, 540, 780]; // left, center, right start
const BALL_START = { x: 640, y: 600 };

const $ = (selector) => document.querySelector(selector);
const stage = $('#stage');
let game;

// ---------- Rules ----------

function newGame() {
  game = { kicks: [[], []], fireUsed: [false, false], kicker: 0, shot: null, winner: null };
  startAim();
}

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

const zoneCenter = (zone) => ({ x: 400 + (zone % 3) * 240, y: 210 + Math.floor(zone / 3) * 120 });

// ---------- Screens ----------

function show(screen, guide = '') {
  stage.dataset.screen = screen;
  $('#guide').textContent = guide;
}

function setTurnColors() {
  const kicker = PLAYERS[game.kicker];
  const keeper = PLAYERS[1 - game.kicker];
  stage.style.setProperty('--turn', kicker.color);
  stage.style.setProperty('--turn-text', kicker.text);
  stage.style.setProperty('--keeper', keeper.color);
  stage.style.setProperty('--keeper-text', keeper.text);
}

function setKicker(pose, start) {
  const kicker = $('#kicker');
  kicker.src = `assets/${PLAYERS[game.kicker].id}_${pose}.png`;
  kicker.style.left = `${KICKER_X[start]}px`;
}

function setKeeper(zone) {
  const keeper = $('#keeper');
  if (zone === null) {
    keeper.src = 'assets/gk_center.png';
    keeper.className = 'center';
    keeper.style.left = '640px';
    keeper.style.top = '190px';
    return;
  }
  const column = zone % 3;
  const { x, y } = zoneCenter(zone);
  keeper.src = `assets/gk_${['left', 'center', 'right'][column]}.png`;
  keeper.className = column === 1 ? 'middle' : 'dive';
  keeper.style.left = `${x}px`;
  keeper.style.top = `${y}px`;
}

function setBall({ x, y }, size) {
  Object.assign($('#ball').style, { left: `${x}px`, top: `${y}px`, width: `${size}px`, height: `${size}px` });
}

function startAim() {
  game.shot = { start: 1, direction: null, height: null, zone: null, fire: false };
  setTurnColors();
  $('#ball').style.transition = 'none';
  $('#ball').classList.remove('fire');
  setBall(BALL_START, 48);
  setKeeper(null);
  updateAim();
  show('aim', `${PLAYERS[game.kicker].label}, take aim`);
  updateScoreboard(); // after show(): the round number depends on the screen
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
  fire.textContent = used ? 'Fire Shot used' : `Fire Shot: ${shot.fire ? 'ON' : 'OFF'}`;

  const ready = shot.direction !== null && shot.height !== null;
  shot.zone = ready ? shot.height * 3 + shot.direction : null;
  $('#confirm').disabled = !ready;
  const target = ready ? zoneCenter(shot.zone) : BALL_START;
  const line = $('#aim-line line');
  line.setAttribute('x2', target.x);
  line.setAttribute('y2', target.y);
  line.style.display = ready ? '' : 'none';
  setKicker('ready', shot.start);
}

function confirmAim() {
  if (stage.dataset.screen !== 'aim' || game.shot.zone === null) return;
  if (game.shot.fire) game.fireUsed[game.kicker] = true;
  // Wipe every trace of the aim before the goalkeeper looks
  for (const button of document.querySelectorAll('.row button, #fire')) button.classList.remove('selected');
  $('#aim-line line').style.display = 'none';
  setKicker('ready', 1);
  $('#handover-title').textContent = `Pass to ${PLAYERS[1 - game.kicker].label}`;
  show('handover');
}

function showKeeperScreen() {
  show('keeper', `${PLAYERS[1 - game.kicker].label}, pick where to save`);
}

function shoot(keeperZone) {
  if (stage.dataset.screen !== 'keeper') return;
  const shot = game.shot;
  const goal = isGoal(shot, keeperZone);
  const flight = shot.fire ? 300 : 600;
  $('#result-text').textContent = '';
  $('#result-note').textContent = '';
  $('#next').style.visibility = 'hidden';
  show('shot');
  setKicker('kick', shot.start);
  $('#world').classList.add('zoom');

  setTimeout(() => {
    const target = zoneCenter(shot.zone);
    const ball = $('#ball');
    if (shot.fire) {
      const angle = Math.atan2(BALL_START.y - target.y, BALL_START.x - target.x);
      $('#tail').style.transform = `rotate(${angle}rad)`;
      ball.classList.add('fire');
    }
    ball.style.transition = `all ${flight}ms ease-out`;
    setBall(target, 32);
    setKeeper(keeperZone);
  }, 300);

  setTimeout(() => {
    game.kicks[game.kicker].push(goal);
    game.winner = findWinner();
    updateScoreboard();
    $('#world').classList.remove('zoom');
    if (goal) {
      const shake = $('#shake');
      shake.classList.remove('shaking');
      void shake.offsetWidth; // restart the animation
      shake.classList.add('shaking');
    }
    const text = $('#result-text');
    text.textContent = goal ? 'GOAL!' : 'SAVE!';
    text.classList.toggle('goal', goal);
    if (goal && shot.fire && keeperZone === shot.zone) {
      $('#result-note').textContent = 'Fire Shot broke through!';
    }
    $('#next').style.visibility = 'visible';
  }, 300 + flight);
}

function next() {
  if (stage.dataset.screen !== 'shot') return;
  if (game.winner !== null) return showEnd();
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
    $(`#score${player}`).textContent = goals(player);
    $(`#dots${player}`).innerHTML = dotsFor(player);
  }
}

// ---------- End of match ----------

// All kicks, not only the last five
const allDots = (player) => game.kicks[player].map((goal) => `<i class="${goal ? 'goal' : 'miss'}"></i>`).join('');

const winnerText = () => `${PLAYERS[game.winner].label} ${PLAYERS[game.winner].name} WINS!`;

function showEnd() {
  $('#winner').textContent = winnerText();
  $('#final-score').textContent = `${goals(0)} : ${goals(1)}`;
  for (const player of [0, 1]) $(`#end-dots${player}`).innerHTML = allDots(player);
  show('end');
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
    write(PLAYERS[player].label, 640 - (kicks.length * gap) / 2 - 40, y, 32, PLAYERS[player].color);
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
  const scale = Math.max(0.75, Math.min(window.innerWidth / 1280, window.innerHeight / 720));
  stage.style.transform = `scale(${scale})`;
  $('#frame').style.width = `${1280 * scale}px`;
  $('#frame').style.height = `${720 * scale}px`;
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
      updateAim();
    });
  }
}
$('#fire').addEventListener('click', () => { game.shot.fire = !game.shot.fire; updateAim(); });
$('#confirm').addEventListener('click', confirmAim);
$('#ready').addEventListener('click', showKeeperScreen);
$('#next').addEventListener('click', next);
$('#save').addEventListener('click', savePicture);
$('#again').addEventListener('click', newGame);
window.addEventListener('resize', fitStage);

// Load every picture now so poses change without a blink
for (const name of ['p1_ready', 'p1_kick', 'p2_ready', 'p2_kick', 'gk_center', 'gk_left', 'gk_right']) {
  new Image().src = `assets/${name}.png`;
}

fitStage();
newGame();
