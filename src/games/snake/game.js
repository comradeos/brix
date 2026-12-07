// реєструє правила руху та відображення гри snake
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { WIDTH, HEIGHT, directions, round, sameCell, inside, moveFrom, randomIndex } = Brix.grid;

  // вибирає випадкову клітинку для їжі поза тілом змійки
  function placeFood(body) {
    // усі клітинки, доступні для розміщення їжі
    const vacant = [];
    for (let y = 0; y < HEIGHT; y++) {
      for (let x = 0; x < WIDTH; x++) {
        // координати чергової клітинки ігрового поля
        const point = { x, y };
        // додає до вибірки лише клітинки, вільні від змійки
        const isOccupied = body.some((cell) => sameCell(cell, point));
        if (!isOccupied) {
          vacant.push(point);
        }
      }
    }
    const index = randomIndex(vacant.length);
    return vacant[index];
  }

  // опис гри з початковим станом, рухом і відображенням
  Brix.games.snake = {
    name: "Snake",
    // клітинки спрайта на екрані очікування
    sprite: [
      "0000000",
      "0111001",
      "0101000",
      "0101110",
      "0100010",
      "0001110",
      "0000000",
    ],
    pauseOnAction: true,
    // створює змійку, розміщує їжу й задає початковий напрямок
    create() {
      // координати сегментів змійки від голови до хвоста
      const body = [{ x: 6, y: 9 }, { x: 5, y: 9 }, { x: 4, y: 9 }];
      const food = placeFood(body);
      // стан раунду зі змійкою, їжею та чергою повороту
      return { ...round(), body, food, heading: "right", turn: null };
    },
    // скорочує інтервал руху зі зростанням рівня
    delay: (state) => Math.max(70, 226 - (state.level - 1) * 18),
    // рухає змійку, перевіряє зіткнення та нараховує очки за їжу
    tick(state) {
      state.heading = state.turn ?? state.heading;
      state.turn = null;
      const head = moveFrom(state.body[0], state.heading);
      const eats = sameCell(head, state.food);
      // під час руху без їжі хвіст звільняє свою клітинку
      const occupied = eats ? state.body : state.body.slice(0, -1);
      // зіткнення з краєм поля або з клітинкою, що залишиться зайнятою
      const hasCollision = !inside(head) || occupied.some((cell) => sameCell(cell, head));
      if (hasCollision) {
        state.over = true;
        return;
      }

      state.body.unshift(head);
      if (eats) {
        state.score += 10;
        state.level = Math.floor(state.score / 50) + 1;
        state.food = placeFood(state.body);
        state.cue = "point";
        state.over = !state.food;
      } else {
        state.body.pop();
      }
    },
    // зберігає дозволений поворот для наступного кроку
    input(state, input) {
      const shouldIgnoreTurn = !directions[input] || Boolean(state.turn) || input === state.heading;
      if (shouldIgnoreTurn) {
        return;
      }
      const nextHead = moveFrom(state.body[0], input);
      const reversesDirection = sameCell(nextHead, state.body[1]);
      if (!reversesDirection) {
        state.turn = input;
      }
    },
    // малює поле, змійку та їжу
    draw(state, { cell, area }) {
      area(0, 0, WIDTH, HEIGHT);
      // виділяє голову змійки світлішим кольором
      state.body.forEach(({ x, y }, index) => {
        const phase = index ? "dark" : "light";
        cell(x, y, phase);
      });
      if (state.food) {
        cell(state.food.x, state.food.y, "target");
      }
    },
  };
})();
