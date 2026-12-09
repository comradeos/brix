// з'єднує ігри, екран, налаштування та керування аркадою
(() => {
  "use strict";

  // спільні компоненти, завантажені до запуску аркади
  const {
    games, createScreen, createRecords, createSound, createLcdPicker,
    createShapesSettings, createShapesMouse, bindInput,
  } = globalThis.Brix;

  // екран, рекорди та звук, спільні для всіх ігор
  const screen = createScreen();
  const records = createRecords(Object.keys(games), { shapes: "blocks" });
  const sound = createSound();
  const shapesGame = games.shapes;

  // вибрана гра, стан її раунду та час ігрового циклу
  let currentGame = "shapes";
  let game = games[currentGame];
  let mode = "ready";
  let state;
  let animation = null;
  let lastFrame = 0;
  let elapsed = 0;

  // створює новий раунд із налаштуваннями вибраної гри
  function createRound() {
    if (game === shapesGame) {
      return game.create(shapesSettings.options);
    }

    return game.create();
  }

  // оновлює ігрове поле та показує поточний рекорд
  function draw() {
    screen.draw(game, state, mode, records.get(currentGame));
  }

  // передає рахунок поточної гри до сховища рекордів
  function saveRecord() {
    records.save(currentGame, state.score);
  }

  // скасовує запланований кадр і очищає його ідентифікатор
  function stopFrame() {
    if (animation !== null) {
      cancelAnimationFrame(animation);
    }
    animation = null;
  }

  // змінює стан гри, скидає введення та оновлює екран
  function changeMode(nextMode) {
    mode = nextMode;
    controls.clearGesture();
    shapesMouse.reset();
    if (mode !== "playing") {
      stopFrame();
    }
    screen.updateMode(game, state, mode);
    draw();
  }

  // обробляє завершення раунду, звук і відображення після ходу
  function commitGameStep() {
    if (state.over) {
      saveRecord();
      changeMode("over");
      sound.play("over");
      return;
    }
    if (game === shapesGame) {
      shapesMouse.follow(state);
    }
    if (state.cue) {
      sound.play(state.cue);
    }
    state.cue = null;
    draw();
  }

  // накопичує час і виконує ігрові кроки з потрібною частотою
  function frame(time) {
    animation = null;
    const frameTime = Math.min(time - lastFrame, 100);
    elapsed += frameTime;
    lastFrame = time;
    const didAdvanceAnimation = game.advanceAnimation?.(state, frameTime) ?? false;
    let didStep = false;

    while (elapsed >= game.delay(state) && mode === "playing") {
      elapsed -= game.delay(state);
      game.tick(state);
      commitGameStep();
      didStep = true;
    }

    if (mode === "playing") {
      const shouldDrawAnimation = didAdvanceAnimation && !didStep;
      if (shouldDrawAnimation) {
        screen.drawBoard(game, state, mode);
      }

      animation = requestAnimationFrame(frame);
    }
  }

  // запускає, призупиняє або продовжує раунд залежно від його стану
  function startOrPause() {
    if (mode === "playing") {
      saveRecord();
      changeMode("paused");
      return;
    }
    const needsNewRound = mode === "ready" || mode === "over";
    if (needsNewRound) {
      state = createRound();
      elapsed = 0;
    }
    screen.focus();
    sound.unlock();
    lastFrame = performance.now();
    changeMode("playing");
    sound.play("start");
    animation = requestAnimationFrame(frame);
  }

  // зберігає рекорд і готує чисте поле для нового раунду
  function reset() {
    saveRecord();
    state = createRound();
    changeMode("ready");
  }

  // передає команду аркаді або поточній грі
  function useInput(input) {
    const shouldStartOrPause = input === "start" ||
                               (input === "action" && (game.pauseOnAction || mode !== "playing"));

    if (input === "sound") {
      sound.toggle();
    } else if (shouldStartOrPause) {
      startOrPause();
    } else if (input === "reset") {
      reset();
    } else if (mode === "playing") {
      game.input(state, input);
      commitGameStep();
    }
  }

  // перемикає гру та повертає фокус на поле
  function selectGame(name) {
    if (name !== currentGame) {
      saveRecord();
      currentGame = name;
      game = games[name];
      resetView();
    }
    screen.focus();
  }

  // синхронізує поле, меню й налаштування з вибраною грою
  function resetView() {
    state = createRound();
    screen.setGame(game);
    shapesSettings.setVisible(game === shapesGame);
    gamePicker.setValue(currentGame);
    changeMode("ready");
  }

  // застосовує новий набір фігур і змінює ширину поля до старту раунду
  function applyShapesSettings(settings) {
    const shouldResizeReadyBoard = mode === "ready" && state.width !== settings.width;
    if (shouldResizeReadyBoard) {
      state = createRound();
    } else {
      shapesGame.configure(state, settings);
    }

    draw();
  }

  // пари з ключів і описів зареєстрованих ігор
  const gameEntries = Object.entries(games);
  // ключі та підписи, які потрібні меню
  const gameOptions = gameEntries.map(([id, { name }]) => [id, name]);
  // меню вибору гри
  const gamePicker = createLcdPicker("game-picker",
    gameOptions,
    selectGame,
    // призупиняє гру на час вибору в меню
    () => controls.pauseOnLeave(),
  );
  // дії, які пов'язують вікно налаштувань із поточним раундом
  const shapesSettings = createShapesSettings({
    // призупиняє гру й закриває список ігор перед відкриттям налаштувань
    onOpen() {
      controls.pauseOnLeave();
      gamePicker.close();
    },
    onSave: applyShapesSettings,
    focusBoard: screen.focus,
  });
  // доступ керування мишею до поля і стану гри shapes
  const shapesMouse = createShapesMouse({
    board: screen.board,
    // повертає актуальний стан раунду
    getState: () => state,
    // повідомляє, чи триває раунд
    isPlaying: () => mode === "playing",
    input: useInput,
    // перемальовує поле після переміщення фігури курсором
    redraw: () => screen.drawBoard(game, state, mode),
  });
  // прив'язки клавіатури, миші й дотиків до аркади
  const controls = bindInput({
    playfield: screen.playfield,
    // повертає режим для обробників введення
    getMode: () => mode,
    // надає спеціальне керування мишею лише для shapes
    getMouse() {
      if (game === shapesGame) {
        return shapesMouse;
      }

      return null;
    },
    // перевіряє, чи відкрите меню, яке має отримувати введення
    isMenuOpen: () => shapesSettings.isOpen || gamePicker.isOpen,
    input: useInput,
    // ставить активний раунд на паузу без запуску нового
    pause() {
      if (mode === "playing") {
        startOrPause();
      }
    },
  });

  resetView();
})();
