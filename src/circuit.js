export function edgeKey(ax, ay, bx, by) {
  if (ax > bx || (ax === bx && ay > by)) return `${bx},${by}:${ax},${ay}`;
  return `${ax},${ay}:${bx},${by}`;
}

export function parseEdgeKey(key) {
  const [a, b] = key.split(':');
  const [ax, ay] = a.split(',').map(Number);
  const [bx, by] = b.split(',').map(Number);
  return { ax, ay, bx, by };
}

export class Circuit {
  constructor(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    this.edges = new Set();
    this._cachedPath = undefined;
    this._cachedAdj = undefined;
  }

  _invalidate() {
    this._cachedPath = undefined;
    this._cachedAdj = undefined;
  }

  addEdge(ax, ay, bx, by) { this.edges.add(edgeKey(ax, ay, bx, by)); this._invalidate(); }
  removeEdge(ax, ay, bx, by) { this.edges.delete(edgeKey(ax, ay, bx, by)); this._invalidate(); }
  hasEdge(ax, ay, bx, by) { return this.edges.has(edgeKey(ax, ay, bx, by)); }

  toggleEdge(ax, ay, bx, by) {
    const key = edgeKey(ax, ay, bx, by);
    if (this.edges.has(key)) this.edges.delete(key);
    else this.edges.add(key);
    this._invalidate();
  }

  fromPath(path) {
    this.edges.clear();
    for (let i = 0; i + 1 < path.length; i++) {
      this.addEdge(path[i].x, path[i].y, path[i + 1].x, path[i + 1].y);
    }
  }

  getPath() {
    if (this._cachedPath === undefined) {
      this._cachedPath = this._findEulerianCircuit() ?? null;
    }
    return this._cachedPath;
  }

  buildAdjacency() {
    if (this._cachedAdj) return this._cachedAdj;
    const adj = new Map();
    for (const key of this.edges) {
      const { ax, ay, bx, by } = parseEdgeKey(key);
      const ak = `${ax},${ay}`, bk = `${bx},${by}`;
      if (!adj.has(ak)) adj.set(ak, []);
      if (!adj.has(bk)) adj.set(bk, []);
      adj.get(ak).push({ x: bx, y: by, key });
      adj.get(bk).push({ x: ax, y: ay, key });
    }
    this._cachedAdj = adj;
    return adj;
  }

  // Move a unit segment one step perpendicular — extend or collapse a bump.
  // Preserves the Eulerian (closed circuit) property.
  slideSegment(ax, ay, bx, by, perpDir) {
    const p = this.previewSlide(ax, ay, bx, by, perpDir);
    if (!p.valid) return null;

    const [nax, nay, nbx, nby] = p.newEdge;
    if (p.type === 'extend') {
      this.removeEdge(ax, ay, bx, by);
      this.addEdge(nax, nay, nbx, nby);
      this.addEdge(...p.c1);
      this.addEdge(...p.c2);
    } else {
      this.removeEdge(ax, ay, bx, by);
      this.removeEdge(...p.c1);
      this.removeEdge(...p.c2);
      this.addEdge(nax, nay, nbx, nby);
    }
    return p.type;
  }

  previewSlide(ax, ay, bx, by, perpDir) {
    const isH = ay === by;
    let nax, nay, nbx, nby, c1, c2;

    if (isH) {
      [nax, nay, nbx, nby] = [ax, ay + perpDir, bx, by + perpDir];
      c1 = [ax, ay, ax, ay + perpDir];
      c2 = [bx, by, bx, by + perpDir];
    } else {
      [nax, nay, nbx, nby] = [ax + perpDir, ay, bx + perpDir, by];
      c1 = [ax, ay, ax + perpDir, ay];
      c2 = [bx, by, bx + perpDir, by];
    }

    const inB = (x, y) => x >= 0 && x <= this.cols && y >= 0 && y <= this.rows;
    const hasNew = this.hasEdge(nax, nay, nbx, nby);
    const hasC1 = this.hasEdge(...c1);
    const hasC2 = this.hasEdge(...c2);
    const inBounds = inB(nax, nay) && inB(nbx, nby);

    const canExtend = inBounds && !hasNew && !hasC1 && !hasC2;
    const canCollapse = inBounds && !hasNew && hasC1 && hasC2;

    return {
      valid: canExtend || canCollapse,
      type: canCollapse ? 'collapse' : 'extend',
      newEdge: [nax, nay, nbx, nby],
      c1, c2,
    };
  }

  // For a degree-2 L-shaped corner, return the unique valid move target.
  getCornerTarget(x, y) {
    const adj = this.buildAdjacency();
    const neighbors = adj.get(`${x},${y}`);
    if (!neighbors || neighbors.length !== 2) return null;

    const [a, b] = neighbors;
    if ((a.y === y) === (b.y === y)) return null; // same axis → straight, not a corner

    const tx = a.x + b.x - x;
    const ty = a.y + b.y - y;

    if (tx < 0 || tx > this.cols || ty < 0 || ty > this.rows) return null;
    if (this.hasEdge(tx, ty, a.x, a.y) || this.hasEdge(tx, ty, b.x, b.y)) return null;

    return { x: tx, y: ty };
  }

  moveCorner(cx, cy) {
    const target = this.getCornerTarget(cx, cy);
    if (!target) return false;

    const [a, b] = this.buildAdjacency().get(`${cx},${cy}`);
    this.removeEdge(cx, cy, a.x, a.y);
    this.removeEdge(cx, cy, b.x, b.y);
    this.addEdge(target.x, target.y, a.x, a.y);
    this.addEdge(target.x, target.y, b.x, b.y);
    return true;
  }

  validate() {
    if (this.edges.size === 0) return { valid: false, reason: 'Aucun segment' };
    const adj = this.buildAdjacency();
    for (const [, neighbors] of adj) {
      if (neighbors.length % 2 !== 0)
        return { valid: false, reason: 'Nœud non fermé (degré impair)' };
    }
    const nodes = [...adj.keys()];
    const seen = new Set([nodes[0]]);
    const queue = [nodes[0]];
    while (queue.length) {
      const n = queue.shift();
      for (const { x, y } of adj.get(n)) {
        const k = `${x},${y}`;
        if (!seen.has(k)) { seen.add(k); queue.push(k); }
      }
    }
    if (seen.size !== nodes.length) return { valid: false, reason: 'Circuit non connexe' };
    return { valid: true };
  }

  _findEulerianCircuit() {
    const { valid } = this.validate();
    if (!valid) return null;

    const adj = this.buildAdjacency();
    const rem = new Map();
    for (const [k, v] of adj) rem.set(k, [...v]);

    const start = [...rem.keys()][0];
    const circuit = [];
    const stack = [start];

    while (stack.length) {
      const v = stack[stack.length - 1];
      const edges = rem.get(v);
      if (edges && edges.length > 0) {
        const e = edges.pop();
        const nk = `${e.x},${e.y}`;
        const nEdges = rem.get(nk);
        const ri = nEdges ? nEdges.findIndex(x => x.key === e.key) : -1;
        if (ri !== -1) nEdges.splice(ri, 1);
        stack.push(nk);
      } else {
        circuit.push(v);
        stack.pop();
      }
    }

    return circuit.map(k => {
      const [x, y] = k.split(',').map(Number);
      return { x, y };
    });
  }
}
