(() => {
  "use strict";

  const SIZE = 8;
  const TYPES = ["⛸️", "🐷", "🍖", "🌹", "🎷", "💍"];
  const HOMELANDER = "🦸";
  const TOTAL_MOVES = 25;

  const boardEl = document.getElementById("board");
  const scoreEl = document.getElementById("score");
  const bestEl = document.getElementById("best");
  const movesEl = document.getElementById("moves");
  const messageEl = document.getElementById("message");
  const restartBtn = document.getElementById("restart");

  let grid = [];
  let score = 0;
  let moves = TOTAL_MOVES;
  let busy = false;
  let selected = null;

  function best() { return Number(localStorage.getItem("yoi-best") || 0); }
  function setBest(v) { localStorage.setItem("yoi-best", v); }

  function randType() { return TYPES[Math.floor(Math.random() * TYPES.length)]; }

  function buildGrid() {
    grid = [];
    for (let r = 0; r < SIZE; r++) {
      grid[r] = [];
      for (let c = 0; c < SIZE; c++) {
        let t;
        do {
          t = randType();
        } while (createsImmediateMatch(r, c, t));
        grid[r][c] = { type: t, special: false };
      }
    }
  }

  function createsImmediateMatch(r, c, t) {
    if (c >= 2 && grid[r][c - 1].type === t && grid[r][c - 2].type === t) return true;
    if (r >= 2 && grid[r - 1][c].type === t && grid[r - 2][c].type === t) return true;
    return false;
  }

  function render() {
    boardEl.innerHTML = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement("div");
        cell.className = "cell";
        cell.textContent = grid[r][c].type;
        if (grid[r][c].special) cell.classList.add("special");
        cell.dataset.r = r;
        cell.dataset.c = c;
        boardEl.appendChild(cell);
      }
    }
    scoreEl.textContent = score;
    movesEl.textContent = moves;
    bestEl.textContent = Math.max(best(), score);
  }

  function findMatches() {
    const matches = [];
    for (let r = 0; r < SIZE; r++) {
      let run = 1;
      for (let c = 1; c <= SIZE; c++) {
        const same = c < SIZE && grid[r][c].type === grid[r][c - 1].type && !grid[r][c].special;
        if (same) run++;
        else {
          if (run >= 3) for (let k = c - run; k < c; k++) matches.push([r, k]);
          run = 1;
        }
      }
    }
    for (let c = 0; c < SIZE; c++) {
      let run = 1;
      for (let r = 1; r <= SIZE; r++) {
        const same = r < SIZE && grid[r][c].type === grid[r - 1][c].type && !grid[r][c].special;
        if (same) run++;
        else {
          if (run >= 3) for (let k = r - run; k < r; k++) matches.push([k, c]);
          run = 1;
        }
      }
    }
    return matches;
  }

  function markSpecialCells(matches) {
    const rows = new Map();
    for (const [r, c] of matches) {
      if (!rows.has(r)) rows.set(r, []);
      rows.get(r).push(c);
    }
    const specials = [];
    for (const [r, cs] of rows) {
      if (cs.length >= 4) specials.push([r, cs[0]]);
    }
    return specials;
  }

  function clearCells(cells) {
    const set = new Set(cells.map(([r, c]) => r + "," + c));
    for (const [r, c] of set) {
      grid[r][c].type = null;
    }
    return set;
  }

  function collapse() {
    for (let c = 0; c < SIZE; c++) {
      let write = SIZE - 1;
      for (let r = SIZE - 1; r >= 0; r--) {
        if (grid[r][c].type !== null) {
          grid[write][c] = grid[r][c];
          write--;
        }
      }
      for (let r = write; r >= 0; r--) {
        grid[r][c] = { type: randType(), special: false };
      }
    }
  }

  function homelanderBlast(r, c) {
    const cells = [];
    for (let k = 0; k < SIZE; k++) {
      cells.push([r, k], [k, c]);
    }
    return cells;
  }

  function sleep(ms) { return new Promise(res => setTimeout(res, ms)); }

  function cellAt(r, c) {
    return boardEl.children[r * SIZE + c];
  }

  async function resolveBoard() {
    let cascade = 0;
    for (;;) {
      const matches = findMatches();
      if (!matches.length) break;
      cascade++;
      const specials = markSpecialCells(matches);
      score += matches.length * 10 * cascade;
      const allCells = [...matches];
      for (const [sr, sc] of specials) {
        allCells.push(...homelanderBlast(sr, sc));
      }
      const set = clearCells(allCells);
      for (const key of set) {
        const [r, c] = key.split(",").map(Number);
        const el = cellAt(r, c);
        if (el) {
          el.classList.add(specials.some(([sr, sc]) => sr === r && sc === c) ? "laser" : "clearing");
        }
      }
      messageEl.textContent = specials.length
        ? "🦸 Хоумлендер: «Вы не герои. Я — герой!» 👁️🔥"
        : cascade > 1 ? "Каскад x" + cascade + "!" : "";
      await sleep(320);
      collapse();
      render();
      await sleep(120);
    }
    if (score > best()) setBest(score);
    render();
  }

  function swap(a, b) {
    const tmp = grid[a.r][a.c];
    grid[a.r][a.c] = grid[b.r][b.c];
    grid[b.r][b.c] = tmp;
  }

  function adjacent(a, b) {
    return Math.abs(a.r - b.r) + Math.abs(a.c - b.c) === 1;
  }

  function hasAnyValidMove() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (c + 1 < SIZE) {
          swap({ r, c }, { r, c: c + 1 });
          const ok = findMatches().length > 0;
          swap({ r, c }, { r, c: c + 1 });
          if (ok) return true;
        }
        if (r + 1 < SIZE) {
          swap({ r, c }, { r: r + 1, c });
          const ok = findMatches().length > 0;
          swap({ r, c }, { r: r + 1, c });
          if (ok) return true;
        }
      }
    }
    return false;
  }

  async function onCellClick(e) {
    if (busy) return;
    const cell = e.target.closest(".cell");
    if (!cell) return;
    const pos = { r: Number(cell.dataset.r), c: Number(cell.dataset.c) };

    if (!selected) {
      selected = pos;
      cell.classList.add("selected");
      return;
    }
    const prevEl = cellAt(selected.r, selected.c);
    prevEl.classList.remove("selected");
    if (!adjacent(selected, pos)) {
      selected = pos;
      cell.classList.add("selected");
      return;
    }
    busy = true;
    const a = selected;
    selected = null;
    swap(a, pos);
    render();
    await sleep(150);
    if (!findMatches().length) {
      swap(a, pos);
      render();
      messageEl.textContent = "Виктор: «Покажи мне агапэ… а не это.»";
      busy = false;
      return;
    }
    moves--;
    score += 0;
    await resolveBoard();
    if (!hasAnyValidMove()) {
      messageEl.textContent = "Нет ходов — лёд заливаем заново!";
      buildGrid();
      render();
    }
    if (moves <= 0) {
      messageEl.textContent = "Финал! Твой счёт: " + score + " 💍";
      busy = true;
      return;
    }
    busy = false;
  }

  function newGame() {
    score = 0;
    moves = TOTAL_MOVES;
    busy = false;
    selected = null;
    messageEl.textContent = "";
    buildGrid();
    render();
  }

  boardEl.addEventListener("click", onCellClick);
  restartBtn.addEventListener("click", newGame);

  newGame();
})();
