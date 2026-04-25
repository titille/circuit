import { parseEdgeKey } from './circuit.js';

export class Renderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.padding = 48;
    this.cellSize = 50;
    this.cols = 10;
    this.rows = 10;
    this.circuit = null;
    this.hoveredEdge = null;
    this.showGrid = true;
    this.editMode = false;
    this.status = null;
  }

  setup(cols, rows) {
    this.cols = cols;
    this.rows = rows;
    const maxDim = Math.min(window.innerWidth - 64, window.innerHeight - 140, 860);
    this.cellSize = Math.max(18, Math.floor((maxDim - this.padding * 2) / Math.max(cols, rows)));
    this.canvas.width = cols * this.cellSize + this.padding * 2;
    this.canvas.height = rows * this.cellSize + this.padding * 2;
  }

  px(gx, gy) {
    return [this.padding + gx * this.cellSize, this.padding + gy * this.cellSize];
  }

  render() {
    const { ctx, canvas } = this;
    ctx.fillStyle = '#080810';
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    if (this.showGrid) this.drawGrid();
    if (this.circuit) this.drawCircuit();
    if (this.editMode && this.hoveredEdge) this.drawHover();
    if (this.status) this.drawStatus();
  }

  drawGrid() {
    const { ctx, cols, rows } = this;
    ctx.fillStyle = '#1e1e38';
    for (let x = 0; x <= cols; x++) {
      for (let y = 0; y <= rows; y++) {
        const [px, py] = this.px(x, y);
        ctx.beginPath();
        ctx.arc(px, py, 2, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  drawCircuit() {
    const { ctx, circuit } = this;
    if (!circuit || circuit.edges.size === 0) return;

    const path = circuit.getPath();
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.lineWidth = 3;

    if (path) {
      ctx.shadowColor = '#00ff88';
      ctx.shadowBlur = 14;
      ctx.strokeStyle = '#00ee77';
      ctx.beginPath();
      const [sx, sy] = this.px(path[0].x, path[0].y);
      ctx.moveTo(sx, sy);
      for (let i = 1; i < path.length; i++) {
        const [px, py] = this.px(path[i].x, path[i].y);
        ctx.lineTo(px, py);
      }
      ctx.stroke();
    } else {
      ctx.shadowColor = '#ff6600';
      ctx.shadowBlur = 8;
      ctx.strokeStyle = '#cc5500';
      for (const key of circuit.edges) {
        const { ax, ay, bx, by } = parseEdgeKey(key);
        const [x1, y1] = this.px(ax, ay);
        const [x2, y2] = this.px(bx, by);
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
      }
    }
    ctx.restore();

    this.drawIntersections();
  }

  drawIntersections() {
    const { ctx, circuit } = this;
    const adj = circuit.buildAdjacency();
    for (const [key, neighbors] of adj) {
      if (neighbors.length > 2) {
        const [gx, gy] = key.split(',').map(Number);
        const [px, py] = this.px(gx, gy);
        ctx.save();
        ctx.shadowColor = '#ff6600';
        ctx.shadowBlur = 16;
        ctx.fillStyle = '#ff8800';
        ctx.beginPath();
        ctx.arc(px, py, 5, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  drawHover() {
    const { ctx, circuit, hoveredEdge: e } = this;
    const { ax, ay, bx, by } = e;
    const [x1, y1] = this.px(ax, ay);
    const [x2, y2] = this.px(bx, by);
    const active = circuit && circuit.hasEdge(ax, ay, bx, by);

    ctx.save();
    ctx.strokeStyle = active ? 'rgba(255, 80, 80, 0.85)' : 'rgba(80, 180, 255, 0.85)';
    ctx.lineWidth = 3;
    ctx.lineCap = 'round';
    ctx.setLineDash([5, 5]);
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    ctx.restore();
  }

  drawStatus() {
    const { ctx, canvas, status } = this;
    ctx.save();
    ctx.font = '13px monospace';
    ctx.fillStyle = status.valid ? '#00ff88' : '#ff5555';
    ctx.fillText(status.valid ? '✓ Circuit valide' : `✗ ${status.reason}`, 12, canvas.height - 12);
    ctx.restore();
  }

  nearestEdge(px, py) {
    const { cellSize, padding, cols, rows } = this;
    const fx = (px - padding) / cellSize;
    const fy = (py - padding) / cellSize;

    let best = null;
    let bestD = 0.45;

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
