import { parseEdgeKey } from './circuit.js';

const LINE_COLOR = '#111111';
const INTERSECTION_COLOR = '#D40000';
const HOVER_ADD = '#0044BB';
const HOVER_REMOVE = '#CC1100';
const PREVIEW_VALID = '#0044BB';
const PREVIEW_INVALID = '#999999';
const GRID_DOT = '#CCCCCC';
const BG = '#FAFAF5';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.padding = 52;
    this.cellSize = 56;
    this.cols = 10;
    this.rows = 10;
    this.circuit = null;
    this.showGrid = true;
    this.editMode = false;
    this.status = null;
    // Set by main.js during interaction
    this.hoverTarget = null; // { type: 'node'|'edge', ... }
    this.dragState = null;   // { type: 'segment'|'corner', ... }
  }

  setup(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    const maxDim = Math.min(window.innerWidth - 64, window.innerHeight - 130, 880);
    this.cellSize = Math.max(22, Math.floor((maxDim - this.padding * 2) / Math.max(cols, rows)));
    this.canvas.width = cols * this.cellSize + this.padding * 2;
    this.canvas.height = rows * this.cellSize + this.padding * 2;
  }

  px(gx, gy) {
    return [this.padding + gx * this.cellSize, this.padding + gy * this.cellSize];
  }

  render() {
    const { ctx, canvas } = this;
    ctx.fillStyle = BG;
    ctx.fillRect(0, 0, canvas.width, canvas.height);

    if (this.showGrid) this.drawGrid();
    if (this.circuit) this.drawCircuit();
    if (this.editMode) {
      if (this.dragState) this.drawDragPreview();
      else if (this.hoverTarget) this.drawHover();
    }
    if (this.status) this.drawStatus();
  }

  drawGrid() {
    const { ctx, cols, rows } = this;
    ctx.fillStyle = GRID_DOT;
    for (let x = 0; x <= cols; x++) {
      for (let y = 0; y <= rows; y++) {
        const [px, py] = this.px(x, y);
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawCircuit() {
    const { circuit } = this;
    if (!circuit || circuit.edges.size === 0) return;

    const path = circuit.getPath();
    if (path) {
      this.drawPath(path);
    } else {
      this.drawEdges();
    }
    this.drawIntersections();
  }

  drawPath(path) {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = LINE_COLOR;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    const [sx, sy] = this.px(path[0].x, path[0].y);
    ctx.moveTo(sx, sy);
    for (let i = 1; i < path.length; i++) {
      const [px, py] = this.px(path[i].x, path[i].y);
      ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();
  }

  drawEdges() {
    const { ctx, circuit } = this;
    ctx.save();
    ctx.strokeStyle = LINE_COLOR;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';

    for (const key of circuit.edges) {
      const { ax, ay, bx, by } = parseEdgeKey(key);
      const [x1, y1] = this.px(ax, ay);
      const [x2, y2] = this.px(bx, by);
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawIntersections() {
    const { ctx, circuit } = this;
    const adj = circuit.buildAdjacency();
    const s = 5;

    for (const [key, neighbors] of adj) {
      if (neighbors.length > 2) {
        const [gx, gy] = key.split(',').map(Number);
        const [px, py] = this.px(gx, gy);
        ctx.fillStyle = INTERSECTION_COLOR;
        ctx.fillRect(px - s, py - s, s * 2, s * 2);
      }
    }
  }

  drawHover() {
    const { hoverTarget, circuit } = this;
    if (!hoverTarget) return;

    if (hoverTarget.type === 'edge') {
      const { ax, ay, bx, by } = hoverTarget.edge;
      const active = circuit && circuit.hasEdge(ax, ay, bx, by);
      this.drawDashedEdge(ax, ay, bx, by, active ? HOVER_REMOVE : HOVER_ADD, 0.8);
    } else if (hoverTarget.type === 'node') {
      const { x, y } = hoverTarget.node;
      const [px, py] = this.px(x, y);
      const target = circuit && circuit.getCornerTarget(x, y);
      this.drawNodeIndicator(px, py, target ? '#0044BB' : '#999', 7);
    }
  }

  drawDragPreview() {
    const { dragState, circuit } = this;
    if (!dragState) return;

    if (dragState.type === 'segment' && dragState.perpDir !== 0) {
      const { edge: { ax, ay, bx, by }, perpDir } = dragState;
      const p = circuit.previewSlide(ax, ay, bx, by, perpDir);
      const color = p.valid ? PREVIEW_VALID : PREVIEW_INVALID;
      const [nax, nay, nbx, nby] = p.newEdge;

      this.drawDashedEdge(nax, nay, nbx, nby, color, 0.75);
      this.drawDashedEdge(...p.c1, color, 0.75);
      this.drawDashedEdge(...p.c2, color, 0.75);

      // Dim the original segment
      this.drawDashedEdge(ax, ay, bx, by, '#999', 0.4);
    } else if (dragState.type === 'corner') {
      const { node } = dragState;
      const target = circuit && circuit.getCornerTarget(node.x, node.y);
      if (target) {
        const adj = circuit.buildAdjacency();
        const [a, b] = adj.get(`${node.x},${node.y}`);
        this.drawDashedEdge(target.x, target.y, a.x, a.y, PREVIEW_VALID, 0.75);
        this.drawDashedEdge(target.x, target.y, b.x, b.y, PREVIEW_VALID, 0.75);
        const [tpx, tpy] = this.px(target.x, target.y);
        this.drawNodeIndicator(tpx, tpy, PREVIEW_VALID, 8);
        // Dim old edges
        this.drawDashedEdge(node.x, node.y, a.x, a.y, '#999', 0.35);
        this.drawDashedEdge(node.x, node.y, b.x, b.y, '#999', 0.35);
      } else {
        const [px, py] = this.px(node.x, node.y);
        this.drawNodeIndicator(px, py, PREVIEW_INVALID, 7);
      }
    }
  }

  drawDashedEdge(ax, ay, bx, by, color, alpha = 1) {
    const { ctx } = this;
    const [x1, y1] = this.px(ax, ay);
    const [x2, y2] = this.px(bx, by);
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([6, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  drawNodeIndicator(px, py, color, r) {
    const { ctx } = this;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  drawStatus() {
    const { ctx, canvas, status } = this;
    ctx.save();
    ctx.font = '12px monospace';
    ctx.fillStyle = status.valid ? '#008844' : '#CC1100';
    ctx.fillText(status.valid ? '✓ Circuit valide' : `✗ ${status.reason}`, 12, canvas.height - 12);
    ctx.restore();
  }

  // Find nearest interactive target: node first (within 0.3 cells), then edge (within 0.42 cells)
  findTarget(px, py) {
    const { cellSize, padding, cols, rows } = this;
    const fx = (px - padding) / cellSize;
    const fy = (py - padding) / cellSize;

    const nx = Math.round(fx), ny = Math.round(fy);
    if (nx >= 0 && nx <= cols && ny >= 0 && ny <= rows) {
      if (Math.hypot(fx - nx, fy - ny) < 0.3)
        return { type: 'node', node: { x: nx, y: ny } };
    }

    const edge = this.nearestEdge(px, py);
    if (edge) return { type: 'edge', edge };

    return null;
  }

  nearestEdge(px, py) {
    const { cellSize, padding, cols, rows } = this;
    const fx = (px - padding) / cellSize;
    const fy = (py - padding) / cellSize;

    let best = null, bestD = 0.42;

    const hx = Math.floor(fx), hy = Math.round(fy);
    if (hx >= 0 && hx < cols && hy >= 0 && hy <= rows) {
      const d = Math.hypot(fx - hx - 0.5, fy - hy);
      if (d < bestD) { bestD = d; best = { ax: hx, ay: hy, bx: hx + 1, by: hy }; }
    }

    const vx = Math.round(fx), vy = Math.floor(fy);
    if (vx >= 0 && vx <= cols && vy >= 0 && vy < rows) {
      const d = Math.hypot(fx - vx, fy - vy - 0.5);
      if (d < bestD) { best = { ax: vx, ay: vy, bx: vx, by: vy + 1 }; }
    }

    return best;
  }
}
