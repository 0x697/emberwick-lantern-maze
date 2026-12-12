// Keyboard and mouse: WASD and arrows step the keeper, holding a key keeps
// walking, and clicking a tile asks the state for a route there.
import { VIEW } from './config.js';
import { boardGeometry } from './render-board.js';

const KEY_DIRECTIONS = {
  ArrowUp: 'n', KeyW: 'n',
  ArrowRight: 'e', KeyD: 'e',
  ArrowDown: 's', KeyS: 's',
  ArrowLeft: 'w', KeyA: 'w',
};

export function attachInput(canvas, hooks) {
  const held = [];
  window.addEventListener('keydown', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    if (direction) {
      event.preventDefault();
      if (!held.includes(direction)) held.push(direction);
      hooks.onDirection(direction);
      return;
    }
    if (event.code === 'Enter' || event.code === 'Space') {
      event.preventDefault();
      hooks.onConfirm();
    } else if (event.code === 'KeyP' || event.code === 'Escape') hooks.onPause();
    else if (event.code === 'KeyR') hooks.onRestart();
    else if (event.code === 'KeyM') hooks.onMute();
    else if (event.code === 'KeyH') hooks.onHelp();
  });
  window.addEventListener('keyup', (event) => {
    const direction = KEY_DIRECTIONS[event.code];
    const at = held.indexOf(direction);
    if (at >= 0) held.splice(at, 1);
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    const scale = Math.min(rect.width / VIEW.width, rect.height / VIEW.height);
    const offsetX = (rect.width - VIEW.width * scale) / 2;
    const offsetY = (rect.height - VIEW.height * scale) / 2;
    const logicalX = (event.clientX - rect.left - offsetX) / scale;
    const logicalY = (event.clientY - rect.top - offsetY) / scale;
    hooks.onClick(logicalX, logicalY);
  });
  return {
    heldDirection() {
      return held.length > 0 ? held[held.length - 1] : null;
    },
  };
}

// Convert a logical click point to a maze cell, or null outside the board.
export function cellFromPoint(maze, logicalX, logicalY) {
  const geometry = boardGeometry(maze);
  const x = Math.floor((logicalX - geometry.ox) / geometry.cell);
  const y = Math.floor((logicalY - geometry.oy) / geometry.cell);
  if (x < 0 || y < 0 || x >= maze.cols || y >= maze.rows) return null;
  return { x, y };
}
