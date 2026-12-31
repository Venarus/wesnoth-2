// Dil: oyunun metni Türkçedir; başka dil seçilince ekrandaki yazılar sözlükten çevrilir.
// Yeni dil eklemek için dil/ klasörüne bir sözlük dosyası koymak yeterlidir (örnek: dil/en.js).
(function () {
  "use strict";

  const packs = window.LANGUAGES || {};
  let words = null;
  let current = "tr";
  const seen = new WeakMap();
  const cache = new Map();
  const missing = new Set();

  /** Sayılar ayrılır, kalan kalıp sözlükte aranır; bulunmazsa desenler denenir. */
  function translate(text) {
    if (!words || !/[A-Za-zÇĞİÖŞÜçğıöşü]/.test(text)) return text;
    if (cache.has(text)) return cache.get(text);
    const core = text.trim();
    const wrap = (result) => text.replace(core, () => result);
    let result = null;
    if (Object.hasOwn(words.exact, core)) result = words.exact[core];
    if (result === null) {
      const numbers = [];
      const shape = core.replace(/\d+/g, (n) => { numbers.push(n); return "#"; });
      if (numbers.length && Object.hasOwn(words.exact, shape)) {
        let at = 0;
        result = words.exact[shape].replace(/#(\d)?/g, (_, slot) => numbers[slot ? Number(slot) - 1 : at++]);
      }
    }
    if (result === null) {
      for (const [pattern, output] of words.patterns) {
        const match = pattern.exec(core);
        if (!match) continue;
        result = output.replace(/\$(\d)/g, (_, i) => translate(match[Number(i)] || ""));
        break;
      }
    }
    // Virgül, nokta ya da ortalı nokta ile birleşmiş listeler parça parça çevrilir.
    if (result === null) {
      for (const joint of [" · ", " / ", ", ", ": ", " – ", " — "]) {
        if (!core.includes(joint)) continue;
        const parts = core.split(joint);
        const turned = parts.map(translate);
        if (turned.some((part, i) => part !== parts[i])) {
          result = turned.join(joint);
          break;
        }
      }
    }
    if (result === null) missing.add(core);
    const final = result === null ? text : wrap(result);
    if (cache.size > 6000) cache.clear();
    cache.set(text, final);
    return final;
  }

  function fixText(node) {
    const known = seen.get(node);
    const source = known && known.out === node.data ? known.source : node.data;
    const out = translate(source);
    seen.set(node, { source, out });
    if (node.data !== out) node.data = out;
  }
  const ATTRIBUTES = ["title", "placeholder"];
  const kept = new WeakMap();
  function fixAttributes(element) {
    const book = kept.get(element) || {};
    for (const name of ATTRIBUTES) {
      const value = element.getAttribute(name);
      if (!value) continue;
      const source = book[name]?.out === value ? book[name].source : value;
      const out = translate(source);
      book[name] = { source, out };
      if (out !== value) element.setAttribute(name, out);
    }
    kept.set(element, book);
  }
  function walk(root) {
    if (root.nodeType === 3) {
      fixText(root);
      return;
    }
    if (root.nodeType !== 1 || ["SCRIPT", "STYLE", "TEXTAREA"].includes(root.tagName)) return;
    fixAttributes(root);
    root.querySelectorAll("[title], [placeholder]").forEach(fixAttributes);
    const texts = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, (node) => (["SCRIPT", "STYLE", "TEXTAREA"].includes(node.parentElement?.tagName) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    for (let node = texts.nextNode(); node; node = texts.nextNode()) fixText(node);
  }

  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "characterData") fixText(record.target);
      else if (record.type === "attributes") fixAttributes(record.target);
      else record.addedNodes.forEach(walk);
    }
  });

  window.Language = {
    list: () => [["tr", "Türkçe"], ...Object.entries(packs).map(([code, pack]) => [code, pack.name])],
    get code() { return current; },
    translate, missing,
    use(code) {
      const pack = packs[code];
      current = pack ? code : "tr";
      words = pack || null;
      cache.clear();
      observer.disconnect();
      walk(document.body);
      document.documentElement.lang = current;
      if (words) observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRIBUTES });
    },
  };
})();
