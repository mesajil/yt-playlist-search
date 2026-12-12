(() => {
  "use strict";

  const WRAP_CLASS = "ytps-search-wrap";
  const EMPTY_CLASS = "ytps-empty";
  const HIDDEN_CLASS = "ytps-hidden";

  function normalizeText(str) {
    return (str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function getItemTitle(item) {
    const titleEl = item.querySelector(".ytListItemViewModelTitle");
    if (titleEl && titleEl.textContent) {
      return titleEl.textContent;
    }
    const btn = item.querySelector("button[aria-label]");
    if (btn) {
      return btn.getAttribute("aria-label") || "";
    }
    return item.textContent || "";
  }

  function isSaveToPlaylistSheet(layout) {
    if (!layout || layout.tagName.toLowerCase() !== "yt-contextual-sheet-layout") {
      return false;
    }
    const content = layout.querySelector(".ytContextualSheetLayoutContentContainer");
    if (!content) return false;
    const items = content.querySelectorAll("toggleable-list-item-view-model");
    if (items.length === 0) return false;

    // Confirm it's the playlist sheet (has collection thumbnails or save-to header)
    if (content.querySelector("yt-collection-thumbnail-view-model")) {
      return true;
    }
    const header = layout.querySelector("yt-panel-header-view-model");
    const headerText = normalizeText(
      (header?.getAttribute("aria-label") || "") + " " + (header?.textContent || "")
    );
    return /guardar|save|lista|playlist/.test(headerText);
  }

  function applyFilter(layout, rawQuery) {
    const content = layout.querySelector(".ytContextualSheetLayoutContentContainer");
    if (!content) return;

    const items = content.querySelectorAll("toggleable-list-item-view-model");
    const query = normalizeText(rawQuery);
    const tokens = query ? query.split(/\s+/).filter(Boolean) : [];

    let visibleCount = 0;
    for (const item of items) {
      if (tokens.length === 0) {
        item.classList.remove(HIDDEN_CLASS);
        visibleCount++;
        continue;
      }
      const title = normalizeText(getItemTitle(item));
      const matches = tokens.every((t) => title.includes(t));
      item.classList.toggle(HIDDEN_CLASS, !matches);
      if (matches) visibleCount++;
    }

    const emptyEl = content.querySelector(`.${EMPTY_CLASS}`);
    if (emptyEl) {
      emptyEl.classList.toggle("ytps-visible", tokens.length > 0 && visibleCount === 0);
    }
  }

  function focusInput(input) {
    setTimeout(() => {
      if (input.isConnected && input.offsetParent !== null) {
        input.focus({ preventScroll: true });
      }
    }, 60);
  }

  function attachSearchBar(layout) {
    if (layout.querySelector(`.${WRAP_CLASS}`)) {
      return;
    }

    const header = layout.querySelector(".ytContextualSheetLayoutHeaderContainer");
    const content = layout.querySelector(".ytContextualSheetLayoutContentContainer");
    if (!header || !content) return;

    const wrap = document.createElement("div");
    wrap.className = WRAP_CLASS;

    const box = document.createElement("div");
    box.className = "ytps-input-box";

    const icon = document.createElement("span");
    icon.className = "ytps-search-icon";
    icon.innerHTML =
      '<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true">' +
      '<path d="M15.5 14h-.79l-.28-.27A6.471 6.471 0 0016 9.5 6.5 6.5 0 109.5 16c1.61 0 3.09-.59 4.23-1.57l.27.28v.79l5 4.99L20.49 19l-4.99-5zm-6 0C7.01 14 5 11.99 5 9.5S7.01 5 9.5 5 14 7.01 14 9.5 11.99 14 9.5 14z"/>' +
      "</svg>";

    const input = document.createElement("input");
    input.type = "text";
    input.className = "ytps-input";
    input.placeholder = "Buscar lista...";
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-label", "Buscar lista de reproducción");

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "ytps-clear-btn";
    clearBtn.textContent = "×";
    clearBtn.setAttribute("aria-label", "Limpiar búsqueda");

    const emptyEl = document.createElement("div");
    emptyEl.className = EMPTY_CLASS;
    emptyEl.textContent = "No se encontraron listas";

    const update = () => {
      clearBtn.classList.toggle("ytps-visible", input.value.length > 0);
      applyFilter(layout, input.value);
    };

    input.addEventListener("input", update);

    // Prevent YouTube global keyboard shortcuts (k, j, l, f, m, space, /, etc.)
    const stopKeys = (e) => {
      if (e.key === "Escape") {
        if (input.value) {
          e.stopPropagation();
          e.preventDefault();
          input.value = "";
          update();
        }
        return;
      }
      e.stopPropagation();
    };
    input.addEventListener("keydown", stopKeys);
    input.addEventListener("keyup", stopKeys);
    input.addEventListener("keypress", stopKeys);

    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      input.value = "";
      update();
      input.focus();
    });

    box.appendChild(icon);
    box.appendChild(input);
    box.appendChild(clearBtn);
    wrap.appendChild(box);

    header.insertAdjacentElement("afterend", wrap);
    content.appendChild(emptyEl);

    // Re-apply filter if YouTube adds/updates list items dynamically
    const listObserver = new MutationObserver(() => {
      if (input.value) {
        applyFilter(layout, input.value);
      }
    });
    listObserver.observe(content, { childList: true, subtree: true });

    // Watch parent dropdown visibility so reopening resets and focuses the search bar
    const dropdown = layout.closest("tp-yt-iron-dropdown");
    if (dropdown) {
      let wasHidden = dropdown.getAttribute("aria-hidden") === "true";
      const dropdownObserver = new MutationObserver(() => {
        const isHidden =
          dropdown.getAttribute("aria-hidden") === "true" ||
          dropdown.style.display === "none";
        if (wasHidden && !isHidden) {
          input.value = "";
          update();
          focusInput(input);
        }
        wasHidden = isHidden;
      });
      dropdownObserver.observe(dropdown, {
        attributes: true,
        attributeFilter: ["aria-hidden", "style"]
      });
    }

    focusInput(input);
  }

  function scan() {
    const layouts = document.querySelectorAll("yt-contextual-sheet-layout");
    for (const layout of layouts) {
      if (isSaveToPlaylistSheet(layout)) {
        attachSearchBar(layout);
      }
    }
  }

  let scheduled = false;
  const bodyObserver = new MutationObserver(() => {
    if (scheduled) return;
    scheduled = true;
    requestAnimationFrame(() => {
      scheduled = false;
      scan();
    });
  });

  bodyObserver.observe(document.body, { childList: true, subtree: true });
  scan();
})();
