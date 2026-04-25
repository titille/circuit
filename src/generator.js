import { edgeKey } from './circuit.js';

const DIRS = [
  { dx: 1, dy: 0 }, { dx: -1, dy: 0 },
  { dx: 0, dy: 1 }, { dx: 0, dy: -1 },
];

function shuffle(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function generate(cols, rows) {
  const sx = Math.floor(cols / 2);
  const sy = Math.floor(rows / 2);
  const minLen = Math.max(4, Math.floor(Math.min(cols, rows) * 1.5));

  for (let attempt = 0; attempt < 300; attempt++) {
    const path = tryGenerate(cols, rows, sx, sy, minLen);
    if (path) return path;
  }
  return null;
}

function tryGenerate(cols, rows, sx, sy, minLen) {
  const used = new Set();
  const path = [{ x: sx, y: sy }];
  const counter = { n: 0 };

  function dfs(x, y) {
    if (++counter.n > 100000) return false;

    for (const { dx, dy } of shuffle(DIRS)) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || nx > cols || ny < 0 || ny > rows) continue;

      const key = edgeKey(x, y, nx, ny);
      if (used.has(key)) continue;

      if (nx === sx && ny === sy) {
        if (path.length >= minLen) {
          path.push({ x: nx, y: ny });
          return true;
        }
        continue;
      }

      used.add(key);
      path.push({ x: nx, y: ny });
      if (dfs(nx, ny)) return true;
      used.delete(key);
      path.pop();
    }

    return false;
  }

  return dfs(sx, sy) ? path : null;
}
