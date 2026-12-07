// реєструє спільні розміри поля й операції з клітинками
(() => {
  "use strict";

  // базові розміри ігрової сітки
  const WIDTH = 16;
  const HEIGHT = 18;
  // зсуви по горизонталі й вертикалі для кожного напрямку
  const directions = {
    up: [0, -1],
    left: [-1, 0],
    right: [1, 0],
    down: [0, 1],
  };

  // малює заповнені клітинки спрайта від заданої точки
  function drawSprite(sprite, draw, originX, originY) {
    for (const [rowIndex, row] of sprite.entries()) {
      const y = originY + rowIndex;
      // розгорнутий рядок спрайта з окремими клітинками
      const cells = [...row];
      for (const [columnIndex, cell] of cells.entries()) {
        const isFilled = cell === "1" || cell === 1;
        if (!isFilled) {
          continue;
        }

        const x = originX + columnIndex;
        draw(x, y);
      }
    }
  }

  // створює спільні поля стану нового раунду
  function round() {
    return { score: 0, level: 1, over: false, cue: null };
  }

  // перевіряє, чи збігаються координати двох клітинок
  function sameCell(a, b) {
    return a.x === b.x && a.y === b.y;
  }

  // перевіряє, чи належить клітинка ігровому полю
  function inside({ x, y }, width = WIDTH, height = HEIGHT) {
    return x >= 0 && x < width && y >= 0 && y < height;
  }

  // повертає координати сусідньої клітинки в заданому напрямку
  function moveFrom(point, direction) {
    const [dx, dy] = directions[direction];
    return { x: point.x + dx, y: point.y + dy };
  }

  // вибирає випадковий індекс у межах довжини списку
  function randomIndex(length) {
    return Math.floor(Math.random() * length);
  }

  // простір імен зі спільною сіткою та реєстром ігор
  globalThis.Brix = {
    grid: { WIDTH, HEIGHT, directions, drawSprite, round, sameCell, inside, moveFrom, randomIndex },
    games: {},
  };
})();
