// надає доступ до збережень браузера та рекордів ігор
(() => {
  "use strict";

  const Brix = globalThis.Brix;

  let canStore = true;

  // читає рядок зі сховища, якщо браузер надає доступ
  function readStorage(key) {
    if (!canStore) {
      return null;
    }
    try {
      return localStorage.getItem(key);
    } catch {
      canStore = false;
      return null;
    }
  }

  // записує рядок і припиняє спроби після помилки сховища
  function writeStorage(key, value) {
    if (!canStore) {
      return;
    }
    try {
      localStorage.setItem(key, value);
    } catch {
      canStore = false;
    }
  }

  // читає дані у форматі json і обробляє пошкоджені записи
  function readJSON(key) {
    try {
      return JSON.parse(readStorage(key));
    } catch {
      return null;
    }
  }

  // перетворює дані на json перед записом
  function writeJSON(key, value) {
    writeStorage(key, JSON.stringify(value));
  }

  // операції читання й запису для інших модулів
  Brix.storage = { read: readStorage, readJSON, write: writeStorage, writeJSON };

  // завантажує рекорди поточних ігор з урахуванням попередніх назв
  Brix.createRecords = function createRecords(gameNames, previousGameNames = {}) {
    const key = "brix.records.v1";
    const data = readJSON(key);
    // пари ідентифікаторів і рахунків для словника рекордів
    const entries = [];
    for (const name of gameNames) {
      const previousName = previousGameNames[name];
      const previousScore = previousName ? data?.[previousName] : undefined;
      const score = data?.[name] ?? previousScore;
      const isValidScore = Number.isSafeInteger(score) && score > 0;
      const best = isValidScore ? score : 0;
      entries.push([name, best]);
    }

    // словник рекордів, де відсутні або некоректні значення дорівнюють нулю
    const records = Object.fromEntries(entries);

    // операції отримання й оновлення рекордів
    return {
      // повертає найкращий рахунок гри за її ключем
      get: (name) => records[name],
      // зберігає новий рахунок, коли він перевищує попередній рекорд
      save(name, score) {
        if (score <= records[name]) {
          return;
        }
        records[name] = score;
        writeJSON(key, records);
      },
    };
  };
})();
