// Screenshot staging: ?shot=cover, ?shot=wisp, ?shot=door and ?shot=finish
// put the real game into honest mid-run states (a walked trail, a filled map,
// keys in hand) so screenshots show the game a player actually reaches.
import { keyOf } from './pathfinding.js';
import { addFloater, revealAroundPlayer, startLevel } from './game-state.js';

function exploreAlongTrail(state, radius) {
  for (const cell of state.trail) {
    for (let y = cell.y - radius; y <= cell.y + radius; y++) {
      for (let x = cell.x - radius; x <= cell.x + radius; x++) {
        if (x < 0 || y < 0 || x >= state.maze.cols || y >= state.maze.rows) continue;
        if (Math.hypot(x - cell.x, y - cell.y) <= radius + 0.35) state.explored.add(keyOf(x, y));
      }
    }
  }
}

function walkSolutionTo(state, index) {
  const solution = state.maze.solution;
  const at = Math.max(0, Math.min(solution.length - 1, index));
  state.trail = solution.slice(0, at + 1).map((cell) => ({ x: cell.x, y: cell.y }));
  const here = solution[at];
  state.player.x = here.x;
  state.player.y = here.y;
  state.player.renderX = here.x;
  state.player.renderY = here.y;
  state.player.fromX = here.x;
  state.player.fromY = here.y;
  state.player.toX = here.x;
  state.player.toY = here.y;
  state.player.moveT = 1;
  const next = solution[Math.min(at + 1, solution.length - 1)];
  state.player.facing = next.x > here.x ? 'e' : next.x < here.x ? 'w' : next.y > here.y ? 's' : 'n';
  exploreAlongTrail(state, 2);
  revealAroundPlayer(state);
  return at;
}

function collectEmbers(state, count) {
  state.embersTaken = new Set(state.maze.embers.slice(0, count).map((ember) => keyOf(ember.x, ember.y)));
  state.embersTotal = count;
}

function placeWispNear(state, wispIndex, target, backCells) {
  const wisp = state.maze.wisps[wispIndex];
  if (!wisp) return;
  let bestIndex = 0;
  let bestDistance = Infinity;
  wisp.path.forEach((cell, index) => {
    const distance = Math.hypot(cell.x - target.x, cell.y - target.y);
    if (distance < bestDistance) {
      bestDistance = distance;
      bestIndex = index;
    }
  });
  const span = wisp.path.length - 1;
  const wanted = Math.max(0, bestIndex - backCells);
  wisp.phase = (((wanted - state.clock * wisp.speed) / (span * 2)) % 1 + 1) % 1;
  const at = wisp.path[wanted];
  for (let y = at.y - 1; y <= at.y + 1; y++) {
    for (let x = at.x - 1; x <= at.x + 1; x++) {
      if (x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows) state.explored.add(keyOf(x, y));
    }
  }
}

function stageCover(state) {
  startLevel(state, 2);
  state.clock = 20;
  walkSolutionTo(state, Math.floor(state.maze.solution.length * 0.62));
  state.openDoorIds = new Set([0]);
  state.keysCollected = new Set([0, 1]);
  state.keysHeld = 1;
  collectEmbers(state, 8);
  state.time = 214.6;
  state.levelTime = 84.6;
  state.moves = 87;
  state.totalMoves = 231;
  state.score = 3650;
  state.oil = 64;
  state.screen = 'playing';
  state.message = 'Second brass key in hand. The last gold door is ahead.';
  state.messageUntil = state.clock + 30;
  placeWispNear(state, 0, state.player, 3);
  placeWispNear(state, 1, state.maze.exit, 4);
  revealAroundPlayer(state);
}

function stageWisp(state) {
  // The penalty frame: a wisp has just brushed the lantern mid-run, so the
  // cost of a wrong turn is on screen, not only in the legend. Time and oil
  // already carry the hit, exactly as checkWispTouch leaves them.
  startLevel(state, 2);
  state.clock = 24;
  // Solution step 72 is on the second wisp's patrol, so the wisp in the
  // frame is the one that just touched the player.
  walkSolutionTo(state, 72);
  state.openDoorIds = new Set([0]);
  state.keysCollected = new Set([0, 1]);
  state.keysHeld = 1;
  collectEmbers(state, 9);
  state.time = 201.4;
  state.levelTime = 71.4;
  state.moves = 79;
  state.totalMoves = 223;
  state.score = 3400;
  state.oil = 47;
  state.penalties = 5;
  state.flash = 0.45;
  state.wispCooldown = 2.6;
  state.screen = 'playing';
  state.message = 'A wisp brushes your lantern. +5 seconds, oil splashed.';
  state.messageUntil = state.clock + 30;
  addFloater(state, '+5 SECONDS', '#ff8b96');
  state.floaters[0].born = state.clock - 0.25;
  placeWispNear(state, 1, state.player, 1);
  revealAroundPlayer(state);
}

function stageDoor(state) {
  startLevel(state, 1);
  state.clock = 16;
  const door = state.maze.doors[0];
  walkSolutionTo(state, Math.max(2, door.solutionIndex - 2));
  state.keysCollected = new Set([0]);
  state.keysHeld = 1;
  collectEmbers(state, 5);
  state.time = 96.4;
  state.levelTime = 47.4;
  state.moves = 54;
  state.totalMoves = 121;
  state.score = 1900;
  state.oil = 72;
  state.screen = 'playing';
  state.message = 'Brass key in hand. Step into the gold door to open it.';
  state.messageUntil = state.clock + 30;
  addFloater(state, 'KEY HELD', '#ffb703');
  state.floaters[0].born = state.clock - 0.25;
  state.floaters[0].x += 1.7;
  // Make sure the door and the ground beyond it read in the shot.
  for (let y = door.y - 2; y <= door.y + 2; y++) {
    for (let x = door.x - 2; x <= door.x + 2; x++) {
      if (x >= 0 && y >= 0 && x < state.maze.cols && y < state.maze.rows) state.explored.add(keyOf(x, y));
    }
  }
  placeWispNear(state, 0, state.player, 5);
  revealAroundPlayer(state);
}

function stageFinish(state) {
  startLevel(state, 2);
  state.clock = 30;
  walkSolutionTo(state, state.maze.solution.length - 1);
  for (const cell of state.maze.cells) state.explored.add(keyOf(cell.x, cell.y));
  state.openDoorIds = new Set(state.maze.doors.map((door) => door.id));
  state.keysCollected = new Set(state.maze.keys.map((key) => key.id));
  state.keysHeld = 0;
  collectEmbers(state, 12);
  state.time = 286.4;
  state.levelTime = 118.2;
  state.moves = 104;
  state.totalMoves = 342;
  state.score = 6420;
  state.oil = 38;
  state.levelResults = [
    { level: 1, name: 'Emberwick Gate', seconds: 68.4, moves: 91, explored: 74, score: 1520 },
    { level: 2, name: 'Violet Turnstiles', seconds: 99.8, moves: 147, explored: 81, score: 1780 },
    { level: 3, name: 'The Wisp Deep', seconds: 118.2, moves: 104, explored: 100, score: 1920 },
  ];
  state.screen = 'victory';
  state.message = '';
  revealAroundPlayer(state);
}

export function applyShot(state, shot) {
  if (shot === 'cover' || shot === 'play') stageCover(state);
  else if (shot === 'wisp' || shot === 'start') stageWisp(state);
  else if (shot === 'door') stageDoor(state);
  else if (shot === 'finish' || shot === 'end') stageFinish(state);
  else return false;
  return true;
}
