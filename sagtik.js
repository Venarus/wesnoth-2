// Sağ tık menüsü: verilen satırları imlecin yanında gösterir. Satırları ui.js toplar.
(function () {
  "use strict";
  const box = () => document.getElementById("baglam");
  let opened = 0;

  function close() {
    box().hidden = true;
  }

  /**
   * title/note: başlık. rows: null (çizgi) ya da { label, key, off, run }.
   * off verilirse satır soluk durur; yazıysa nedeni ipucu olur.
   */
  function open(x, y, title, note, rows) {
    const list = rows.filter((row, i) => row || (i > 0 && rows[i - 1] && rows.slice(i + 1).some(Boolean)));
    box().innerHTML = `<div class="bas"><b>${title}</b>${note ? `<small>${note}</small>` : ""}</div>${list.map((row, i) => (row
      ? `<button role="menuitem" data-satir="${i}" ${row.off ? `disabled title="${typeof row.off === "string" ? row.off : ""}"` : ""}><span>${row.label}</span>${row.key ? `<kbd>${row.key}</kbd>` : ""}</button>` : "<hr>")).join("")}`;
    box().hidden = false;
    opened = performance.now();
    // Ekranın dışına taşmasın.
    const { offsetWidth: wide, offsetHeight: tall } = box();
    box().style.left = `${Math.max(4, Math.min(x + 2, window.innerWidth - wide - 4))}px`;
    box().style.top = `${Math.max(4, Math.min(y + 2, window.innerHeight - tall - 4))}px`;
    box().querySelectorAll("[data-satir]").forEach((button) => button.addEventListener("click", () => {
      close();
      window.Sound.play("click");
      list[Number(button.dataset.satir)].run();
    }));
  }

  window.addEventListener("DOMContentLoaded", () => {
    window.addEventListener("pointerdown", (event) => { if (!box().hidden && !box().contains(event.target)) close(); }, true);
    window.addEventListener("wheel", () => { if (!box().hidden) close(); }, { capture: true, passive: true });
    window.addEventListener("resize", close);
    window.addEventListener("blur", () => { if (performance.now() - opened > 200) close(); });
    box().addEventListener("contextmenu", (event) => event.preventDefault());
    window.addEventListener("keydown", (event) => {
      if (box().hidden) return;
      const buttons = [...box().querySelectorAll("button:not(:disabled)")];
      const at = buttons.indexOf(document.activeElement);
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        buttons[(at + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length]?.focus();
      } else if (event.key !== "Enter") close();
      else return;
      event.preventDefault();
      event.stopPropagation();
    }, true);
  });

  window.ContextMenu = { open, close, get shown() { return !box().hidden; } };
})();
