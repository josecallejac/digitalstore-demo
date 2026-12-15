(() => {
  const mobileBar = document.querySelector(".mobile-whatsapp-bar");

  if (mobileBar) {
    const mobileViewport = window.matchMedia("(max-width: 700px)");
    const pageCallsToAction = Array.from(
      document.querySelectorAll('[data-metric-event="whatsapp_click"]'),
    ).filter((element) => element !== mobileBar);

    const updateMobileBar = () => {
      if (!mobileViewport.matches) {
        mobileBar.classList.remove("is-hidden");
        return;
      }

      const hasVisibleCallToAction = pageCallsToAction.some((element) => {
        const bounds = element.getBoundingClientRect();
        return bounds.top < window.innerHeight && bounds.bottom > 0;
      });
      mobileBar.classList.toggle("is-hidden", hasVisibleCallToAction);
    };

    window.addEventListener("scroll", updateMobileBar, { passive: true });
    window.addEventListener("resize", updateMobileBar);
    mobileViewport.addEventListener?.("change", updateMobileBar);
    updateMobileBar();
  }

  const catalogFilters = document.querySelector("[data-catalog-filters]");
  const catalogSearch = document.querySelector("[data-catalog-search]");
  const catalogSearchClear = document.querySelector("[data-catalog-search-clear]");
  const catalogSearchStatus = document.querySelector("[data-catalog-search-status]");
  const catalogItems = Array.from(document.querySelectorAll("[data-catalog-kind]"));
  if ((catalogFilters || catalogSearch) && catalogItems.length) {
    let selectedCatalogKind = "all";
    const normalizeCatalogText = (value) => String(value || "")
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLocaleLowerCase("es-CL");
    const updateCatalogVisibility = () => {
      const query = normalizeCatalogText(catalogSearch?.value).trim();
      let visibleCount = 0;
      catalogItems.forEach((item) => {
        const hasKind = selectedCatalogKind === "all" || item.dataset.catalogKind === selectedCatalogKind;
        const haystack = normalizeCatalogText(item.dataset.catalogSearchText || item.textContent);
        const matches = hasKind && (!query || haystack.includes(query));
        item.hidden = !matches;
        if (matches) visibleCount += 1;
      });
      if (catalogSearchStatus) {
        catalogSearchStatus.textContent = query
          ? `${visibleCount} artículo${visibleCount === 1 ? "" : "s"} encontrado${visibleCount === 1 ? "" : "s"}.`
          : "";
      }
      if (catalogSearchClear) catalogSearchClear.hidden = !query;
    };
    catalogSearch?.addEventListener("input", updateCatalogVisibility);
    catalogSearchClear?.addEventListener("click", () => {
      if (!catalogSearch) return;
      catalogSearch.value = "";
      updateCatalogVisibility();
      catalogSearch.focus();
    });
    if (catalogFilters) {
    catalogFilters.addEventListener("click", (event) => {
      const button = event.target.closest("[data-catalog-filter]");
      if (!button) return;
      selectedCatalogKind = button.dataset.catalogFilter;
      catalogFilters.querySelectorAll("[data-catalog-filter]").forEach((control) => {
        const isActive = control === button;
        control.classList.toggle("is-active", isActive);
        control.setAttribute("aria-pressed", isActive ? "true" : "false");
      });
      updateCatalogVisibility();
    });
    }
  }

  const root = document.querySelector("[data-public-analytics]");
  const endpoint = root?.dataset.analyticsEventUrl;
  const csrfToken = root?.dataset.analyticsCsrfToken;
  const allowedEvents = new Set(["page_view", "whatsapp_click", "map_click"]);

  function track(eventName, catalogKey) {
    if (!root || !endpoint || !csrfToken || !allowedEvents.has(eventName)) return;

    const beaconData = new FormData();
    beaconData.append("event", eventName);
    beaconData.append("csrfmiddlewaretoken", csrfToken);
    if (catalogKey) {
      beaconData.append("catalog_key", catalogKey);
    }

    let beaconSent = false;
    if (typeof navigator.sendBeacon === "function") {
      try {
        beaconSent = navigator.sendBeacon(endpoint, beaconData);
      } catch (_e) {
        beaconSent = false;
      }
    }
    if (beaconSent) {
      return;
    }

    if (typeof window.fetch !== "function") return;

    const fallbackData = new URLSearchParams();
    fallbackData.append("event", eventName);
    fallbackData.append("csrfmiddlewaretoken", csrfToken);
    if (catalogKey) {
      fallbackData.append("catalog_key", catalogKey);
    }
    try {
      window
        .fetch(endpoint, {
          method: "POST",
          body: fallbackData,
          credentials: "same-origin",
          headers: { "X-CSRFToken": csrfToken },
          keepalive: true,
        })
        .catch(() => {});
    } catch (_e) {}
  }

  window.trackPublicMetric = track;

  if (root && endpoint && csrfToken) {
    track("page_view");
  }

  const handleCopyUrl = async (url, feedbackEl) => {
    if (!url) return false;
    let success = false;
    try {
      if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
        await navigator.clipboard.writeText(url);
        success = true;
      }
    } catch (_err) {
      success = false;
    }
    const msg = success
      ? "Enlace copiado al portapapeles."
      : "No se pudo copiar automáticamente.";
    if (feedbackEl) feedbackEl.textContent = msg;
    return success;
  };

  const handleShareUrl = async (url, title, text, feedbackEl) => {
    if (!url) return;
    let isUserCancel = false;

    if (typeof navigator.share === "function") {
      try {
        await navigator.share({ title, text, url });
        if (feedbackEl) feedbackEl.textContent = "Enlace listo para compartir.";
        return;
      } catch (err) {
        if (err && err.name === "AbortError") {
          isUserCancel = true;
        }
      }
    }

    if (isUserCancel) return;

    const copied = await handleCopyUrl(url, null);
    if (feedbackEl) {
      if (copied) {
        feedbackEl.textContent = "No se pudo abrir el menú de compartir. Copiamos el enlace al portapapeles.";
      } else {
        feedbackEl.textContent = "No se pudo compartir. Puedes copiar el enlace manualmente.";
      }
    }
  };

  document.addEventListener("click", async (event) => {
    if (!(event.target instanceof Element)) return;
    const trigger = event.target.closest("[data-metric-event]");
    if (trigger) track(trigger.dataset.metricEvent, trigger.dataset.catalogKey);

    const copyBtn = event.target.closest("[data-copy-url]");
    if (copyBtn) {
      const url = copyBtn.dataset.copyUrl;
      const feedbackEl = document.querySelector(copyBtn.dataset.feedbackTarget || "[data-share-feedback]") || copyBtn.parentElement?.querySelector(".share-feedback");
      await handleCopyUrl(url, feedbackEl);
      return;
    }

    const shareBtn = event.target.closest("[data-share-url]");
    if (shareBtn) {
      const url = shareBtn.dataset.shareUrl;
      const title = shareBtn.dataset.shareTitle || document.title;
      const text = shareBtn.dataset.shareText || "";
      const feedbackEl = document.querySelector(shareBtn.dataset.feedbackTarget || "[data-share-feedback]") || shareBtn.parentElement?.querySelector(".share-feedback");
      await handleShareUrl(url, title, text, feedbackEl);
    }
  });

  // --- Grouped Consultation (Consulta Agrupada) ---
  const groupedBar = document.getElementById("grouped-consultation-bar");
  const groupedDialog = document.getElementById("grouped-consultation-dialog");

  if (groupedBar && groupedDialog) {
    // Reveal add buttons progressively now that JS is active
    document.querySelectorAll("[data-grouped-add]").forEach((btn) => {
      btn.removeAttribute("hidden");
    });

    const businessName = groupedBar.dataset.businessName || "";
    const rawPhone = groupedBar.dataset.whatsappPhone || "";
    const phoneDigits = rawPhone.replace(/\D/g, "");

    const barCountEl = document.getElementById("grouped-bar-count");
    const barLabelEl = document.getElementById("grouped-bar-label");
    const barOpenBtn = document.getElementById("grouped-bar-open-btn");
    const barClearBtn = document.getElementById("grouped-bar-clear-btn");

    const dialogCloseBtn = document.getElementById("grouped-dialog-close");
    const itemsCountEl = document.getElementById("grouped-items-count");
    const clearAllBtn = document.getElementById("grouped-clear-all-btn");
    const maxAlertEl = document.getElementById("grouped-max-alert");
    const itemsListEl = document.getElementById("grouped-items-list");

    const messageTextarea = document.getElementById("grouped-message-text");
    const resetMessageBtn = document.getElementById("grouped-reset-message-btn");
    const dirtyWarningEl = document.getElementById("grouped-dirty-warning");
    const lengthWarningEl = document.getElementById("grouped-length-warning");

    const sendWhatsAppBtn = document.getElementById("grouped-send-whatsapp");
    const copyMessageBtn = document.getElementById("grouped-copy-message");
    const copyStatusEl = document.getElementById("grouped-copy-status");

    // In-memory selection state: Map<catalogKey, { key, name, quantity }>
    const selectedItems = new Map();
    let isMessageDirty = false;

    const parseQuantity = (raw) => {
      const str = String(raw ?? "").trim();
      if (!str) return 1;
      const num = Number(str);
      if (!Number.isFinite(num) || Number.isNaN(num)) return 1;
      const intVal = Math.round(num);
      if (intVal < 1) return 1;
      if (intVal > 99) return 99;
      return intVal;
    };

    const buildDefaultMessage = () => {
      if (selectedItems.size === 0) return "";
      const lines = [];
      const greeting = businessName
        ? `Hola, vi ${businessName} y quisiera consultar por disponibilidad de los siguientes artículos:`
        : "Hola, quisiera consultar por disponibilidad de los siguientes artículos:";
      lines.push(greeting);
      lines.push("");
      for (const item of selectedItems.values()) {
        lines.push(`- ${item.quantity}x ${item.name}`);
      }
      lines.push("");
      lines.push("¿Tienen disponibilidad o stock? ¡Muchas gracias!");
      return lines.join("\n");
    };

    const checkMessageLength = () => {
      if (!lengthWarningEl) return;
      const text = messageTextarea ? messageTextarea.value : "";
      const encodedLen = encodeURIComponent(text).length;
      if (encodedLen > 1500) {
        lengthWarningEl.classList.remove("is-hidden");
      } else {
        lengthWarningEl.classList.add("is-hidden");
      }
    };

    const onSelectionChange = () => {
      if (selectedItems.size === 0) {
        if (!isMessageDirty && messageTextarea) {
          messageTextarea.value = "";
        }
        if (dirtyWarningEl) dirtyWarningEl.classList.add("is-hidden");
      } else if (isMessageDirty) {
        if (dirtyWarningEl) dirtyWarningEl.classList.remove("is-hidden");
      } else {
        if (messageTextarea) {
          messageTextarea.value = buildDefaultMessage();
        }
        if (dirtyWarningEl) dirtyWarningEl.classList.add("is-hidden");
      }
      checkMessageLength();
      updateUI();
    };

    const renderItemsList = () => {
      if (!itemsListEl) return;
      if (selectedItems.size === 0) {
        itemsListEl.innerHTML = '<li class="grouped-item-empty">No hay artículos seleccionados para consultar.</li>';
        return;
      }

      const emptyNotice = itemsListEl.querySelector(".grouped-item-empty");
      if (emptyNotice) emptyNotice.remove();

      // Remove rows that no longer exist in selectedItems
      const existingRows = Array.from(itemsListEl.querySelectorAll(".grouped-item-row"));
      for (const row of existingRows) {
        const k = row.dataset.key;
        if (!selectedItems.has(k)) {
          row.remove();
        }
      }

      // Add or update rows without destroying existing elements
      for (const [key, item] of selectedItems.entries()) {
        let row = existingRows.find((r) => r.dataset.key === key);
        if (!row) {
          row = document.createElement("li");
          row.className = "grouped-item-row";
          row.dataset.key = key;

          const nameSpan = document.createElement("span");
          nameSpan.className = "grouped-item-name";
          nameSpan.textContent = item.name;

          const controlsDiv = document.createElement("div");
          controlsDiv.className = "grouped-item-controls";

          const decrBtn = document.createElement("button");
          decrBtn.type = "button";
          decrBtn.className = "grouped-qty-btn grouped-qty-minus";
          decrBtn.textContent = "−";
          decrBtn.setAttribute("aria-label", `Disminuir cantidad de ${item.name}`);
          decrBtn.addEventListener("click", () => {
            if (item.quantity > 1) {
              item.quantity -= 1;
              const inputEl = row.querySelector(".grouped-qty-input");
              if (inputEl) inputEl.value = String(item.quantity);
              onSelectionChange();
            } else {
              selectedItems.delete(key);
              row.remove();
              onSelectionChange();
            }
          });

          const qtyInput = document.createElement("input");
          qtyInput.type = "number";
          qtyInput.className = "grouped-qty-input";
          qtyInput.value = String(item.quantity);
          qtyInput.min = "1";
          qtyInput.max = "99";
          qtyInput.setAttribute("aria-label", `Cantidad de ${item.name}`);

          const commitQty = () => {
            const parsed = parseQuantity(qtyInput.value);
            item.quantity = parsed;
            qtyInput.value = String(parsed);
            onSelectionChange();
          };
          qtyInput.addEventListener("change", commitQty);

          const incrBtn = document.createElement("button");
          incrBtn.type = "button";
          incrBtn.className = "grouped-qty-btn grouped-qty-plus";
          incrBtn.textContent = "+";
          incrBtn.setAttribute("aria-label", `Aumentar cantidad de ${item.name}`);
          incrBtn.addEventListener("click", () => {
            if (item.quantity < 99) {
              item.quantity += 1;
              const inputEl = row.querySelector(".grouped-qty-input");
              if (inputEl) inputEl.value = String(item.quantity);
              onSelectionChange();
            }
          });

          const removeBtn = document.createElement("button");
          removeBtn.type = "button";
          removeBtn.className = "grouped-item-remove";
          removeBtn.textContent = "Quitar";
          removeBtn.setAttribute("aria-label", `Quitar ${item.name} de la consulta`);
          removeBtn.addEventListener("click", () => {
            selectedItems.delete(key);
            row.remove();
            onSelectionChange();
          });

          controlsDiv.appendChild(decrBtn);
          controlsDiv.appendChild(qtyInput);
          controlsDiv.appendChild(incrBtn);
          controlsDiv.appendChild(removeBtn);

          row.appendChild(nameSpan);
          row.appendChild(controlsDiv);
          itemsListEl.appendChild(row);
        } else {
          // Existing row: ensure input value reflects state without stealing focus
          const qtyInput = row.querySelector(".grouped-qty-input");
          if (qtyInput && qtyInput.value !== String(item.quantity)) {
            qtyInput.value = String(item.quantity);
          }
        }
      }
    };

    const updateUI = () => {
      const distinctCount = selectedItems.size;
      let totalUnits = 0;
      for (const item of selectedItems.values()) {
        totalUnits += item.quantity;
      }

      // 1. Floating bar & body class for mobile bar overlap prevention
      if (distinctCount > 0) {
        groupedBar.classList.remove("is-hidden");
        if (document.body && document.body.classList) {
          document.body.classList.add("has-grouped-selection");
        }
        if (barCountEl) barCountEl.textContent = String(distinctCount);
        if (barLabelEl) {
          barLabelEl.textContent = distinctCount === 1
            ? `artículo (${totalUnits} unid.) para consultar`
            : `artículos (${totalUnits} unid.) para consultar`;
        }
      } else {
        groupedBar.classList.add("is-hidden");
        if (document.body && document.body.classList) {
          document.body.classList.remove("has-grouped-selection");
        }
      }

      // 2. Dialog counter & max alert
      if (itemsCountEl) itemsCountEl.textContent = String(distinctCount);
      if (maxAlertEl) {
        if (distinctCount >= 20) {
          maxAlertEl.classList.remove("is-hidden");
        } else {
          maxAlertEl.classList.add("is-hidden");
        }
      }

      // 3. Render items list with node preservation
      renderItemsList();
    };

    // Add item handler
    const addItem = (key, name) => {
      if (!key) return;
      if (selectedItems.has(key)) {
        const item = selectedItems.get(key);
        if (item.quantity < 99) {
          item.quantity += 1;
        }
      } else {
        if (selectedItems.size >= 20) {
          if (maxAlertEl) maxAlertEl.classList.remove("is-hidden");
          return;
        }
        selectedItems.set(key, { key, name: name || "Artículo", quantity: 1 });
      }
      onSelectionChange();
    };

    // Open/Close dialog
    const openDialog = () => {
      updateUI();
      if (!phoneDigits) {
        if (sendWhatsAppBtn) sendWhatsAppBtn.style.display = "none";
        if (copyMessageBtn) {
          copyMessageBtn.className = "button button-dark";
          copyMessageBtn.textContent = "Copiar mensaje para consultar";
        }
      }
      if (typeof groupedDialog.showModal === "function") {
        groupedDialog.showModal();
      } else {
        groupedDialog.setAttribute("open", "");
      }
    };

    const closeDialog = () => {
      if (typeof groupedDialog.close === "function") {
        groupedDialog.close();
      } else {
        groupedDialog.removeAttribute("open");
      }
    };

    const clearAll = () => {
      selectedItems.clear();
      isMessageDirty = false;
      if (messageTextarea) messageTextarea.value = "";
      if (copyStatusEl) copyStatusEl.textContent = "";
      if (dirtyWarningEl) dirtyWarningEl.classList.add("is-hidden");
      closeDialog();
      updateUI();
    };

    // Listeners
    barOpenBtn?.addEventListener("click", openDialog);
    barClearBtn?.addEventListener("click", clearAll);
    dialogCloseBtn?.addEventListener("click", closeDialog);
    clearAllBtn?.addEventListener("click", clearAll);

    // Close on backdrop click
    groupedDialog.addEventListener("click", (e) => {
      if (e.target === groupedDialog) closeDialog();
    });

    // Textarea manual edits
    messageTextarea?.addEventListener("input", () => {
      isMessageDirty = true;
      checkMessageLength();
    });

    // Reset message
    resetMessageBtn?.addEventListener("click", () => {
      isMessageDirty = false;
      if (dirtyWarningEl) dirtyWarningEl.classList.add("is-hidden");
      if (messageTextarea) {
        messageTextarea.value = buildDefaultMessage();
      }
      checkMessageLength();
    });

    // Send WhatsApp (aggregated metric, no catalogKey)
    sendWhatsAppBtn?.addEventListener("click", () => {
      if (selectedItems.size === 0) {
        if (copyStatusEl) copyStatusEl.textContent = "Selecciona al menos un artículo para consultar.";
        return;
      }
      const text = messageTextarea ? messageTextarea.value.trim() : "";
      if (!text) {
        if (copyStatusEl) copyStatusEl.textContent = "El mensaje está vacío.";
        return;
      }
      if (!phoneDigits) {
        if (copyStatusEl) copyStatusEl.textContent = "WhatsApp no configurado. Puedes copiar el mensaje.";
        return;
      }
      try {
        if (typeof window.trackPublicMetric === "function") {
          window.trackPublicMetric("whatsapp_click");
        }
      } catch (_err) {}
      const url = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(text)}`;
      window.open(url, "_blank", "noopener,noreferrer");
    });

    // Copy message
    copyMessageBtn?.addEventListener("click", async () => {
      if (selectedItems.size === 0 && (!messageTextarea || !messageTextarea.value.trim())) {
        if (copyStatusEl) copyStatusEl.textContent = "No hay artículos ni mensaje para copiar.";
        return;
      }
      const text = messageTextarea ? messageTextarea.value : "";
      if (!text) return;
      let copied = false;
      try {
        if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
          await navigator.clipboard.writeText(text);
          copied = true;
        }
      } catch (_err) {
        copied = false;
      }
      if (!copied && messageTextarea) {
        try {
          messageTextarea.select();
          copied = document.execCommand("copy");
        } catch (_e) {
          copied = false;
        }
      }
      if (copyStatusEl) {
        copyStatusEl.textContent = copied
          ? "Mensaje copiado al portapapeles."
          : "Selecciona el texto del mensaje y cópialo manualmente.";
      }
    });

    // Global listener for + Consultar varios / + Varios buttons
    document.addEventListener("click", (event) => {
      if (!(event.target instanceof Element)) return;
      const addBtn = event.target.closest("[data-grouped-add]");
      if (addBtn) {
        const key = addBtn.dataset.catalogKey;
        const name = addBtn.dataset.itemName;
        addItem(key, name);
      }
    });

    // Export helpers for testing
    window.__groupedConsultation = {
      selectedItems,
      addItem,
      clearAll,
      buildDefaultMessage,
      parseQuantity,
      updateUI,
    };
  }
})();
