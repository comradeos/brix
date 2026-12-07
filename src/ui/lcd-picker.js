// реєструє спільний список вибору в стилі ігрового екрана
(() => {
  "use strict";

  const Brix = globalThis.Brix;

  // створює список із вибором мишею та навігацією клавіатурою
  function createLcdPicker(id, entries, onSelect, onOpen) {
    // елементи списку та кнопки, що його відкриває
    const picker = document.getElementById(id);
    const toggle = picker.querySelector(".lcd-select");
    const label = picker.querySelector(".lcd-value");
    const list = picker.querySelector(".lcd-options");
    // кнопки варіантів зі значеннями й підписами
    const options = [];
    for (const [value, name] of entries) {
      const option = document.createElement("button");
      option.type = "button";
      option.className = "lcd-option";
      option.tabIndex = -1;
      option.value = String(value);
      option.textContent = name;
      option.setAttribute("role", "option");
      // підтверджує вибір і передає значення власнику списку
      option.addEventListener("click", () => {
        setValue(option.value);
        close(true);
        onSelect(option.value);
      });
      list.append(option);
      options.push(option);
    }

    // оновлює вибране значення, підпис і стан варіантів
    function setValue(value) {
      toggle.value = String(value);
      for (const option of options) {
        const isSelected = option.value === toggle.value;
        option.setAttribute("aria-selected", String(isSelected));
        if (isSelected) {
          label.textContent = option.textContent;
        }
      }
    }

    // ховає список і за потреби повертає фокус на кнопку
    function close(restoreFocus = false) {
      if (list.hidden) {
        return;
      }
      list.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      if (restoreFocus) {
        toggle.focus();
      }
    }

    // відкриває список і переводить фокус на вибраний варіант
    function open() {
      onOpen?.();
      list.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      // якщо значення ще не вибране, фокус починається з першого варіанта
      const selected = options.find((option) => option.value === toggle.value);
      (selected ?? options[0]).focus();
    }

    // відкриває або закриває список натисканням кнопки
    toggle.addEventListener("click", () => {
      if (list.hidden) {
        open();
      } else {
        close(true);
      }
    });
    // ховає список, коли фокус виходить за межі компонента
    picker.addEventListener("focusout", (event) => {
      if (!picker.contains(event.relatedTarget)) {
        close();
      }
    });
    // ховає список після натискання поза ним
    document.addEventListener("pointerdown", (event) => {
      if (!picker.contains(event.target)) {
        close();
      }
    });
    // закриває список клавішею escape та переміщує фокус клавішами навігації
    picker.addEventListener("keydown", (event) => {
      const shouldClose = event.key === "Escape" && !list.hidden;
      if (shouldClose) {
        event.preventDefault();
        event.stopPropagation();
        close(true);
        return;
      }
      const isNavigationKey = ["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key);
      if (!isNavigationKey) {
        return;
      }
      event.preventDefault();
      event.stopPropagation();

      if (list.hidden) {
        open();
        return;
      }

      // якщо фокус на кнопці, навігація починається з вибраного варіанта
      let index = options.indexOf(document.activeElement);
      if (index === -1) {
        index = options.findIndex((option) => option.value === toggle.value);
      }
      // позиція наступного варіанта для кожної клавіші навігації
      const next = {
        Home: 0,
        End: options.length - 1,
        ArrowUp: Math.max(0, index - 1),
        ArrowDown: Math.min(options.length - 1, index + 1),
      }[event.key];
      options[next].focus();
    });

    // стан і команди, доступні власнику списку
    return {
      // повертає вибране значення
      get value() {
        return toggle.value;
      },
      // повідомляє, чи видно список варіантів
      get isOpen() {
        return !list.hidden;
      },
      setValue,
      close,
    };
  }

  Brix.createLcdPicker = createLcdPicker;
})();
