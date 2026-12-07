// перетворює події клавіатури та вказівника на ігрові команди
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  // команди руху, для яких дозволено повторення клавіші
  const directions = new Set(Object.keys(Brix.grid.directions));
  // відповідність фізичних клавіш командам гри
  const keys = {
    ArrowUp: "up", ArrowLeft: "left", ArrowDown: "down", ArrowRight: "right",
    KeyW: "up", KeyA: "left", KeyS: "down", KeyD: "right",
    Enter: "start", KeyP: "start", Escape: "start", KeyR: "reset", Space: "action", KeyM: "sound",
  };
  const repeatInterval = 80;
  const swipeDistance = 20;
  const pauseHold = 500;

  // підписує ігрове поле й вікно на події введення
  Brix.bindInput = function bindInput({
    playfield, getMode, getMouse, isMenuOpen, input, pause,
  }) {
    // час останнього прийнятого натискання для кожної клавіші
    const pressedKeys = new Map();
    // активний жест із координатами, часом початку та ознакою свайпу
    let gesture = null;

    // припиняє відстеження поточного жесту
    function clearGesture() {
      gesture = null;
    }

    // очищає натиснуті клавіші й активний жест та призупиняє гру
    function pauseOnLeave() {
      pressedKeys.clear();
      clearGesture();
      pause();
    }

    // визначає напрямок руху після проходження порога свайпу
    function trackSwipe(event) {
      if (gesture?.id !== event.pointerId) {
        return;
      }
      const dx = event.clientX - gesture.x;
      const dy = event.clientY - gesture.y;
      const horizontalDistance = Math.abs(dx);
      const verticalDistance = Math.abs(dy);
      const distance = Math.max(horizontalDistance, verticalDistance);
      if (distance < swipeDistance) {
        return;
      }

      gesture.x = event.clientX;
      gesture.y = event.clientY;
      gesture.swiped = true;
      if (getMode() !== "playing") {
        return;
      }

      const isHorizontal = horizontalDistance >= verticalDistance;
      let direction;
      if (isHorizontal) {
        direction = dx < 0 ? "left" : "right";
      } else {
        direction = dy < 0 ? "up" : "down";
      }

      input(direction);
    }

    // передає прокручування грі, коли меню закрите
    playfield.addEventListener("wheel", (event) => {
      if (!isMenuOpen()) {
        getMouse()?.wheel(event);
      }
    }, { passive: false });

    // передає натискання миші або починає відстежувати жест
    playfield.addEventListener("pointerdown", (event) => {
      const shouldIgnorePress = isMenuOpen() ||
                                gesture !== null ||
                                !event.isPrimary ||
                                event.button !== 0;
      if (shouldIgnorePress) {
        return;
      }

      const mouse = getMouse();
      const usesMouseControls = event.pointerType === "mouse" && mouse !== null;
      if (usesMouseControls) {
        mouse.press(event);
        return;
      }

      mouse?.clearAim();
      gesture = {
        id: event.pointerId,
        x: event.clientX,
        y: event.clientY,
        startedAt: event.timeStamp,
        swiped: false,
      };
      playfield.setPointerCapture(event.pointerId);
    });
    // передає рух курсора або продовжує відстежувати свайп
    playfield.addEventListener("pointermove", (event) => {
      const mouse = getMouse();
      const usesMouseControls = event.pointerType === "mouse" && mouse !== null;
      if (usesMouseControls) {
        if (!gesture) {
          mouse.move(event);
        }
        return;
      }
      trackSwipe(event);
    });
    // скидає наведення після виходу курсора з поля
    playfield.addEventListener("pointerleave", (event) => {
      if (event.pointerType === "mouse") {
        getMouse()?.clearAim();
      }
    });
    // розрізняє завершений свайп, короткий дотик і довге натискання
    playfield.addEventListener("pointerup", (event) => {
      if (gesture?.id !== event.pointerId) {
        return;
      }
      trackSwipe(event);
      const completed = gesture;
      clearGesture();
      const isTap = completed !== null && !completed.swiped;
      if (!isTap) {
        return;
      }

      const held = event.timeStamp - completed.startedAt >= pauseHold;
      const shouldPause = held && getMode() === "playing";
      const action = shouldPause ? "start" : "action";
      input(action);
    });
    // події, що переривають активний жест
    for (const eventName of ["pointercancel", "lostpointercapture"]) {
      // скасовує жест лише для того самого вказівника
      playfield.addEventListener(eventName, (event) => {
        if (gesture?.id === event.pointerId) {
          clearGesture();
        }
      });
    }

    // обробляє ігрові клавіші, не перехоплюючи керування меню
    window.addEventListener("keydown", (event) => {
      const shouldIgnoreKey = isMenuOpen() ||
                              event.ctrlKey ||
                              event.altKey ||
                              event.metaKey ||
                              event.isComposing;
      if (shouldIgnoreKey) {
        return;
      }

      const action = keys[event.code];
      if (!action) {
        return;
      }

      const mode = getMode();
      const isEscapeOutsideRound = event.code === "Escape" && mode !== "playing" && mode !== "paused";
      if (isEscapeOutsideRound) {
        return;
      }

      const isActivationKey = event.code === "Enter" || event.code === "Space";
      const activatesFocusedControl = isActivationKey && Boolean(event.target.closest?.("button, a"));
      if (activatesFocusedControl) {
        return;
      }
      event.preventDefault();

      const previous = pressedKeys.get(event.code);
      const now = performance.now();
      const canRepeat = directions.has(action) &&
                        previous !== undefined &&
                        now - previous >= repeatInterval;
      const shouldIgnoreRepeat = event.repeat && !canRepeat;
      if (shouldIgnoreRepeat) {
        return;
      }
      pressedKeys.set(event.code, now);
      const isHorizontalMove = action === "left" || action === "right";
      if (isHorizontalMove) {
        getMouse()?.clearAim();
      }
      input(action);
    });

    // видаляє час натискання після відпускання клавіші
    window.addEventListener("keyup", (event) => pressedKeys.delete(event.code));
    window.addEventListener("blur", pauseOnLeave);
    window.addEventListener("pagehide", pauseOnLeave);
    // призупиняє раунд, коли вкладка стає невидимою
    document.addEventListener("visibilitychange", () => {
      if (document.hidden) {
        pauseOnLeave();
      }
    });

    // команди скидання введення для контролера аркади
    return { clearGesture, pauseOnLeave };
  };
})();
