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
  if (path) {
    circuit.fromPath(path);
  } else {
    renderer.status = { valid: false, reason: 'Génération échouée, réessayez' };
  }
  refresh();
});

document.getElementById('clear').addEventListener('click', () => {
  reset();
  refresh();
});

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
  if (!e.target.checked) renderer.hoveredEdge = null;
  refresh();
});

canvas.addEventListener('mousemove', e => {
  if (!renderer.editMode) return;
  const r = canvas.getBoundingClientRect();
  renderer.hoveredEdge = renderer.nearestEdge(e.clientX - r.left, e.clientY - r.top);
  refresh();
});

canvas.addEventListener('mouseleave', () => {
  renderer.hoveredEdge = null;
  refresh();
});

canvas.addEventListener('click', e => {
  if (!renderer.editMode) return;
  const r = canvas.getBoundingClientRect();
  const edge = renderer.nearestEdge(e.clientX - r.left, e.clientY - r.top);
  if (edge) {
    circuit.toggleEdge(edge.ax, edge.ay, edge.bx, edge.by);
    renderer.status = null;
    refresh();
  }
});

// Boot
reset();
const initPath = generate(getCols(), getRows());
if (initPath) circuit.fromPath(initPath);
refresh();
