/* Progressive enhancement. With JavaScript disabled, all receipt text and navigation remain available. */
(() => {
  "use strict";
  const menu = document.querySelector(".menu-toggle");
  const mobile = document.querySelector("#mobile-navigation");
  if (menu && mobile) {
    menu.hidden = false;
    mobile.hidden = true;
    const close = () => { menu.setAttribute("aria-expanded", "false"); mobile.hidden = true; };
    menu.addEventListener("click", () => {
      const open = menu.getAttribute("aria-expanded") !== "true";
      menu.setAttribute("aria-expanded", String(open));
      mobile.hidden = !open;
    });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !mobile.hidden) { close(); menu.focus(); } });
    mobile.addEventListener("click", e => { if (e.target.closest("a")) close(); });
    window.matchMedia("(min-width: 851px)").addEventListener("change", e => { if (e.matches) close(); });
  }
  for (const exhibit of document.querySelectorAll("[data-exhibit]")) {
    const buttons = [...exhibit.querySelectorAll("[data-stage]")];
    const receipts = [...exhibit.querySelectorAll("[data-receipt]")];
    const select = (stage) => {
      if (!buttons.some(b => b.dataset.stage === stage)) return;
      exhibit.dataset.active = stage;
      for (const button of buttons) button.setAttribute("aria-pressed", String(button.dataset.stage === stage));
      for (const receipt of receipts) receipt.hidden = receipt.dataset.receipt !== stage;
    };
    const player = exhibit.querySelector('[data-walkthrough]');
    let timer = null, current = 0;
    const stop = () => { if (timer) window.clearInterval(timer); timer = null; if (player) { player.setAttribute('aria-pressed','false'); player.textContent='Play walkthrough'; }};
    if (player) {
      player.hidden = false;
      player.addEventListener('click', () => {
        if (timer) { stop(); return; }
        current=0; select(buttons[current].dataset.stage);
        player.textContent='Pause walkthrough'; player.setAttribute('aria-pressed','true');
        timer=setInterval(()=>{ if(++current>=buttons.length){ stop(); return; } select(buttons[current].dataset.stage); },3800);
      });
      document.addEventListener('visibilitychange',()=>{ if(document.hidden)stop(); });
    }
    if (buttons.length) select(buttons[0].dataset.stage);
    buttons.forEach((button, i) => {
      button.addEventListener("click", () => {stop(); select(button.dataset.stage);});
      button.addEventListener("keydown", ev => {
        let next;
        if (ev.key === "ArrowRight") next = (i + 1) % buttons.length;
        if (ev.key === "ArrowLeft") next = (i - 1 + buttons.length) % buttons.length;
        if (ev.key === "Home") next = 0;
        if (ev.key === "End") next = buttons.length - 1;
        if (next !== undefined) { ev.preventDefault(); stop(); buttons[next].focus(); select(buttons[next].dataset.stage); }
      });
    });
  }
  for (const button of document.querySelectorAll("[data-copy]")) {
    if (!navigator.clipboard?.writeText) continue;
    button.hidden = false;
    button.addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(button.dataset.copy); button.textContent = "Copied"; }
      catch { button.textContent = "Select text"; }
      setTimeout(() => { button.textContent = "Copy"; }, 1800);
    });
  }
})();
