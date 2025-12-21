/* ================= ELEMENTS ================= */
const board = document.getElementById("board");
const tray = document.getElementById("tray");
const scoreDiv = document.getElementById("score");
const bestScoreDiv = document.getElementById("bestScore");
const comboText = document.getElementById("comboText");
const gameOverDiv = document.getElementById("gameOver");

const settingsBtn = document.getElementById("settingsBtn");
const settingsPanel = document.getElementById("settingsPanel");
const musicToggle = document.getElementById("musicToggle");
const soundToggle = document.getElementById("soundToggle");
const closeSettings = document.getElementById("closeSettings");

/* ================= CONSTANTS ================= */
const SIZE = 8;

/* ================= STATE ================= */
let grid = Array(SIZE * SIZE).fill(0);
let trayItems = [];

let realScore = 0;
let displayScore = 0;
let bestScore = Number(localStorage.getItem("bestScore") || 0);

let dragEl = null;
let dragShape = null;
let dragId = null;
let snapIndex = null;

/* ================= AUDIO ================= */
let audioCtx = null;
let soundOn = true;
let musicOn = true;
let bgGain = null;

document.addEventListener("pointerdown", () => {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    audioCtx.resume();
    startBGMusic();
  }
}, { once: true });

function playFX(freq, dur = 0.08) {
  if (!audioCtx || !soundOn) return;
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.frequency.value = freq;
  g.gain.value = 0.12;
  o.connect(g); g.connect(audioCtx.destination);
  o.start(); o.stop(audioCtx.currentTime + dur);
}

function vibrate(p) {
  if (navigator.vibrate && soundOn) navigator.vibrate(p);
}

function startBGMusic() {
  bgGain = audioCtx.createGain();
  bgGain.gain.value = musicOn ? 0.04 : 0;
  const o1 = audioCtx.createOscillator();
  const o2 = audioCtx.createOscillator();
  o1.frequency.value = 96;
  o2.frequency.value = 192;
  o1.connect(bgGain); o2.connect(bgGain);
  bgGain.connect(audioCtx.destination);
  o1.start(); o2.start();
}

/* ================= SETTINGS ================= */
settingsBtn.onclick = () => settingsPanel.classList.remove("hidden");
closeSettings.onclick = () => settingsPanel.classList.add("hidden");

musicToggle.onclick = () => {
  musicOn = !musicOn;
  musicToggle.textContent = musicOn ? "🎵 Music: ON" : "🎵 Music: OFF";
  if (bgGain) bgGain.gain.value = musicOn ? 0.04 : 0;
};

soundToggle.onclick = () => {
  soundOn = !soundOn;
  soundToggle.textContent = soundOn ? "🔊 Sound: ON" : "🔊 Sound: OFF";
};

/* ================= SHAPES ================= */
const SHAPES = [
  [[1]], [[1,1]], [[1],[1]],
  [[1,1,1]], [[1],[1],[1]],
  [[1,1,1,1]], [[1],[1],[1],[1]],
  [[1,1,1,1,1]], [[1],[1],[1],[1],[1]],
  [[1,1],[1,1]],
  [[1,1,1],[0,1,0]],
  [[1,0],[1,1],[1,0]],
  [[1,0],[1,0],[1,1]],
  [[0,1],[0,1],[1,1]],
  [[1,1],[1,0],[1,0]],
  [[1,1],[0,1],[0,1]]
];

/* ================= INIT ================= */
init();
animateScore();

function init() {
  board.innerHTML = "";
  tray.innerHTML = "";
  grid.fill(0);
  trayItems = [];

  realScore = displayScore = 0;
  scoreDiv.textContent = "Score: 0";
  bestScoreDiv.textContent = "Best: " + bestScore;
  comboText.textContent = "";
  gameOverDiv.classList.add("hidden");

  for (let i = 0; i < SIZE * SIZE; i++) {
    const c = document.createElement("div");
    c.className = "cell";
    board.appendChild(c);
  }

  prefillBoard();     // ✅ pre-filled start
  generateTray();
}

/* ================= PREFILL ================= */
function prefillBoard() {
  const fillTarget = Math.floor(SIZE * SIZE * 0.25);
  let filled = 0;

  while (filled < fillTarget) {
    const i = Math.floor(Math.random() * SIZE * SIZE);
    if (grid[i]) continue;

    grid[i] = 1;
    const r = Math.floor(i / SIZE);
    const c = i % SIZE;

    let rowFull = true, colFull = true;
    for (let k = 0; k < SIZE; k++) {
      if (!grid[r * SIZE + k]) rowFull = false;
      if (!grid[k * SIZE + c]) colFull = false;
    }

    if (rowFull || colFull) {
      grid[i] = 0;
    } else {
      board.children[i].classList.add("filled");
      filled++;
    }
  }
}

/* ================= SCORE ================= */
function addScore(v) {
  realScore += v;
  if (realScore > bestScore) {
    bestScore = realScore;
    localStorage.setItem("bestScore", bestScore);
    bestScoreDiv.textContent = "Best: " + bestScore;
  }
}

function animateScore() {
  if (displayScore < realScore) {
    displayScore += Math.max(1, Math.ceil((realScore - displayScore) / 8));
    scoreDiv.textContent = "Score: " + displayScore;
  }
  requestAnimationFrame(animateScore);
}

function showCombo(txt) {
  comboText.textContent = txt;
  comboText.classList.remove("show");
  void comboText.offsetWidth;
  comboText.classList.add("show");
}

/* ================= TRAY ================= */
function pickShape() {
  return SHAPES[Math.floor(Math.random() * SHAPES.length)];
}

function generateTray() {
  tray.innerHTML = "";
  trayItems = [];
  for (let i = 0; i < 3; i++) {
    const shape = pickShape();
    const id = crypto.randomUUID();
    const el = makeTrayBlock(shape, id);
    trayItems.push({ id, shape, el });
    tray.appendChild(el);
  }
}

function makeTrayBlock(shape, id) {
  const b = document.createElement("div");
  b.className = "tray-block";
  b.style.gridTemplateColumns = `repeat(${shape[0].length},1fr)`;
  shape.flat().forEach(v => {
    const c = document.createElement("div");
    c.className = "tray-cell";
    if (!v) c.style.visibility = "hidden";
    b.appendChild(c);
  });
  b.onpointerdown = e => startDrag(e, shape, id, b);
  return b;
}

/* ================= DRAG ================= */
function resetHighlights() {
  document.querySelectorAll(".cell.preview,.cell.will-clear")
    .forEach(c => c.classList.remove("preview","will-clear"));
}

function startDrag(e, shape, id, src) {
  resetHighlights();
  snapIndex = null;
  dragShape = shape;
  dragId = id;

  dragEl = src.cloneNode(true);
  dragEl.classList.add("dragging");
  document.body.appendChild(dragEl);

  moveDrag(e);
  document.onpointermove = moveDrag;
  document.onpointerup = endDrag;
}

function moveDrag(e) {
  dragEl.style.left = e.clientX - dragEl.offsetWidth / 2 + "px";
  dragEl.style.top = e.clientY - dragEl.offsetHeight / 2 + "px";
  computeSnap();
}

function endDrag() {
  resetHighlights();

  if (snapIndex !== null && canPlace(dragShape, snapIndex)) {
    place(dragShape, snapIndex);
    addScore(10);
    playFX(520);
    vibrate(20);

    const lines = clearLines();
    if (lines === 1) showCombo("Nice!");
    else if (lines === 2) showCombo("Great!");
    else if (lines >= 3) showCombo("Awesome!");

    trayItems = trayItems.filter(t => t.id !== dragId);
    tray.innerHTML = "";
    trayItems.forEach(t => tray.appendChild(t.el));

    if (trayItems.length === 0) generateTray();
    if (!canPlaceAny()) gameOverDiv.classList.remove("hidden");
  }

  dragEl.remove();
  document.onpointermove = document.onpointerup = null;
}

/* ================= SNAP ================= */
function computeSnap() {
  resetHighlights();
  snapIndex = null;

  const br = board.getBoundingClientRect();
  const dr = dragEl.getBoundingClientRect();
  if (dr.bottom < br.top || dr.top > br.bottom) return;

  const cw = br.width / SIZE;
  const ch = br.height / SIZE;

  for (let r = 0; r < SIZE; r++) {
    for (let c = 0; c < SIZE; c++) {
      const idx = r * SIZE + c;
      const cx = br.left + c * cw;
      const cy = br.top + r * ch;

      if (
        dr.left < cx + cw &&
        dr.right > cx &&
        dr.top < cy + ch &&
        dr.bottom > cy &&
        canPlace(dragShape, idx)
      ) {
        snapIndex = idx;
        showPreview(idx);
        highlightWillClear(idx);
        return;
      }
    }
  }
}

function showPreview(idx) {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;
  dragShape.forEach((row,i)=>row.forEach((v,j)=>{
    if(v) board.children[(r0+i)*SIZE+(c0+j)]?.classList.add("preview");
  }));
}

function highlightWillClear(idx) {
  const temp = [...grid];
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;

  dragShape.forEach((row,i)=>row.forEach((v,j)=>{
    if(v) temp[(r0+i)*SIZE+(c0+j)] = 1;
  }));

  for (let r = 0; r < SIZE; r++)
    if (temp.slice(r*SIZE,r*SIZE+SIZE).every(v=>v))
      for (let c = 0; c < SIZE; c++)
        board.children[r*SIZE+c].classList.add("will-clear");

  for (let c = 0; c < SIZE; c++) {
    let ok = true;
    for (let r = 0; r < SIZE; r++) if (!temp[r*SIZE+c]) ok = false;
    if (ok)
      for (let r = 0; r < SIZE; r++)
        board.children[r*SIZE+c].classList.add("will-clear");
  }
}

/* ================= BOARD ================= */
function canPlace(shape, idx) {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;
  for (let i=0;i<shape.length;i++)
    for (let j=0;j<shape[i].length;j++)
      if (shape[i][j]) {
        const r=r0+i, c=c0+j;
        if (r>=SIZE || c>=SIZE || grid[r*SIZE+c]) return false;
      }
  return true;
}

function place(shape, idx) {
  const r0 = Math.floor(idx / SIZE);
  const c0 = idx % SIZE;
  shape.forEach((row,i)=>row.forEach((v,j)=>{
    if(v){
      const p=(r0+i)*SIZE+(c0+j);
      grid[p]=1;
      board.children[p].classList.add("filled");
    }
  }));
}

/* ================= CLEAR ================= */
function clearLines() {
  const toClear = new Set();

  for (let r = 0; r < SIZE; r++) {
    let full = true;
    for (let c = 0; c < SIZE; c++)
      if (!grid[r*SIZE+c]) { full = false; break; }
    if (full) for (let c = 0; c < SIZE; c++) toClear.add(r*SIZE+c);
  }

  for (let c = 0; c < SIZE; c++) {
    let full = true;
    for (let r = 0; r < SIZE; r++)
      if (!grid[r*SIZE+c]) { full = false; break; }
    if (full) for (let r = 0; r < SIZE; r++) toClear.add(r*SIZE+c);
  }

  if (!toClear.size) return 0;

  const lines = Math.round(toClear.size / SIZE);
  toClear.forEach(i => clearCell(i));

  addScore(50 * lines);
  playFX(780,0.12);
  vibrate(40);

  return lines;
}

function clearCell(i) {
  grid[i] = 0;
  const cell = board.children[i];
  cell.classList.add("clearing");
  setTimeout(()=>cell.classList.remove("filled","clearing"),220);
}

/* ================= GAME OVER ================= */
function canPlaceAny() {
  return trayItems.some(t => grid.some((_,i)=>canPlace(t.shape,i)));
}

function restartGame() {
  init();
}
