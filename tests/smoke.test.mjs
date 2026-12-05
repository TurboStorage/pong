// Smoke test for the browser game: runs game.js in a node:vm sandbox with a stub canvas, document and window.
// It uses the game's own test hooks (render_game_to_text, advanceTime) and the real key handlers. No browser,
// no network, no analytics: analytics.js is only syntax-checked by check.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createContext, runInContext } from 'node:vm';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const gameSource = readFileSync(join(here, '..', 'game.js'), 'utf8');

// A 2d context where every drawing call is a no-op and property writes are kept.
function stubContext() {
  const target = {};
  return new Proxy(target, {
    get: (t, key) => (key in t ? t[key] : (t[key] = () => {})),
  });
}

function loadGame() {
  const listeners = {};
  const canvas = { width: 960, height: 600, getContext: () => stubContext(), requestFullscreen: () => {} };
  const document = {
    querySelector: () => canvas,
    fullscreenElement: null,
    addEventListener: (type, fn) => { (listeners[type] ||= []).push(fn); },
  };
  const window = {};
  const sandbox = { document, window, Math, requestAnimationFrame: () => 0 };
  createContext(sandbox);
  runInContext(gameSource, sandbox);
  const send = (type, code) => {
    for (const fn of listeners[type] || []) fn({ code, repeat: false, preventDefault() {} });
  };
  const state = () => JSON.parse(window.render_game_to_text());
  return { window, send, state };
}

test('the game starts in start mode with both scores at zero', () => {
  const { state } = loadGame();
  const s = state();
  assert.equal(s.mode, 'start');
  assert.deepEqual(s.score, [0, 0]);
  assert.equal(s.coordinateSystem, 'origin at upper-left; x right, y down');
});

test('Space starts a round, the ball moves, and Space again pauses', () => {
  const { window, send, state } = loadGame();
  send('keydown', 'Space');
  assert.equal(state().mode, 'playing');
  const before = state().ball;
  window.advanceTime(500);
  const after = state().ball;
  assert.notDeepEqual([after.x, after.y], [before.x, before.y]);
  send('keydown', 'Space');
  assert.equal(state().mode, 'paused');
});

test('player 1 moves with W and S while playing, and player 2 with the arrow keys', () => {
  const { window, send, state } = loadGame();
  send('keydown', 'Space');
  const p1Start = state().paddles.player1Y;
  const p2Start = state().paddles.player2Y;
  send('keydown', 'KeyW');
  window.advanceTime(200);
  send('keyup', 'KeyW');
  assert.ok(state().paddles.player1Y < p1Start, 'W moves player 1 up');
  send('keydown', 'ArrowDown');
  window.advanceTime(200);
  send('keyup', 'ArrowDown');
  assert.ok(state().paddles.player2Y > p2Start, 'ArrowDown moves player 2 down');
});

test('paddles stay inside the court', () => {
  const { window, send, state } = loadGame();
  send('keydown', 'Space');
  send('keydown', 'KeyW');
  window.advanceTime(10000);
  send('keyup', 'KeyW');
  assert.ok(state().paddles.player1Y >= 70, 'player 1 clamped at the top');
});
