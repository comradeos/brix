// додає до shapes керування фігурою мишею
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { HEIGHT } = Brix.grid;
  const wheelInputInterval = 85;

  // створює обробники курсора, натискань і колеса для поля shapes
  Brix.createShapesMouse = function createShapesMouse({
    board, getState, isPlaying, input, redraw,
  }) {
    const shapesGame = Brix.games.shapes;
    const cellSize = board.height / HEIGHT;
    // останній стовпець під курсором і час прийнятого прокручування
    let cursorColumn = null;
    let lastWheelInputAt = -Infinity;

    // переводить координату курсора в стовпець і намагається пересунути фігуру
    function aim(clientX) {
      const state = getState();
      const rect = board.getBoundingClientRect();
      // зображення поля зберігає пропорції всередині елемента на всю ширину
      const horizontalScale = rect.width / board.width;
      const verticalScale = rect.height / board.height;
      const scale = Math.min(horizontalScale, verticalScale);
      if (scale <= 0) {
        return false;
      }

      const renderedCell = cellSize * scale;
      const fieldLeft = rect.left + (rect.width - state.width * renderedCell) / 2;
      cursorColumn = (clientX - fieldLeft) / renderedCell;
      return shapesGame.moveToColumn(state, cursorColumn);
    }

    // повертає поточну фігуру до стовпця під курсором після ходу
    function follow(state) {
      if (cursorColumn !== null) {
        shapesGame.moveToColumn(state, cursorColumn);
      }
    }

    // забуває стовпець під курсором
    function clearAim() {
      cursorColumn = null;
    }

    // скидає наведення й затримку між обертаннями
    function reset() {
      clearAim();
      lastWheelInputAt = -Infinity;
    }

    // запускає гру або миттєво скидає фігуру в позиції під курсором
    function press(event) {
      if (isPlaying()) {
        aim(event.clientX);
        input("action");
      } else {
        input("start");
        if (aim(event.clientX)) {
          redraw();
        }
      }
    }

    // перемальовує поле, коли рух курсора пересунув фігуру
    function move(event) {
      const didMovePiece = isPlaying() && aim(event.clientX);
      if (didMovePiece) {
        redraw();
      }
    }

    // обертає фігуру за напрямком прокручування з обмеженням частоти
    function wheel(event) {
      const shouldIgnoreWheel = !isPlaying() || event.ctrlKey || event.metaKey || !event.deltaY;
      if (shouldIgnoreWheel) {
        return;
      }
      if (Math.abs(event.deltaY) < Math.abs(event.deltaX)) {
        return;
      }

      event.preventDefault();
      if (event.timeStamp - lastWheelInputAt < wheelInputInterval) {
        return;
      }
      lastWheelInputAt = event.timeStamp;
      const rotation = event.deltaY < 0 ? "up" : "rotate-counterclockwise";
      input(rotation);
    }

    // обробники миші та команди скидання для аркади
    return { press, move, wheel, follow, clearAim, reset };
  };
})();
