import { Circuit } from './circuit.js';
import { generate } from './generator.js';
import { Renderer } from './renderer.js';

const canvas = document.getElementById('canvas');
const renderer = new Renderer(canvas);
let circuit = new Circuit(10, 10);
renderer.circuit = circuit;

function getCols() { return parseInt(document.getElementById('cols').value) || 10; }
function getRows() { return parseInt(document.getElementById('rows').value) || 10; }
function refresh() { renderer.render(); }

function reset() {
  const c = getCols(), r = getRows();
  renderer.setup(c, r);
  circuit = new Circuit(c, r);
  renderer.circuit = circuit;
  renderer.status = null;
}

document.getElementById('generate').addEventListener('click', () => {
  reset();
  const path = generate(getCols(), getRows());
  if (path) circuit.fromPath(path);
  else renderer.status = { valid: false, reason: 'Génération échouée, réessayez' };
  refresh();
});

document.getElementById('clear').addEventListener('click', () => { reset(); refresh(); });

document.getElementById('validate').addEventListener('click', () => {
  renderer.status = circuit.validate();
  refresh();
});

document.getElementById('show-grid').addEventListener('change', e => {
  renderer.showGrid = e.target.checked;
  refresh();
});

document.getElementById('edit-mode').addEventListener('change', e => {
  renderer.editMode = e.target.checked;
  canvas.style.cursor = e.target.checked ? 'crosshair' : 'default';
  if (!e.target.checked) { renderer.hoverTarget = null; renderer.dragState = null; }
  refresh();
});

// ─── Drag interaction ───────────────────────────────────────────────────────

let pointerStart = null; // { px, py, target }
let dragging = false;

const DRAG_THRESHOLD = 5; // px

canvas.addEventListener('mousedown', e => {
  if (!renderer.editMode) return;
  const r = canvas.getBoundingClientRect();
  const px = e.clientX - r.left, py = e.clientY - r.top;
  const target = renderer.findTarget(px, py);
  if (!target) return;

  pointerStart = { px, py, target };
  dragging = false;
  renderer.hoverTarget = null;
  e.preventDefault();
});

canvas.addEventListener('mousemove', e => {
  if (!renderer.editMode) return;
  const r = canvas.getBoundingClientRect();
  const mx = e.clientX - r.left, my = e.clientY - r.top;

  if (!pointerStart) {
    // Hover: update cursor based on what's under the mouse
    const t = renderer.findTarget(mx, my);
    renderer.hoverTarget = t;
    if (t?.type === 'edge' && circuit.hasEdge(t.edge.ax, t.edge.ay, t.edge.bx, t.edge.by))
      canvas.style.cursor = 'grab';
    else if (t?.type === 'node' && circuit.getCornerTarget(t.node.x, t.node.y))
      canvas.style.cursor = 'grab';
    else
      canvas.style.cursor = 'crosshair';
    refresh();
    return;
  }

  const dx = mx - pointerStart.px, dy = my - pointerStart.py;
  const dist = Math.hypot(dx, dy);

  if (!dragging && dist < DRAG_THRESHOLD) return;
  dragging = true;
  canvas.style.cursor = 'grabbing';

  const { target } = pointerStart;

  if (target.type === 'edge' && circuit.hasEdge(target.edge.ax, target.edge.ay, target.edge.bx, target.edge.by)) {
    const isH = target.edge.ay === target.edge.by;
    const perpPx = isH ? dy : dx;
    const perpDir = perpPx > renderer.cellSize * 0.25 ? 1 : perpPx < -renderer.cellSize * 0.25 ? -1 : 0;
    renderer.dragState = { type: 'segment', edge: target.edge, perpDir };

  } else if (target.type === 'node') {
    renderer.dragState = { type: 'corner', node: target.node };
  }

  refresh();
});

canvas.addEventListener('mouseup', e => {
  if (!renderer.editMode) return;
  const r = canvas.getBoundingClientRect();

  if (pointerStart && !dragging) {
    // Click: toggle edge
    const edge = renderer.nearestEdge(e.clientX - r.left, e.clientY - r.top);
    if (edge) {
      circuit.toggleEdge(edge.ax, edge.ay, edge.bx, edge.by);
      renderer.status = null;
    }
  } else if (renderer.dragState) {
    const { dragState } = renderer;

    if (dragState.type === 'segment' && dragState.perpDir !== 0) {
      const { edge: { ax, ay, bx, by }, perpDir } = dragState;
      circuit.slideSegment(ax, ay, bx, by, perpDir);
      renderer.status = null;
    } else if (dragState.type === 'corner') {
      circuit.moveCorner(dragState.node.x, dragState.node.y);
      renderer.status = null;
    }
  }

  pointerStart = null;
  dragging = false;
  renderer.dragState = null;
  renderer.hoverTarget = null;
  canvas.style.cursor = 'crosshair';
  refresh();
});

canvas.addEventListener('mouseleave', () => {
  renderer.hoverTarget = null;
  if (!dragging) { pointerStart = null; renderer.dragState = null; }
  refresh();
});

// ─── Boot ───────────────────────────────────────────────────────────────────
reset();
const initPath = generate(getCols(), getRows());
if (initPath) circuit.fromPath(initPath);
refresh();
