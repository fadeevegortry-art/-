(() => {
  "use strict";

  const SIZE = 8;
  const TYPES = ["⛸️", "🐷", "🍖", "🌹", "🎷", "💍"];
  const TOTAL_MOVES = 25;
  const SWIPE_RATIO = 0.35;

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
  let dragStart = null;
  let dragHandled = false;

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
        grid[r][c] = { type: t };
      }
    }
  }

  function createsImmediateMatch(r, c, t) {
    if (c >= 2 && grid[r][c - 1].type === t && grid[r][c - 2].type === t) return true;
    if (r >= 2 && grid[r - 1][c].type === t && grid[r - 2][c].type === t) return true;
    return false;
  }

  function render(animateDrop) {
    boardEl.innerHTML = "";
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        const cell = document.createElement("div");
        cell.className = "cell" + (animateDrop ? " drop" : "");
        cell.style.animationDelay = (r * 25) + "ms";
        cell.textContent = grid[r][c].type;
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
        const same = c < SIZE && grid[r][c].type === grid[r][c - 1].type;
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
        const same = r < SIZE && grid[r][c].type === grid[r - 1][c].type;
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
    for (const key of set) {
      const [r, c] = key.split(",").map(Number);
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
        grid[r][c] = { type: randType() };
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

  function showBeam(r, c) {
    const cell = cellAt(r, c);
    if (!cell) return;
    const h = document.createElement("div");
    h.className = "beam beam-h";
    h.style.top = (cell.offsetTop + cell.offsetHeight / 2) + "px";
    const v = document.createElement("div");
    v.className = "beam beam-v";
    v.style.left = (cell.offsetLeft + cell.offsetWidth / 2) + "px";
    boardEl.appendChild(h);
    boardEl.appendChild(v);
  }

  function hideBeams() {
    boardEl.querySelectorAll(".beam").forEach(b => b.remove());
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
      for (const [r, c] of matches) {
        const el = cellAt(r, c);
        if (el) el.classList.add("marked");
      }
      messageEl.textContent = specials.length
        ? "🦸 Хоумлендер: «Вы не герои. Я — герой!» 👁️🔥"
        : cascade > 1 ? "Каскад x" + cascade + "!" : "";
      await sleep(150);
      for (const [sr, sc] of specials) {
        const el = cellAt(sr, sc);
        if (el) {
          el.textContent = "🦸";
          el.classList.remove("marked");
          el.classList.add("homelander");
        }
      }
      if (specials.length) {
        await sleep(600);
        for (const [sr, sc] of specials) {
          showBeam(sr, sc);
        }
        await sleep(450);
        hideBeams();
      }
      for (const key of set) {
        const [r, c] = key.split(",").map(Number);
        const el = cellAt(r, c);
        if (el) {
          el.classList.remove("marked");
          el.classList.add(specials.some(([sr, sc]) => sr === r && sc === c) ? "laser" : "clearing");
        }
      }
      await sleep(250);
      collapse();
      render(true);
      await sleep(150);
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

  function clearSelection() {
    if (selected) {
      const el = cellAt(selected.r, selected.c);
      if (el) el.classList.remove("selected");
      selected = null;
    }
  }

  async function tryMove(a, b) {
    busy = true;
    swap(a, b);
    render();
    await sleep(150);
    if (!findMatches().length) {
      swap(a, b);
      render();
      messageEl.textContent = "Виктор: «Покажи мне агапэ… а не это.»";
      busy = false;
      return;
    }
    moves--;
    await resolveBoard();
    if (!hasAnyValidMove()) {
      messageEl.textContent = "Нет ходов — лёд заливаем заново!";
      buildGrid();
      render(true);
      await sleep(400);
    }
    if (moves <= 0) {
      showGameOver();
      return;
    }
    busy = false;
  }

  const gameoverModalEl = document.getElementById("gameover-modal");
  const playAgainBtn = document.getElementById("play-again");

  function showGameOver() {
    busy = true;
    const prevBest = best();
    if (score > prevBest) setBest(score);
    const flavor = score >= 2000
      ? "💍 Виктор: «Ты показал мне лучшее выступление в моей жизни!»"
      : score >= 1000
        ? "⛸️ Юрий: «Я сам выбрал этот лёд — и я его покорил!»"
        : "🐷 Вичан: «В следующий раз точно кацудон!»";
    document.getElementById("final-flavor").textContent = flavor;
    document.getElementById("final-score").textContent = score;
    document.getElementById("final-best").textContent = Math.max(prevBest, score);
    document.getElementById("final-record").classList.toggle("hidden", score <= prevBest);
    gameoverModalEl.classList.remove("hidden");
  }

  function posFromCell(el) {
    return { r: Number(el.dataset.r), c: Number(el.dataset.c) };
  }

  function onPointerDown(e) {
    if (busy || e.button > 0) return;
    const cell = e.target.closest(".cell");
    if (!cell) return;
    dragStart = { x: e.clientX, y: e.clientY, pos: posFromCell(cell) };
    dragHandled = false;
  }

  function onPointerMove(e) {
    if (!dragStart || dragHandled || busy) return;
    const rect = boardEl.getBoundingClientRect();
    const cellSize = rect.width / SIZE;
    const dx = e.clientX - dragStart.x;
    const dy = e.clientY - dragStart.y;
    if (Math.abs(dx) < cellSize * SWIPE_RATIO && Math.abs(dy) < cellSize * SWIPE_RATIO) return;
    const start = dragStart.pos;
    let target;
    if (Math.abs(dx) > Math.abs(dy)) {
      target = { r: start.r, c: start.c + (dx > 0 ? 1 : -1) };
    } else {
      target = { r: start.r + (dy > 0 ? 1 : -1), c: start.c };
    }
    if (target.r < 0 || target.r >= SIZE || target.c < 0 || target.c >= SIZE) return;
    dragHandled = true;
    clearSelection();
    dragStart = null;
    tryMove(start, target);
  }

  function onPointerUp(e) {
    if (!dragStart) return;
    const start = dragStart;
    dragStart = null;
    if (dragHandled || busy) return;
    const cell = e.target.closest(".cell");
    if (cell) handleClick(posFromCell(cell));
    else if (selected) {
      cellAt(start.pos.r, start.pos.c).classList.remove("selected");
      selected = null;
    }
  }

  function handleClick(pos) {
    if (busy) return;
    if (!selected) {
      selected = pos;
      const el = cellAt(pos.r, pos.c);
      if (el) el.classList.add("selected");
      return;
    }
    const prevEl = cellAt(selected.r, selected.c);
    prevEl.classList.remove("selected");
    if (!adjacent(selected, pos)) {
      selected = pos;
      const el = cellAt(pos.r, pos.c);
      if (el) el.classList.add("selected");
      return;
    }
    const a = selected;
    selected = null;
    tryMove(a, pos);
  }

  function newGame() {
    score = 0;
    moves = TOTAL_MOVES;
    busy = false;
    selected = null;
    dragStart = null;
    usedShuffle = false;
    usedAgape = false;
    messageEl.textContent = "";
    buildGrid();
    render(true);
    updateAbilityButtons();
  }

  function findValidMove() {
    for (let r = 0; r < SIZE; r++) {
      for (let c = 0; c < SIZE; c++) {
        if (c + 1 < SIZE) {
          swap({ r, c }, { r, c: c + 1 });
          const ok = findMatches().length > 0;
          swap({ r, c }, { r, c: c + 1 });
          if (ok) return [{ r, c }, { r, c: c + 1 }];
        }
        if (r + 1 < SIZE) {
          swap({ r, c }, { r: r + 1, c });
          const ok = findMatches().length > 0;
          swap({ r, c }, { r: r + 1, c });
          if (ok) return [{ r, c }, { r: r + 1, c }];
        }
      }
    }
    return null;
  }

  let usedShuffle = false;
  let usedAgape = false;
  const modalEl = document.getElementById("ability-modal");
  const abilitiesBtn = document.getElementById("abilities");
  const closeModalBtn = document.getElementById("close-modal");

  function updateAbilityButtons() {
    modalEl.querySelectorAll("[data-ability]").forEach(btn => {
      if (btn.dataset.ability === "shuffle") btn.disabled = usedShuffle;
      if (btn.dataset.ability === "agape") btn.disabled = usedAgape;
    });
  }

  async function useHint() {
    const move = findValidMove();
    if (!move) {
      messageEl.textContent = "Ходов нет… поле само перемешается!";
      await useShuffle(true);
      return;
    }
    for (const pos of move) {
      const el = cellAt(pos.r, pos.c);
      if (el) el.classList.add("marked");
    }
    messageEl.textContent = "🐷 Юрий: «Попробуй вот эти два!»";
    await sleep(1500);
    for (const pos of move) {
      const el = cellAt(pos.r, pos.c);
      if (el) el.classList.remove("marked");
    }
  }

  async function useShuffle(free) {
    if (!free) {
      if (usedShuffle || busy) return;
      usedShuffle = true;
    }
    do {
      buildGrid();
    } while (!hasAnyValidMove());
    render(true);
    messageEl.textContent = "🎷 Уррийо: «Вращение льда!»";
    await sleep(400);
    await resolveBoard();
    updateAbilityButtons();
  }

  function useAgape() {
    if (usedAgape || busy) return;
    usedAgape = true;
    moves += 5;
    render();
    messageEl.textContent = "🌹 Агапэ: +5 ходов!";
    updateAbilityButtons();
  }

  function onAbility(e) {
    const btn = e.target.closest("[data-ability]");
    if (!btn || busy) return;
    if (btn.dataset.ability === "hint") useHint();
    if (btn.dataset.ability === "shuffle") useShuffle(false);
    if (btn.dataset.ability === "agape") useAgape();
  }

  abilitiesBtn.addEventListener("click", () => {
    updateAbilityButtons();
    modalEl.classList.remove("hidden");
  });
  closeModalBtn.addEventListener("click", () => modalEl.classList.add("hidden"));
  modalEl.addEventListener("click", e => {
    if (e.target === modalEl) modalEl.classList.add("hidden");
  });
  modalEl.addEventListener("click", onAbility);

  boardEl.addEventListener("pointerdown", onPointerDown);
  boardEl.addEventListener("pointermove", onPointerMove);
  boardEl.addEventListener("pointerup", onPointerUp);
  boardEl.addEventListener("pointercancel", () => { dragStart = null; });
  restartBtn.addEventListener("click", newGame);
  playAgainBtn.addEventListener("click", () => {
    gameoverModalEl.classList.add("hidden");
    newGame();
  });

  newGame();
})();
