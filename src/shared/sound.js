// додає до аркади звукові сигнали та перемикач звуку
(() => {
  "use strict";

  const Brix = globalThis.Brix;
  const { storage } = Brix;

  // частота і тривалість сигналу для кожної ігрової події
  const sounds = {
    tap: [440, .065],
    land: [160, .085],
    point: [690, .15],
    start: [520, .13],
    over: [130, .24],
  };

  // створює звуковий контролер із збереженим станом перемикача
  Brix.createSound = function createSound() {
    const Audio = window.AudioContext ?? window.webkitAudioContext;
    const key = "brix.sound.v1";
    let enabled = Boolean(Audio && storage.read(key) === "on");
    let audio;

    // відкриває аудіоконтекст або відновлює його після паузи
    function unlock() {
      if (!enabled) {
        return;
      }
      audio ??= new Audio();
      if (audio.state === "suspended") {
        // ігнорує відмову браузера відновити аудіо
        audio.resume().catch(() => {});
      }
    }

    // відтворює короткий сигнал через генератор і регулятор гучності
    function play(cue) {
      const canPlay = enabled && audio?.state === "running";
      if (!canPlay) {
        return;
      }
      const [frequency, duration] = sounds[cue];
      const now = audio.currentTime;
      const oscillator = audio.createOscillator();
      const volume = audio.createGain();
      oscillator.type = "square";
      oscillator.frequency.setValueAtTime(frequency, now);
      volume.gain.setValueAtTime(.045, now);
      volume.gain.exponentialRampToValueAtTime(.001, now + duration);
      oscillator.connect(volume);
      volume.connect(audio.destination);
      oscillator.start(now);
      oscillator.stop(now + duration);
    }

    // перемикає звук і запам'ятовує вибір у браузері
    function toggle() {
      if (!Audio) {
        return;
      }
      enabled = !enabled;
      storage.write(key, enabled ? "on" : "off");
      unlock();
      play("tap");
    }

    // команди роботи зі звуком для контролера аркади
    return { unlock, play, toggle };
  };
})();
