// реєструє правила та відображення гри shapes
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { WIDTH, HEIGHT, round, inside, randomIndex } = Brix.grid;
  const shapeCatalog = Brix.shapesCatalog;
  const lineEffects = Brix.shapesLineEffects;

  // допустимі значення ширини ігрового поля
  const stackWidths = [10, 12, 16, 20, 30, 40];

  // початкова ширина, набір фігур і ефект очищення рядків
  const defaultShapesSettings = {
    width: stackWidths[0],
    enabled: ["bar", "corner", "square", "tee", "zigzag", "cup"],
    lineClearAnimation: "none",
  };

  // знаходить позначені фігури в порядку каталогу
  function enabledShapes(enabled) {
    return shapeCatalog.filter(({ id }) => enabled.includes(id));
  }

  // збирає матриці фігур, позначених у налаштуваннях
  function shapePool({ enabled }) {
    const shapes = enabledShapes(enabled);
    return shapes.map(({ cells }) => cells);
  }

  // перевіряє ширину поля та залишає лише відомі ідентифікатори фігур
  function validateShapesSettings(value) {
    const { width = defaultShapesSettings.width, enabled } = value ?? {};
    const hasInvalidWidthOrShapeList = !stackWidths.includes(width) || !Array.isArray(enabled);
    
    if (hasInvalidWidthOrShapeList) {
      return null;
    }

    // список вибраних ідентифікаторів у порядку каталогу
    const shapes = enabledShapes(enabled);
    const selected = shapes.map(({ id }) => id);

    if (selected.length) {
      const animation = lineEffects.normalize(value?.lineClearAnimation);
      return { width, enabled: selected, lineClearAnimation: animation };
    }

    return null;
  }

  // замінює набір наступних фігур, коли вибір змінився
  function configureShapes(state, options) {
    const settings = validateShapesSettings(options) ?? defaultShapesSettings;
    if (state.lineClearAnimation !== settings.lineClearAnimation) {
      state.lineClearAnimation = settings.lineClearAnimation;
      state.lineEffects = [];
    }

    const pool = shapePool(settings);
    
    // зберігає чергу, коли фігури й порядок набору не змінилися
    const hasSameShapePool = pool.length === state.pool.length &&
                             pool.every((shape, i) => shape === state.pool[i]);

    if (hasSameShapePool) {
      return;
    }

    state.pool = pool;
    state.bag = [];
  }

  // повертає координати зайнятих клітинок фігури на полі
  function pieceCells(piece) {
    // список координат зайнятих клітинок
    const cells = [];

    for (const [rowIndex, row] of piece.shape.entries()) {
      const y = piece.y + rowIndex;

      for (const [columnIndex, cellValue] of row.entries()) {
        if (!cellValue) {
          continue;
        }

        const x = piece.x + columnIndex;

        // координати клітинки на ігровому полі
        const cell = { x, y };

        cells.push(cell);
      }
    }

    return cells;
  }

  // перевіряє, чи можна розмістити фігуру в заданій позиції
  function stackFits(state, piece) {
    // координати клітинок пробної фігури
    const cells = pieceCells(piece);
    for (const cell of cells) {
      if (!inside(cell, state.width)) {
        return false;
      }

      const { x, y } = cell;
      if (state.rows[y][x]) {
        return false;
      }
    }

    return true;
  }

  // бере фігуру з перемішаного набору й розміщує її вгорі поля
  function stackSpawn(state) {
    if (state.bag.length === 0) {
      state.bag = [...state.pool];

      for (let index = state.bag.length - 1; index > 0; index--) {
        const swap = randomIndex(index + 1);
        [state.bag[index], state.bag[swap]] = [state.bag[swap], state.bag[index]];
      }
    }

    const shape = state.bag.pop();
    
    // поточна фігура та координати її верхнього лівого кута
    state.piece = { shape, x: Math.floor((state.width - shape[0].length) / 2), y: 0 };
    state.over = !stackFits(state, state.piece);
  }

  // пересуває фігуру за умови, що нова позиція вільна
  function stackSlide(state, dx, dy) {
    // пробна позиція до перевірки зіткнень
    const piece = { ...state.piece, x: state.piece.x + dx, y: state.piece.y + dy };
    
    if (!stackFits(state, piece)) {
      return false;
    }
    
    state.piece = piece;
    return true;
  }

  // наближає центр фігури до стовпця під курсором
  function moveStackToColumn(state, column) {
    const { x, shape } = state.piece;
    const pieceWidth = shape[0].length;
    const centeredColumn = Math.round(column - pieceWidth / 2);
    const lastColumn = state.width - pieceWidth;
    const target = Math.max(0, Math.min(lastColumn, centeredColumn));
    const direction = Math.sign(target - x);

    // перевіряє проміжні стовпці, щоб фігура не проходила крізь блоки
    while (state.piece.x !== target) {
      if (!stackSlide(state, direction, 0)) {
        break;
      }
    }
    return state.piece.x !== x;
  }

  // знаходить найнижчу досяжну позицію, не рухаючи поточну фігуру
  function stackLanding(state) {
    // копія фігури для пошуку позиції приземлення
    const piece = { ...state.piece };
    while (stackFits(state, { ...piece, y: piece.y + 1 })) {
      piece.y++;
    }
    return piece;
  }

  // опускає фігуру на один рядок або закріплює на місці
  function stackStep(state, fast = false) {
    if (stackSlide(state, 0, 1)) {
      if (fast) {
        state.score++;
      }
      return;
    }
    stackLock(state);
  }

  // створює окремий порожній рядок для кожної позиції в матриці
  function createEmptyRows(width, count) {
    // матриця з незалежними рядками поля
    const rows = [];

    for (let index = 0; index < count; index++) {
      const row = Array(width).fill(0);
      rows.push(row);
    }

    return rows;
  }

  // закріплює фігуру, очищає заповнені рядки й оновлює рахунок
  function stackLock(state) {
    for (const cell of pieceCells(state.piece)) {
      state.rows[cell.y][cell.x] = 1;
    }

    // рядки з хоча б однією порожньою клітинкою після закріплення фігури
    const openRows = [];
    // початкові позиції рядків, що будуть очищені
    const clearedRows = [];
    for (const [index, row] of state.rows.entries()) {
      const hasEmptyCell = row.some((cell) => !cell);

      if (hasEmptyCell) {
        openRows.push(row);
      } else {
        clearedRows.push(index);
      }
    }

    const cleared = clearedRows.length;
    lineEffects.add(state, clearedRows);
    // додає зверху стільки порожніх рядків, скільки було очищено
    const emptyRows = createEmptyRows(state.width, cleared);

    state.rows = [...emptyRows, ...openRows];

    if (cleared) {
      state.score += cleared * cleared * 100 * state.level;
      state.lines += cleared;
      state.level = Math.floor(state.lines / 5) + 1;
    }

    state.cue = cleared ? "point" : "land";
    stackSpawn(state);
  }

  // опис гри з правилами, налаштуваннями та функціями відображення
  Brix.games.shapes = {
    name: "Shapes",
    
    // клітинки спрайта на екрані очікування
    sprite: [
      "0011100",
      "0001000",
      "0000000",
      "0110010",
      "0110110",
      "1111111",
      "1111111",
    ],

    // визначає ширину сітки для відображення всього поля
    columns: (state) => Math.max(WIDTH, state.width),
    widths: stackWidths,
    shapes: shapeCatalog,
    defaultSettings: defaultShapesSettings,
    validateSettings: validateShapesSettings,
    configure: configureShapes,
    moveToColumn: moveStackToColumn,

    // створює чисте поле й першу фігуру за чинними налаштуваннями
    create(options) {
      const settings = validateShapesSettings(options) ?? defaultShapesSettings;
      const { width } = settings;

      // стан раунду з матрицею поля, чергою фігур і лічильником рядків
      const state = {
        ...round(),
        width,

        // матриця порожніх клітинок на початку раунду
        rows: createEmptyRows(width, HEIGHT),
        pool: shapePool(settings),
        bag: [],
        lines: 0,
        lineClearAnimation: settings.lineClearAnimation,
        // ефекти, що зараз відтворюються поверх ігрового поля
        lineEffects: [],
      };

      stackSpawn(state);
      return state;
    },
    
    // скорочує інтервал падіння зі зростанням рівня
    delay: (state) => Math.max(105, 650 - (state.level - 1) * 53),
    tick: stackStep,
    advanceAnimation: lineEffects.advance,
    // обробляє рух, скидання та обертання фігури
    input(state, input) {
      if (input === "left") {
        stackSlide(state, -1, 0);
      }
      if (input === "right") {
        stackSlide(state, 1, 0);
      }
      if (input === "down") {
        stackStep(state, true);
      }
      if (input === "action") {
        const landing = stackLanding(state);
        state.score += landing.y - state.piece.y;
        state.piece = landing;
        stackLock(state);
      }
      const isRotationInput = input === "up" || input === "rotate-counterclockwise";
      if (!isRotationInput) {
        return;
      }

      const { shape } = state.piece;
      // міняє місцями рядки й стовпці матриці перед обертанням
      const rotated = [];
      const columnCount = shape[0].length;
      for (let columnIndex = 0; columnIndex < columnCount; columnIndex++) {
        // новий рядок, зібраний із клітинок одного стовпця
        const row = [];
        for (const sourceRow of shape) {
          row.push(sourceRow[columnIndex]);
        }

        rotated.push(row);
      }

      if (input === "up") {
        // розвертає кожен рядок для повороту за годинниковою стрілкою
        for (const row of rotated) {
          row.reverse();
        }
      } else {
        rotated.reverse();
      }
      // бічні зсуви дозволяють обертати фігуру біля стіни
      const offsets = [0, -1, 1, -2, 2];
      for (let distance = 3; distance < rotated[0].length; distance++) {
        offsets.push(-distance, distance);
      }
      for (const offset of offsets) {
        // пробна позиція повернутої фігури
        const piece = { shape: rotated, x: state.piece.x + offset, y: state.piece.y };
        if (stackFits(state, piece)) {
          state.piece = piece;
          state.cue = "tap";
          break;
        }
      }
    },
    // малює поле, закріплені блоки, поточну фігуру і її тінь
    draw(state, { cell, area, fragment }) {
      const offset = Math.max(0, (WIDTH - state.width) / 2);
      area(offset, 0, state.width, HEIGHT, true);
      // малює зайняті клітинки рядків зі зміщенням поля
      for (const [y, row] of state.rows.entries()) {
        for (const [x, cellValue] of row.entries()) {
          if (!cellValue) {
            continue;
          }

          const screenX = x + offset;
          cell(screenX, y);
        }
      }

      if (state.over) {
        return;
      }
      for (const { x, y } of pieceCells(stackLanding(state))) {
        cell(x + offset, y, "ghost");
      }
      for (const { x, y } of pieceCells(state.piece)) {
        cell(x + offset, y, "light");
      }

      lineEffects.draw(state, fragment);
    },
  };
})();
