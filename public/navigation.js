(() => {
  const panel = document.querySelector("#sidebar");
  const trigger = document.querySelector("#menuToggleButton");
  const landing = document.body.classList.contains("landing");
  const focusable = "button:not(:disabled), a[href]";

  // The focused command gets the same highlight for a mouse, touch or keyboard.
  function pointToCommand(event) {
    if (panel.inert) return;
    const item = event.target.closest(".poster-item");
    if (item && item !== document.activeElement) item.focus({ preventScroll: true });
  }
  panel.addEventListener("pointermove", pointToCommand);
  panel.addEventListener("pointerdown", pointToCommand);

  // Mark a choice before its click handler closes the menu. Esc uses the short exit.
  panel.addEventListener("click", event => {
    panel.classList.toggle("chosen", Boolean(event.target.closest(".poster-item:not([aria-haspopup]), .recent-chat-button")));
  }, true);
  trigger.addEventListener("click", () => panel.classList.remove("chosen"));

  const background = landing
    ? [...document.body.children].filter(el => el !== panel && !["SCRIPT","NOSCRIPT"].includes(el.tagName))
    : [document.querySelector(".main-area")];
  function syncBackground() {
    for (const el of background) el.inert = panel.classList.contains("open");
  }

  if (landing) {
    function setOpen(open) {
      panel.inert = !open;
      panel.setAttribute("aria-hidden", String(!open));
      panel.classList.toggle("open", open);
      document.body.classList.toggle("menu-open", open);
      trigger.setAttribute("aria-expanded", String(open));
      syncBackground();
      (open ? panel.querySelector(".poster-item") : trigger).focus({preventScroll: true});
    }
    trigger.hidden = false;
    trigger.addEventListener("click", () => setOpen(true));
    panel.querySelector("#sidebarCloseButton").addEventListener("click", () => setOpen(false));
    panel.addEventListener("keydown", event => { if (event.key === "Escape") setOpen(false); });
    for (const link of panel.querySelectorAll('a[href^="#"]')) {
      link.addEventListener("click", () => {
        setOpen(false);
        const section = document.querySelector(link.hash);
        section.tabIndex = -1;
        section.focus({ preventScroll: true });
      });
    }
    const credits = document.querySelector("#aboutPanel");
    const aboutButton = document.querySelector("#aboutButton");
    let returnFocus;
    function setCredits(open) {
      if (open) returnFocus = document.activeElement;
      credits.hidden = !open;
      aboutButton.setAttribute("aria-expanded", String(open));
      if (open) {
        credits.scrollTop = 0;
        document.querySelector("#closeCredits").focus({ preventScroll: true });
      } else returnFocus?.focus({ preventScroll: true });
    }
    aboutButton.addEventListener("click", () => setCredits(credits.hidden));
    document.querySelector("#closeCredits").addEventListener("click", () => setCredits(false));
    document.addEventListener("keydown", event => {
      if (event.key === "Escape" && !credits.hidden && !panel.classList.contains("open")) setCredits(false);
    });
    panel.querySelector("#menuAbout").addEventListener("click", () => {
      setOpen(false);
      setCredits(true);
    });
    window.addEventListener("pageshow", event => { if (event.persisted) setOpen(false); });
  }

  function navigate(event) {
    const container = event.target.closest("dialog") || event.currentTarget;
    const items = [...container.querySelectorAll(focusable)].filter(el => el.getClientRects().length);
    const index = items.indexOf(document.activeElement);
    if (!items.length) return;
    let next;
    if (["ArrowDown","ArrowRight"].includes(event.key)) next = (index + 1) % items.length;
    else if (["ArrowUp","ArrowLeft"].includes(event.key)) next = (index - 1 + items.length) % items.length;
    else if (event.key === "Tab" && container === panel) {
      if (event.shiftKey && index === 0) next = items.length - 1;
      if (!event.shiftKey && index === items.length - 1) next = 0;
    }
    if (next !== undefined) {
      event.preventDefault();
      items[next].focus();
      effects.play("hover");
    }
  }
  panel.addEventListener("keydown", navigate);
  const profile = document.querySelector(".profile-menu-wrap");
  profile?.addEventListener("keydown", event => {
    if (document.querySelector("#profileMenu").hidden) return;
    if (event.key === "Escape") document.querySelector("#profileTrigger").focus();
    navigate(event);
  });
})();
