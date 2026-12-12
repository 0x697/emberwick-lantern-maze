// Grid movement rules and breadth-first search. The generator, the click-to-move
// walker and the solvability check all share these exact rules, so a route the
// game promises is a route the player can really walk.
export const DIRECTIONS = [
  { name: 'n', dx: 0, dy: -1, opposite: 's' },
  { name: 'e', dx: 1, dy: 0, opposite: 'w' },
  { name: 's', dx: 0, dy: 1, opposite: 'n' },
  { name: 'w', dx: -1, dy: 0, opposite: 'e' },
];

export function keyOf(x, y) {
  return x + ',' + y;
}

export function cellAt(maze, x, y) {
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return maze.cells[y * maze.cols + x];
}

export function doorAt(maze, x, y) {
  return maze.doors.find((door) => door.x === x && door.y === y) || null;
}

// A one-way gate sits on an open passage and names the only allowed crossing.
export function gateBetween(maze, fromX, fromY, toX, toY) {
  return maze.oneWays.find((gate) => {
    const forward = gate.x === fromX && gate.y === fromY && gate.x + gate.dx === toX && gate.y + gate.dy === toY;
    const backward = gate.x === toX && gate.y === toY && gate.x + gate.dx === fromX && gate.y + gate.dy === fromY;
    return forward || backward;
  }) || null;
}

// options: { openDoorIds:Set, keysHeld:number, ignoreDoors:boolean, ignoreGates:boolean }
export function canStep(maze, from, direction, options = {}) {
  const cell = cellAt(maze, from.x, from.y);
  if (!cell || cell.walls[direction.name]) return false;
  const toX = from.x + direction.dx;
  const toY = from.y + direction.dy;
  if (!cellAt(maze, toX, toY)) return false;
  if (!options.ignoreGates) {
    const gate = gateBetween(maze, from.x, from.y, toX, toY);
    if (gate && !(gate.x === from.x && gate.y === from.y)) return false;
  }
  if (!options.ignoreDoors) {
    const door = doorAt(maze, toX, toY);
    if (door) {
      const open = options.openDoorIds && options.openDoorIds.has(door.id);
      if (!open && !(options.keysHeld > 0)) return false;
    }
  }
  return true;
}

export function neighbours(maze, from, options = {}) {
  const result = [];
  for (const direction of DIRECTIONS) {
    if (canStep(maze, from, direction, options)) {
      result.push({ x: from.x + direction.dx, y: from.y + direction.dy, direction });
    }
  }
  return result;
}

// Shortest path as a list of cells including both ends, or null.
export function findPath(maze, start, goal, options = {}) {
  const cameFrom = new Map();
  const queue = [{ x: start.x, y: start.y }];
  cameFrom.set(keyOf(start.x, start.y), null);
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    if (current.x === goal.x && current.y === goal.y) break;
    for (const next of neighbours(maze, current, options)) {
      const key = keyOf(next.x, next.y);
      if (!cameFrom.has(key)) {
        cameFrom.set(key, current);
        queue.push(next);
      }
    }
  }
  if (!cameFrom.has(keyOf(goal.x, goal.y))) return null;
  const path = [];
  let cursor = { x: goal.x, y: goal.y };
  while (cursor) {
    path.push(cursor);
    cursor = cameFrom.get(keyOf(cursor.x, cursor.y));
  }
  return path.reverse();
}

// Distance from start to every reachable cell, keyed "x,y".
export function distanceMap(maze, start, options = {}) {
  const distances = new Map();
  const queue = [{ x: start.x, y: start.y }];
  distances.set(keyOf(start.x, start.y), 0);
  for (let head = 0; head < queue.length; head++) {
    const current = queue[head];
    const base = distances.get(keyOf(current.x, current.y));
    for (const next of neighbours(maze, current, options)) {
      const key = keyOf(next.x, next.y);
      if (!distances.has(key)) {
        distances.set(key, base + 1);
        queue.push(next);
      }
    }
  }
  return distances;
}

// Full proof a level can be finished: search over position, keys collected
// and doors opened. One-way gates are only kept when this still passes.
export function isSolvable(maze) {
  const keyIndex = new Map(maze.keys.map((key, index) => [keyOf(key.x, key.y), index]));
  const seen = new Set();
  const startMask = keyIndex.has(keyOf(maze.start.x, maze.start.y)) ? 1 << keyIndex.get(keyOf(maze.start.x, maze.start.y)) : 0;
  const queue = [{ x: maze.start.x, y: maze.start.y, keys: startMask, doors: 0 }];
  seen.add(queue[0].x + ',' + queue[0].y + ',' + startMask + ',0');
  const countBits = (value) => {
    let total = 0;
    let rest = value;
    while (rest) { total += rest & 1; rest >>= 1; }
    return total;
  };
  for (let head = 0; head < queue.length; head++) {
    const state = queue[head];
    if (state.x === maze.exit.x && state.y === maze.exit.y) return true;
    const held = countBits(state.keys) - countBits(state.doors);
    const openDoorIds = new Set(maze.doors.filter((door) => state.doors & (1 << door.id)).map((door) => door.id));
    for (const next of neighbours(maze, state, { openDoorIds, keysHeld: held })) {
      let keys = state.keys;
      let doors = state.doors;
      const door = doorAt(maze, next.x, next.y);
      if (door && !(doors & (1 << door.id))) doors |= 1 << door.id;
      const found = keyIndex.get(keyOf(next.x, next.y));
      if (found !== undefined) keys |= 1 << found;
      const tag = next.x + ',' + next.y + ',' + keys + ',' + doors;
      if (!seen.has(tag)) {
        seen.add(tag);
        queue.push({ x: next.x, y: next.y, keys, doors });
      }
    }
  }
  return false;
}
