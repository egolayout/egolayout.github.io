(() => {
  "use strict";
  const $ = selector => document.querySelector(selector);
  const $$ = selector => [...document.querySelectorAll(selector)];
  const config = window.SITE_CONFIG || {};
  const validUrl = value => {
    try { const url = new URL(value, location.href); return ["https:", "http:"].includes(url.protocol) ? url.href : null; }
    catch { return null; }
  };
  const superscript = value => {
    const element = document.createElement("sup");
    element.textContent = value;
    return element;
  };
  if (config.authors?.length) {
    $("#authors").replaceChildren(...config.authors.flatMap((author, index) => {
      const url = author.url && validUrl(author.url);
      const element = document.createElement(url ? "a" : "span");
      element.textContent = author.name;
      if (url) { element.href = url; element.target = "_blank"; element.rel = "noopener"; }
      if (author.affiliation) element.append(superscript(author.affiliation));
      if (author.corresponding) element.append(superscript("*"));
      return index ? [", ", element] : [element];
    }));
    $("#author-notes").hidden = !config.authors.some(author => author.corresponding);
  }
  if (config.affiliations?.length) {
    $("#affiliations").replaceChildren(...config.affiliations.flatMap((affiliation, index) => {
      if (typeof affiliation === "string") return index ? [" · ", affiliation] : [affiliation];
      const content = [superscript(affiliation.number), " ", affiliation.name];
      return index ? [document.createElement("br"), ...content] : content;
    }));
  }
  if (config.publication) {
    const publication = $("#publication");
    publication.textContent = config.publication;
    publication.hidden = false;
  }
  $$("[data-resource]").forEach(link => {
    const configuredUrl = config.links?.[link.dataset.resource];
    const url = configuredUrl && validUrl(configuredUrl);
    if (!url) return;
    link.href = url; link.target = "_blank"; link.rel = "noopener";
    link.removeAttribute("aria-disabled");
  });
  if (config.citation && $("#citation")) {
    $("#bibtex").textContent = config.citation;
    $("#citation-note").textContent = "Please cite this work using the following BibTeX entry.";
  }

  const rows = window.PAPER_RESULTS || [];
  const metrics = ["match", "visibility", "identity", "position", "size", "heading"];
  const maximum = Object.fromEntries(metrics.map(metric => [metric, Math.max(...rows.map(row => row[metric]))]));
  let sortKey = "position", direction = -1;
  function renderResults() {
    const family = $("#model-filter").value;
    const filtered = rows.filter(row => family === "all" || row.type === family)
      .sort((a, b) => direction * (a[sortKey] - b[sortKey]) || a.model.localeCompare(b.model));
    const fragment = document.createDocumentFragment();
    filtered.forEach(row => {
      const tr = document.createElement("tr");
      [row.model, row.type === "Spatially Enhanced" ? "Spatially enhanced" : row.type].forEach(value => {
        const cell = document.createElement("td"); cell.textContent = value; tr.append(cell);
      });
      metrics.forEach(metric => {
        const cell = document.createElement("td"); cell.textContent = row[metric].toFixed(2);
        if (row[metric] === maximum[metric]) cell.className = "best-score";
        tr.append(cell);
      });
      fragment.append(tr);
    });
    $("#results-body").replaceChildren(fragment);
    $("#result-count").textContent = filtered.length + " models shown.";
    $$("[data-sort]").forEach(button => {
      const active = button.dataset.sort === sortKey;
      button.closest("th").setAttribute("aria-sort", active ? (direction === -1 ? "descending" : "ascending") : "none");
      button.querySelector("span").textContent = active ? (direction === -1 ? "↓" : "↑") : "↕";
    });
  }
  $("#model-filter").addEventListener("change", renderResults);
  $$("[data-sort]").forEach(button => button.addEventListener("click", () => {
    direction = sortKey === button.dataset.sort ? -direction : -1;
    sortKey = button.dataset.sort; renderResults();
  }));
  renderResults();

  const openers = new WeakMap();
  window.openFigure = (src, alt, original, caption = "") => {
    const image = $("#figure-image");
    image.src = src;
    image.alt = alt;
    const figureCaption = $("#figure-caption");
    if (figureCaption) {
      figureCaption.textContent = caption;
      figureCaption.hidden = !caption;
    }
    const link = $("#figure-original");
    link.href = original || src;
    link.textContent = link.pathname.endsWith(".pdf") ? "Open original PDF ↗" : "Open original image ↗";
    const dialog = $("#figure-dialog");
    openers.set(dialog, document.activeElement);
    dialog.showModal();
    document.body.classList.add("dialog-open");
  };
  $$("[data-zoom]").forEach(button => button.addEventListener("click", () => {
    const image = button.querySelector("img");
    window.openFigure(image.src, image.alt, button.dataset.original || image.src.replace(/\.webp$/, ".pdf"));
  }));
  $$("a[data-preview]").forEach(link => link.addEventListener("click", event => {
    if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    window.openFigure(link.dataset.preview, link.textContent, link.href, link.dataset.caption);
  }));
  $$("[data-close]").forEach(button => button.addEventListener("click", () => document.getElementById(button.dataset.close).close()));
  $$("dialog").forEach(dialog => {
    dialog.addEventListener("click", event => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right || event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
    });
    dialog.addEventListener("close", () => {
      if (!$("dialog[open]")) document.body.classList.remove("dialog-open");
      openers.get(dialog)?.focus({ preventScroll: true });
    });
  });
  let resetCopy;
  $("#copy-citation")?.addEventListener("click", async () => {
    let copied = false;
    try { await navigator.clipboard.writeText($("#bibtex").textContent); copied = true; }
    catch {
      const area = document.createElement("textarea");
      area.value = $("#bibtex").textContent; area.style.cssText = "position:fixed;left:-9999px";
      document.body.append(area); area.select(); copied = document.execCommand("copy"); area.remove();
      $("#copy-citation").focus({ preventScroll: true });
    }
    $("#copy-citation").textContent = copied ? "Copied!" : "Select text to copy";
    $("#copy-status").textContent = copied ? "Citation copied." : "Select and copy the citation text manually.";
    clearTimeout(resetCopy);
    resetCopy = setTimeout(() => { $("#copy-citation").textContent = "Copy BibTeX"; }, 2500);
  });
})();
