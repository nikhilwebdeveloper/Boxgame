const board = document.getElementById("board");
const tray = document.getElementById("tray");
const scoreDiv = document.getElementById("score");
const gameOverDiv = document.getElementById("gameOver");

const SIZE = 8;
let grid = Array(SIZE * SIZE).fill(0);
let score = 0;
let trayBlocks = [];

let dragEl = null;
let dragShape = null;
let sourceBlock = null;
let snapIndex = null;

const SHAPES = [
  [[1]],
  [[1,1]],
  [[1],[1]],
  [[1,1,1]],
  [[1],[1],[1]],
  [[1,1],[1,1]],
  [[1,0],[1,1]],
  [[0,1],[1,1]],
  [[1,1,0],[0,1,1]]
];

init();

/* ---------- INIT ---------- */
function init() {
  board.innerHTML = "";
  tray.innerHTML = "";
  grid.fill(0);
  score = 0;
  updateScore();
  gameOverDiv.classList.add("hidden");

  for (let i = 0; i < SIZE * SIZE; i++) {
    const c = document.createElement("div");
    c.className = "cell";
    board.appendChild(c);
  }
  generateTray();
}

function updateScore() {
  scoreDiv.textContent = "Score: " + score;
}

/* ---------- TRAY ---------- */
function generateTray() {
  tray.innerHTML = "";
  trayBlocks = [];

  for (let i = 0; i < 3; i++) {
    const shape = SHAPES[Math.floor(Math.random() * SHAPES.length)];
    trayBlocks.push(shape);
    tray.appendChild(makeTrayBlock(shape));
  }
}

function makeTrayBlock(shape) {
  const b = document.createElement("div");
  b.className = "tray-block";
  b.style.gridTemplateColumns = `repeat(${shape[0].length}, 1fr)`;

  shape.flat().forEach(v => {
    const c = document.createElement("div");
    c.className = "tray-cell";
    if (!v) c.style.visibility = "hidden";
    b.appendChild(c);
  });

  b.onpointerdown = e => startDrag(e, shape, b);
  return b;
}

/* ---------- DRAG ---------- */
function startDrag(e, shape, src) {
  dragShape = shape;
  sourceBlock = src;
  snapIndex = null;

  dragEl = src.cloneNode(true);
  dragEl.classList.add("dragging");
  document.body.appendChild(dragEl);

  moveDrag(e);
  document.onpointermove = moveDrag;
  document.onpointerup = endDrag;
}

function moveDrag(e) {
  if (!dragEl) return;

  dragEl.style.left = e.clientX - dragEl.offsetWidth / 2 + "px";
  dragEl.style.top = e.clientY - dragEl.offsetHeight / 2 + "px";

  computeSnap();
}

function endDrag() {
  clearPreview();

  if (snapIndex !== null && canPlace(dragShape, snapIndex)) {
    place(dragShape, snapIndex);
    score += 10;
    clearLines();
    updateScore();

    sourceBlock.remove();
    trayBlocks = trayBlocks.filter(b => b !== dragShape);
    if (trayBlocks.length === 0) generateTray();
    if (!canPlaceAny()) gameOverDiv.classList.remove("hidden");
  }

  dragEl.remove();
  dragEl = dragShape = sourceBlock = null;
  document.onpointermove = document.onpointerup = null;
}

/* ---------- SNAP LOGIC (STRICT & CORRECT) ---------- */
function computeSnap() {
  clearPreview();
  snapIndex = null;

  const boardRect = board.getBoundingClientRect();
  const dragRect = dragEl.getBoundingClientRect();

  // 🔥 MAIN FIX: block ka top board ke andar hona chahiye
  if (dragRect.top > boardRect.bottom) return;
  if (dragRect.bottom < boardRect.top) return;

  const cellW = boardRect.width / SIZE;
  const cellH = boardRect.height / SIZE;

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const cx = boardRect.left + c * cellW;
      const cy = boardRect.top + r * cellH;

      if (
        dragRect.left < cx + cellW &&
        dragRect.right > cx &&
        dragRect.top < cy + cellH &&
        dragRect.bottom > cy
      ) {
        const idx = r * SIZE + c;
        if (canPlace(dragShape, idx)) {
          snapIndex = idx;
          showPreview(idx);
          return;
        }
      }
    }
  }
}

function showPreview(idx) {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;

  dragShape.forEach((row, i) => {
    row.forEach((v, j) => {
      if (v) {
        const p = (r0 + i) * SIZE + (c0 + j);
        board.children[p]?.classList.add("preview");
      }
    });
  });
}

function clearPreview() {
  document.querySelectorAll(".cell.preview")
    .forEach(c => c.classList.remove("preview"));
}

/* ---------- BOARD ---------- */
function canPlace(shape, idx) {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;

  for (let i = 0; i < shape.length; i++) {
    for (let j = 0; j < shape[i].length; j++) {
      if (shape[i][j]) {
        const r = r0 + i;
        const c = c0 + j;
        if (r >= SIZE || c >= SIZE) return false;
        if (grid[r * SIZE + c]) return false;
      }
    }
  }
  return true;
}

function place(shape, idx) {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;

  shape.forEach((row, i) =>
    row.forEach((v, j) => {
      if (v) {
        const p = (r0 + i) * SIZE + (c0 + j);
        grid[p] = 1;
        board.children[p].classList.add("filled");
      }
    })
  );
}

/* ---------- CLEAR ---------- */
function clearLines() {
  for (let r = 0; r < SIZE; r++) {
    if (grid.slice(r * SIZE, r * SIZE + SIZE).every(v => v)) {
      for (let c = 0; c < SIZE; c++) clearCell(r * SIZE + c);
      score += 50;
    }
  }

  for (let c = 0; c < SIZE; c++) {
    let ok = true;
    for (let r = 0; r < SIZE; r++)
      if (!grid[r * SIZE + c]) ok = false;
    if (ok) {
      for (let r = 0; r < SIZE; r++) clearCell(r * SIZE + c);
      score += 50;
    }
  }
}

function clearCell(i) {
  grid[i] = 0;
  board.children[i].classList.remove("filled");
}

function canPlaceAny() {
  return trayBlocks.some(s =>
    grid.some((_, i) => canPlace(s, i))
  );
}

function restartGame() {
  init();
}
