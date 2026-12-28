(() => {
  "use strict";

  const WRAP_CLASS = "ytps-search-wrap";
  const PAGE_WRAP_ID = "ytps-playlists-page-search";
  const EMPTY_CLASS = "ytps-empty";
  const HIDDEN_CLASS = "ytps-hidden";

  function normalizeText(str) {
    return (str || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .trim();
  }

  function queryTokens(rawQuery) {
    const query = normalizeText(rawQuery);
    return query ? query.split(/\s+/).filter(Boolean) : [];
  }

  function matchesTokens(title, tokens) {
    if (tokens.length === 0) return true;
    const normalized = normalizeText(title);
    return tokens.every((t) => normalized.includes(t));
  }

  function stopYouTubeShortcuts(input, onEscapeClear) {
    const stopKeys = (e) => {
      if (e.key === "Escape") {
        if (input.value) {
          e.stopPropagation();
          e.preventDefault();
          onEscapeClear();
        }
        return;
      }
      e.stopPropagation();
    };
    input.addEventListener("keydown", stopKeys);
    input.addEventListener("keyup", stopKeys);
    input.addEventListener("keypress", stopKeys);
  }

  function buildSearchUI({ placeholder, ariaLabel, emptyText }) {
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
    input.placeholder = placeholder;
    input.autocomplete = "off";
    input.spellcheck = false;
    input.setAttribute("aria-label", ariaLabel);

    const clearBtn = document.createElement("button");
    clearBtn.type = "button";
    clearBtn.className = "ytps-clear-btn";
    clearBtn.textContent = "×";
    clearBtn.setAttribute("aria-label", "Limpiar búsqueda");

    const emptyEl = document.createElement("div");
    emptyEl.className = EMPTY_CLASS;
    emptyEl.textContent = emptyText;

    box.appendChild(icon);
    box.appendChild(input);
    box.appendChild(clearBtn);
    wrap.appendChild(box);

    return { wrap, input, clearBtn, emptyEl };
  }

  function focusInput(input) {
    setTimeout(() => {
      if (input.isConnected && input.offsetParent !== null) {
        input.focus({ preventScroll: true });
      }
    }, 60);
  }

  // ---------------------------------------------------------------------------
  // "Guardar en..." / "Save to..." sheet search
  // ---------------------------------------------------------------------------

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
    const tokens = queryTokens(rawQuery);

    let visibleCount = 0;
    for (const item of items) {
      if (tokens.length === 0) {
        item.classList.remove(HIDDEN_CLASS);
        visibleCount++;
        continue;
      }
      const matches = matchesTokens(getItemTitle(item), tokens);
      item.classList.toggle(HIDDEN_CLASS, !matches);
      if (matches) visibleCount++;
    }

    const emptyEl = content.querySelector(`.${EMPTY_CLASS}`);
    if (emptyEl) {
      emptyEl.classList.toggle("ytps-visible", tokens.length > 0 && visibleCount === 0);
    }
  }

  function attachSearchBar(layout) {
    if (layout.querySelector(`.${WRAP_CLASS}`)) {
      return;
    }

    const header = layout.querySelector(".ytContextualSheetLayoutHeaderContainer");
    const content = layout.querySelector(".ytContextualSheetLayoutContentContainer");
    if (!header || !content) return;

    const { wrap, input, clearBtn, emptyEl } = buildSearchUI({
      placeholder: "Buscar lista...",
      ariaLabel: "Buscar lista de reproducción",
      emptyText: "No se encontraron listas"
    });

    const update = () => {
      clearBtn.classList.toggle("ytps-visible", input.value.length > 0);
      applyFilter(layout, input.value);
    };

    input.addEventListener("input", update);
    stopYouTubeShortcuts(input, () => {
      input.value = "";
      update();
    });

    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      input.value = "";
      update();
      input.focus();
    });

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

  function scanSheets() {
    const layouts = document.querySelectorAll("yt-contextual-sheet-layout");
    for (const layout of layouts) {
      if (isSaveToPlaylistSheet(layout)) {
        attachSearchBar(layout);
      }
    }
  }

  // ---------------------------------------------------------------------------
  // /feed/playlists page filter
  // ---------------------------------------------------------------------------

  let pageListObserver = null;
  let pageInput = null;

  function isPlaylistsPage() {
    return location.pathname.replace(/\/+$/, "") === "/feed/playlists";
  }

  function getActiveBrowse() {
    return document.querySelector("ytd-browse:not([hidden])");
  }

  function getPlaylistCardTitle(item) {
    const titled = item.querySelector("h3[title]");
    if (titled?.getAttribute("title")) {
      return titled.getAttribute("title");
    }

    const lockupTitle = item.querySelector(
      "a.ytLockupMetadataViewModelTitle, a[class*='LockupMetadata'][class*='Title']"
    );
    if (lockupTitle?.textContent?.trim()) {
      return lockupTitle.textContent.trim();
    }

    const videoTitle = item.querySelector("#video-title");
    if (videoTitle) {
      return (
        videoTitle.getAttribute("title") ||
        videoTitle.getAttribute("aria-label") ||
        videoTitle.textContent ||
        ""
      ).trim();
    }

    const formatted = item.querySelector("yt-formatted-string#video-title, #video-title yt-formatted-string");
    if (formatted?.textContent?.trim()) {
      return formatted.textContent.trim();
    }

    const listLink = item.querySelector('a[href*="list="]');
    if (listLink) {
      return (
        listLink.getAttribute("title") ||
        listLink.getAttribute("aria-label") ||
        listLink.textContent ||
        ""
      ).trim();
    }

    return "";
  }

  function getPlaylistCards(root) {
    if (!root) return [];

    const richItems = root.querySelectorAll("ytd-rich-item-renderer");
    if (richItems.length) {
      const cards = [];
      for (const item of richItems) {
        if (item.querySelector('a[href*="list="]')) {
          cards.push(item);
        }
      }
      if (cards.length) return cards;
    }

    const gridPlaylists = root.querySelectorAll("ytd-grid-playlist-renderer");
    if (gridPlaylists.length) {
      return Array.from(gridPlaylists);
    }

    const cards = [];
    const lockups = root.querySelectorAll("yt-lockup-view-model");
    for (const lockup of lockups) {
      if (
        lockup.querySelector('a[href*="list="]') ||
        lockup.querySelector("h3[title]")
      ) {
        cards.push(lockup);
      }
    }
    return cards;
  }

  function findPageAnchor(browse) {
    if (!browse) return null;

    const candidates = [
      browse.querySelector("ytd-rich-grid-renderer #header"),
      browse.querySelector("#header-container"),
      browse.querySelector("ytd-section-list-renderer"),
      browse.querySelector("ytd-rich-grid-renderer"),
      browse.querySelector("ytd-grid-renderer"),
      browse.querySelector("ytd-item-section-renderer"),
      browse.querySelector("#primary")
    ];

    for (const el of candidates) {
      if (el) return el;
    }
    return null;
  }

  function applyPlaylistsPageFilter(rawQuery) {
    const browse = getActiveBrowse();
    if (!browse) return;

    const tokens = queryTokens(rawQuery);
    const cards = getPlaylistCards(browse);
    let visibleCount = 0;

    for (const card of cards) {
      if (tokens.length === 0) {
        card.classList.remove(HIDDEN_CLASS);
        visibleCount++;
        continue;
      }
      const matches = matchesTokens(getPlaylistCardTitle(card), tokens);
      card.classList.toggle(HIDDEN_CLASS, !matches);
      if (matches) visibleCount++;
    }

    const emptyEl = document.querySelector(`#${PAGE_WRAP_ID} .${EMPTY_CLASS}`);
    if (emptyEl) {
      emptyEl.classList.toggle(
        "ytps-visible",
        tokens.length > 0 && cards.length > 0 && visibleCount === 0
      );
    }
  }

  function clearPlaylistsPageFilter() {
    const browse = getActiveBrowse();
    if (!browse) return;
    for (const card of getPlaylistCards(browse)) {
      card.classList.remove(HIDDEN_CLASS);
    }
  }

  function detachPlaylistsPageSearch() {
    if (pageListObserver) {
      pageListObserver.disconnect();
      pageListObserver = null;
    }
    pageInput = null;
    clearPlaylistsPageFilter();
    document.getElementById(PAGE_WRAP_ID)?.remove();
  }

  function attachPlaylistsPageSearch() {
    if (!isPlaylistsPage()) {
      detachPlaylistsPageSearch();
      return;
    }

    const existing = document.getElementById(PAGE_WRAP_ID);
    if (existing) {
      if (pageInput?.value) {
        applyPlaylistsPageFilter(pageInput.value);
      }
      return;
    }

    const browse = getActiveBrowse();
    const anchor = findPageAnchor(browse);
    if (!anchor) return;

    const { wrap, input, clearBtn, emptyEl } = buildSearchUI({
      placeholder: "Buscar lista...",
      ariaLabel: "Buscar lista de reproducción",
      emptyText: "No se encontraron listas"
    });
    wrap.id = PAGE_WRAP_ID;
    wrap.classList.add("ytps-page-search");
    wrap.appendChild(emptyEl);

    const update = () => {
      clearBtn.classList.toggle("ytps-visible", input.value.length > 0);
      applyPlaylistsPageFilter(input.value);
    };

    input.addEventListener("input", update);
    stopYouTubeShortcuts(input, () => {
      input.value = "";
      update();
    });

    clearBtn.addEventListener("click", (e) => {
      e.stopPropagation();
      input.value = "";
      update();
      input.focus();
    });

    if (anchor.id === "header" || anchor.id === "header-container") {
      anchor.appendChild(wrap);
    } else {
      anchor.insertAdjacentElement("afterbegin", wrap);
    }

    pageInput = input;

    if (pageListObserver) {
      pageListObserver.disconnect();
    }
    pageListObserver = new MutationObserver(() => {
      if (!isPlaylistsPage()) {
        detachPlaylistsPageSearch();
        return;
      }
      if (!document.getElementById(PAGE_WRAP_ID)) {
        attachPlaylistsPageSearch();
        return;
      }
      if (pageInput?.value) {
        applyPlaylistsPageFilter(pageInput.value);
      }
    });
    pageListObserver.observe(browse, { childList: true, subtree: true });
  }

  function scanPlaylistsPage() {
    if (isPlaylistsPage()) {
      attachPlaylistsPageSearch();
    } else {
      detachPlaylistsPageSearch();
    }
  }

  // ---------------------------------------------------------------------------
  // Boot
  // ---------------------------------------------------------------------------

  function scan() {
    scanSheets();
    scanPlaylistsPage();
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

  bodyObserver.observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener("yt-navigate-finish", scan);
  document.addEventListener("yt-page-data-updated", scan);
  scan();
})();
