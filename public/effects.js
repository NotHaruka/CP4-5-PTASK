// Both pages use one sound setting. Keep the old menu preference if it exists.
const effects = (() => {
  const switches = document.querySelectorAll(".sound-switch");
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let enabled = true;
  let audio;

  function updateSwitches() {
    for (const button of switches) {
      button.hidden = false;
      button.textContent = enabled ? "SFX ON" : "SFX OFF";
      button.setAttribute("aria-pressed", String(enabled));
    }
  }

  function loadPreference() {
    try { enabled = localStorage.getItem("buildmate-menu-sound") !== "off"; } catch {}
    updateSwitches();
  }
  loadPreference();
  window.addEventListener("pageshow", loadPreference);

  // A short pitch slide makes a click. The volume fades out before the tone ends.
  function tone(from, to, duration, volume, delay = 0) {
    const start = audio.currentTime + delay;
    const end = start + duration;
    const wave = audio.createOscillator();
    const gain = audio.createGain();
    wave.type = "triangle";
    wave.frequency.setValueAtTime(from, start);
    wave.frequency.exponentialRampToValueAtTime(to, end);
    gain.gain.setValueAtTime(volume, start);
    gain.gain.exponentialRampToValueAtTime(0.0001, end);
    wave.connect(gain).connect(audio.destination);
    wave.start(start);
    wave.stop(end);
  }

  function play(name) {
    if (!enabled || !window.AudioContext) return;
    try {
      audio ??= new AudioContext();
      if (audio.state === "suspended") audio.resume().catch(() => {});
      if (name === "success") {
        tone(540, 840, .12, .07);
        tone(970, 1450, .19, .06, .065);
      } else if (name === "miss") {
        tone(240, 65, .23, .08);
      } else if (name === "open") {
        tone(190, 940, .14, .07);
      } else if (name === "close") {
        tone(620, 130, .12, .07);
      } else if (name === "hover") {
        tone(520, 360, .045, .022);
      } else {
        tone(890, 200, .075, .065);
      }
    } catch {
      // Sound is optional. A blocked audio device must never interrupt a click.
    }
  }

  // One temporary sticker per click. Keyboard clicks use the middle of the button.
  function burst(event, control) {
    if (reducedMotion.matches) return;
    const box = control.getBoundingClientRect();
    const keyboard = event.type === "click" && event.detail === 0;
    const spark = document.createElement("span");
    spark.className = "click-spark";
    spark.setAttribute("aria-hidden", "true");
    spark.style.left = (keyboard ? box.left + box.width / 2 : event.clientX) + "px";
    spark.style.top = (keyboard ? box.top + box.height / 2 : event.clientY) + "px";
    document.body.append(spark);
    setTimeout(() => spark.remove(), 350);
  }

  // Links may leave the page immediately, so start their feedback on press.
  document.addEventListener("pointerdown", event => {
    const link = event.target.closest("a[href]");
    if (link && event.button === 0) {
      burst(event, link);
      play("open");
    }
  });

  document.addEventListener("click", event => {
    const button = event.target.closest("button, a[href]");
    if (!button || (button.matches("a") && event.detail)) return;
    if (button.matches(".sound-switch")) {
      enabled = !enabled;
      updateSwitches();
      try { localStorage.setItem("buildmate-menu-sound", enabled ? "on" : "off"); } catch {}
    }
    burst(event, button);
    if (button.matches(".sidebar-close-button, #backToChat, .panel-close")) play("close");
    else if (button.matches("#menuToggleButton, #quickCheckerButton, #mobileChecker, #sidebarCheckerButton, #sendButton, #profileSignInButton, #profileCreateAccountButton")) play("open");
    else play(button.dataset.sound);
  });

  // Only play hover ticks after a user interaction has activated audio.
  document.addEventListener("pointerover", event => {
    const item = event.target.closest(".poster-item, .part-card, .action, .prompt-list button, .profile-menu-item, .panel-action");
    if (audio && !item?.disabled && event.pointerType === "mouse" && item && !item.contains(event.relatedTarget)) play("hover");
  });
  document.addEventListener("keydown", event => {
    if (event.key !== "Escape") return;
    if (document.querySelector(".auth-modal:not([hidden]), .profile-menu:not([hidden])")) play("close");
    else if (document.body.classList.contains("menu-open") && !document.querySelector(".credits-panel:not([hidden])")) play("close");
  }, true);
  document.addEventListener("change", event => {
    if (event.target.matches("#checkerForm select")) play("click");
  });
  return { play };
})();
