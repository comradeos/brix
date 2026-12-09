// додає вікно налаштувань поля й набору фігур для shapes
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { games, grid, createLcdPicker, storage } = Brix;
  const { drawSprite } = grid;
  
  // ключі поточного та попереднього формату збережень
  const key = "brix.shapes-settings.v1";
  const previousKey = "brix.block-settings.v1";

  // створює вікно налаштувань і пов'язує його з ігровим полем
  Brix.createShapesSettings = function createShapesSettings({ onOpen, onSave, focusBoard }) {
    const game = games.shapes;
    // елементи вікна, списку фігур і кнопок керування
    const toggle = document.getElementById("shapes-settings-toggle");
    const dialog = document.getElementById("shapes-settings-dialog");
    const form = document.getElementById("shapes-settings-form");
    const shapeOptions = document.getElementById("shapes-options");
    const error = document.getElementById("shapes-settings-error");
    const save = document.getElementById("shapes-settings-save");
    const cancel = document.getElementById("shapes-settings-cancel");

    // чинні параметри з поточного сховища, попередньої версії або типових значень
    let options = readSavedSettings(key) ??
                  readSavedSettings(previousKey) ??
                  game.defaultSettings;

    // читає та перевіряє збережені параметри за одним ключем
    function readSavedSettings(settingsKey) {
      const saved = storage.readJSON(settingsKey);
      return game.validateSettings(saved);
    }

    // створює прапорець, мініатюру та підпис для однієї фігури
    function buildShapeOption({ id, name, cells, size }) {
      const label = document.createElement("label");
      label.className = "shape-option";
      const checkbox = document.createElement("input");
      checkbox.type = "checkbox";
      checkbox.value = id;
      const preview = document.createElement("canvas");
      preview.width = 30;
      preview.height = 30;
      preview.setAttribute("aria-hidden", "true");
      const copy = document.createElement("span");
      copy.className = "shape-copy";
      copy.append(name);
      const count = document.createElement("small");
      count.textContent = `${size} ${size === 1 ? "block" : "blocks"}`;
      copy.append(count);
      label.append(checkbox, preview, copy);
      shapeOptions.append(label);

      const previewContext = preview.getContext("2d");
      const stride = Math.min(8, Math.floor(preview.width / cells[0].length),
        Math.floor(preview.height / cells.length));
      const left = Math.floor((preview.width - cells[0].length * stride) / 2);
      const top = Math.floor((preview.height - cells.length * stride) / 2);
      previewContext.fillStyle = getComputedStyle(preview).color;
      // малює зайняті клітинки в межах мініатюри
      drawSprite(cells, (x, y) => {
        previewContext.fillRect(left + x * stride, top + y * stride, stride - 1, stride - 1);
      }, 0, 0);
      return checkbox;
    }

    // перевіряє введені параметри й оновлює доступність збереження
    function updateForm() {
      const width = Number(widthPicker.value);
      
      // прапорці, які користувач позначив у формі
      const selectedInputs = shapeInputs.filter((checkbox) => checkbox.checked);
      
      // ідентифікатори фігур, позначених у формі
      const enabled = selectedInputs.map((checkbox) => checkbox.value);
      const lineClearAnimation = animationPicker.value;
      const settings = game.validateSettings({ width, enabled, lineClearAnimation });

      save.disabled = settings === null;
      error.hidden = settings !== null;

      return settings;
    }

    // пари розмірів поля та їхніх текстових підписів
    const widthOptions = game.widths.map((width) => [width, `${width} blocks`]);
    // список доступних розмірів поля
    const widthPicker = createLcdPicker("shapes-width-picker",
      widthOptions,
      updateForm,
    );
    // список ефектів очищення рядків
    const animationPicker = createLcdPicker("shapes-animation-picker",
      Brix.shapesLineEffects.options,
      updateForm,
    );
    // прапорці для всіх фігур у порядку каталогу
    const shapeInputs = game.shapes.map(buildShapeOption);

    // відкриває вікно й підставляє чинні налаштування гри
    toggle.addEventListener("click", () => {
      const canOpen = !toggle.hidden && !dialog.open;

      if (!canOpen) {
        return;
      }

      onOpen();
      
      widthPicker.setValue(options.width);
      animationPicker.setValue(options.lineClearAnimation);
      
      for (const checkbox of shapeInputs) {
        checkbox.checked = options.enabled.includes(checkbox.value);
      }
      
      updateForm();
      
      dialog.showModal();
    });

    // закриває списки разом із вікном налаштувань
    dialog.addEventListener("close", () => {
      widthPicker.close();
      animationPicker.close();
    });
    form.addEventListener("change", updateForm);
    
    // застосовує дійсні параметри, зберігає їх і повертає фокус на поле
    form.addEventListener("submit", (event) => {
      event.preventDefault();

      const settings = updateForm();
      
      if (!settings) {
        return;
      }
      
      options = settings;
      
      onSave(settings);
      
      storage.writeJSON(key, settings);

      dialog.close();
      
      focusBoard();
    });
    // закриває вікно без збереження змін
    cancel.addEventListener("click", () => dialog.close());

    // стан вікна й налаштування, доступні контролеру аркади
    return {
      // повертає чинні параметри гри
      get options() {
        return options;
      },

      // повідомляє, чи відкрите вікно
      get isOpen() {
        return dialog.open;
      },

      // показує кнопку налаштувань лише для поточної гри
      setVisible(visible) {
        toggle.hidden = !visible;
      },
    };
  };
})();
