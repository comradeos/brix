// додає відображення ігрового поля, рахунку та стану раунду
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { WIDTH, HEIGHT, drawSprite } = Brix.grid;

  // написи й підказки для кожного стану раунду
  const modes = {
    ready: { label: "READY", displayLabel: "BRIX", hint: "to start" },
    playing: { label: "PLAY" },
    paused: { label: "PAUSED", title: "PAUSED", hint: "to resume" },
    over: { label: "END", title: "GAME OVER", hint: "to play again" },
  };
  // кольори зовнішньої та внутрішньої частин клітинки для різних станів
  const phases = {
    dark: ["#384a32", "#6b7b52"],
    light: ["#4c6240", "#a6b47c"],
    ghost: ["#83916065", "#a6b47c"],
    target: ["#2d3c29", "#cedb9e"],
  };

  // створює контролер екрана та під'єднує його до ігрового поля
  Brix.createScreen = function createScreen() {
    // елементи поля, підказок і лічильників
    const playfield = document.getElementById("playfield");
    const board = document.getElementById("board");
    const context = board.getContext("2d");
    const overlay = document.getElementById("screen-overlay");
    const overlayTitle = document.getElementById("screen-title");
    const keyboardHint = document.getElementById("keyboard-hint");
    const touchHint = document.getElementById("touch-hint");
    const scoreLabel = document.getElementById("score");
    const bestLabel = document.getElementById("best");
    const levelLabel = document.getElementById("level");
    const modeLabel = document.getElementById("screen-mode");
    const announcement = document.getElementById("announcement");
    const cellSize = board.height / HEIGHT;
    let canvasColumns = WIDTH;

    // малює клітинку потрібного кольору в межах поля
    function drawCell(x, y, phase = "dark") {
      const isOutsideBoard = x < 0 || y < 0 || x >= canvasColumns || y >= HEIGHT;
      if (isOutsideBoard) {
        return;
      }

      const [edge, center] = phases[phase];
      const left = x * cellSize;
      const top = y * cellSize;

      context.fillStyle = edge;
      context.fillRect(left + 1, top + 1, cellSize - 2, cellSize - 2);
      context.fillStyle = center;
      context.fillRect(left + 4, top + 4, cellSize - 8, cellSize - 8);
    }

    // операції малювання, які використовують ігри
    const painter = {
      cell: drawCell,
      // зафарбовує прямокутну ділянку й за потреби додає рамку
      area(x, y, width, height, outline = false) {
        const left = x * cellSize;
        const top = y * cellSize;
        const pixelWidth = width * cellSize;
        const pixelHeight = height * cellSize;

        context.fillStyle = "#61704a16";
        context.fillRect(left, top, pixelWidth, pixelHeight);
        if (outline) {
          context.strokeStyle = "#57674884";
          context.strokeRect(left + .5, top + .5, pixelWidth - 1, pixelHeight - 1);
        }
      },
      // малює напівпрозорий піксельний фрагмент поверх поля
      fragment(x, y, width, height, opacity, phase = "dark") {
        const left = Math.round(x * cellSize);
        const top = Math.round(y * cellSize);
        const pixelWidth = Math.max(1, Math.round(width * cellSize));
        const pixelHeight = Math.max(1, Math.round(height * cellSize));
        const previousAlpha = context.globalAlpha;

        context.globalAlpha = opacity;
        context.fillStyle = phases[phase][0];
        context.fillRect(left, top, pixelWidth, pixelHeight);
        context.globalAlpha = previousAlpha;
      },
    };

    // налаштовує ширину поля й малює заставку або поточний стан гри
    function drawBoard(game, state, mode) {
      canvasColumns = game.columns?.(state) ?? WIDTH;
      const canvasWidth = canvasColumns * cellSize;
      if (board.width !== canvasWidth) {
        board.width = canvasWidth;
      }

      context.clearRect(0, 0, board.width, board.height);
      if (mode === "ready") {
        const sprite = game.sprite;
        const centerOffset = (canvasColumns - sprite[0].length) / 2;
        // центрує клітинку заставки й добирає її відтінок
        const logoCell = (x, y) => {
          drawCell(x + centerOffset, y, (x + y) % 4 === 0 ? "light" : "dark");
        };
        drawSprite(sprite, logoCell, 0, 2);
        return;
      }
      game.draw(state, painter);
    }

    // змінює текст елемента лише тоді, коли значення відрізняється
    function writeText(element, value) {
      if (element.textContent !== value) {
        element.textContent = value;
      }
    }

    // записує рахунок, рекорд і рівень з початковими нулями
    function drawStats(state, bestScore) {
      const highestScore = Math.max(state.score, bestScore);
      const scoreText = String(state.score).padStart(4, "0");
      const bestText = String(highestScore).padStart(4, "0");
      const levelText = String(state.level).padStart(2, "0");

      writeText(scoreLabel, scoreText);
      writeText(bestLabel, bestText);
      writeText(levelLabel, levelText);
    }

    // оновлює лічильники та перемальовує поле одним викликом
    function draw(game, state, mode, bestScore) {
      drawStats(state, bestScore);
      drawBoard(game, state, mode);
    }

    // оновлює індикатор стану, підказки й повідомлення для скринрідера
    function updateMode(game, state, mode) {
      const view = modes[mode];
      modeLabel.textContent = view.displayLabel ?? view.label;
      overlay.hidden = mode === "playing";
      overlay.dataset.mode = mode;
      overlayTitle.textContent = view.title ?? game.name.toUpperCase();
      if (view.hint) {
        keyboardHint.textContent = `Enter ${view.hint}`;
        touchHint.textContent = `Tap ${view.hint}`;
      }
      announcement.textContent = `${game.name}. ${view.label}.` +
                                 (mode === "over" ? ` Score: ${state.score}.` : "");
    }

    // елементи екрана та команди для контролера аркади
    return {
      board,
      playfield,
      draw,
      drawBoard,
      updateMode,
      // переводить фокус на поле без прокручування сторінки
      focus: () => board.focus({ preventScroll: true }),
      // додає назву вибраної гри до доступного підпису поля
      setGame: (game) => board.setAttribute("aria-label", `${game.name} playfield`),
    };
  };
})();
