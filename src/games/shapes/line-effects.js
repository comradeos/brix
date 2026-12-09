// малює ефекти очищення рядків поверх поточного стану поля
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { WIDTH } = Brix.grid;

  // зміщує й поступово зменшує уламки клітинок
  function drawScatter(effect, progress, fragment) {
    const offset = Math.max(0, (WIDTH - effect.width) / 2);
    const size = .7 - progress * .56;
    const opacity = .9 * (1 - progress);

    for (const row of effect.rows) {
      for (let column = 0; column < effect.width; column++) {
        const variation = ((column * 37 + row * 17) % 19) / 18;
        const drift = (variation - .5) * progress * 4;
        const lift = Math.sin(progress * Math.PI) * (variation + .3);
        const fall = progress * progress * (1 + variation * 2);
        const x = offset + column + .5 + drift - size / 2;
        const y = row + .5 + fall - lift - size / 2;

        fragment(x, y, size, size, opacity);
      }
    }
  }

  // створює короткий спалах і розкидає пікселі від центра рядка
  function drawBurst(effect, progress, fragment) {
    const offset = Math.max(0, (WIDTH - effect.width) / 2);
    const opacity = (1 - progress) ** 2;
    const size = .58 - progress * .45;
    const center = effect.width / 2;

    for (const row of effect.rows) {
      if (progress < .22) {
        const flashOpacity = .8 * (1 - progress / .22);
        fragment(offset, row + .13, effect.width, .74, flashOpacity, "light");
      }

      for (let column = 0; column < effect.width; column++) {
        const direction = column % 2 === 0 ? -1 : 1;
        const spread = (column % 4 + 1) * .5;
        const drift = (column + .5 - center) * progress * .57;
        const x = offset + column + .5 + drift - size / 2;
        const y = row + .5 + direction * spread * progress - size / 2;

        fragment(x, y, size, size, opacity);
      }
    }
  }

  // стирає клітинки зліва направо за світлою смугою
  function drawSweep(effect, progress, fragment) {
    const offset = Math.max(0, (WIDTH - effect.width) / 2);
    const edge = effect.width * progress;
    const firstColumn = Math.floor(edge);
    const opacity = .65 * (1 - progress);

    for (const row of effect.rows) {
      for (let column = firstColumn; column < effect.width; column++) {
        const x = offset + column + .08;
        fragment(x, row + .08, .84, .84, opacity);
      }

      const headWidth = Math.min(.32, effect.width - edge);
      fragment(offset + edge, row + .08, headWidth, .84, .85, "light");
    }
  }

  // доступні ефекти та тривалість кожного в мілісекундах
  const effects = new Map([
    ["none", { label: "None", duration: 0 }],
    ["scatter", { label: "Scatter", duration: 420, draw: drawScatter }],
    ["burst", { label: "Burst", duration: 320, draw: drawBurst }],
    ["sweep", { label: "Sweep", duration: 360, draw: drawSweep }],
  ]);

  // пари ідентифікаторів і підписів для списку налаштувань
  const options = [];
  for (const [id, effect] of effects) {
    options.push([id, effect.label]);
  }

  // замінює відсутній або невідомий ефект на вимкнений
  function normalize(value) {
    if (effects.has(value)) {
      return value;
    }

    return "none";
  }

  // запам'ятовує позиції рядків до того, як вони зникнуть із поля
  function add(state, rows) {
    const id = state.lineClearAnimation;
    const hasEffect = id !== "none" && rows.length > 0;
    if (!hasEffect) {
      return;
    }

    // стан одного ефекту з початковими координатами та часом
    const effect = { id, rows, width: state.width, elapsed: 0 };
    state.lineEffects.push(effect);
  }

  // просуває активні ефекти й повідомляє, чи треба перемалювати поле
  function advance(state, milliseconds) {
    if (!state.lineEffects.length) {
      return false;
    }

    // ефекти, які ще не завершилися після цього кадру
    const remaining = [];
    for (const effect of state.lineEffects) {
      const { duration } = effects.get(effect.id);
      effect.elapsed += milliseconds;
      if (effect.elapsed < duration) {
        remaining.push(effect);
      }
    }

    state.lineEffects = remaining;
    return true;
  }

  // малює всі ефекти у порядку їх запуску
  function draw(state, fragment) {
    for (const effect of state.lineEffects) {
      const style = effects.get(effect.id);
      const progress = effect.elapsed / style.duration;
      style.draw(effect, progress, fragment);
    }
  }

  // список варіантів і операції для правил гри та відображення
  Brix.shapesLineEffects = { options, normalize, add, advance, draw };
})();
