/**
 * CleanSheet UI controller — wires file input, rules, preview table, recipes, exports, and Pro roadmap modal.
 */
(function () {
  const PAGE_SIZE = 50;

  const state = {
    filename: "",
    headers: [],
    rawRows: [],
    rules: window.CleanSheetCleaner.createDefaultRules(),
    result: null,
    viewMode: "cleaned", // cleaned | diff | original
    searchQuery: "",
    page: 1
  };

  // Elements
  const el = {
    fileInput: document.getElementById("file-input"),
    dropzone: document.getElementById("dropzone"),
    pastePanel: document.getElementById("paste-panel"),
    pasteTextarea: document.getElementById("paste-textarea"),
    workbench: document.getElementById("workbench"),

    btnHeroUpload: document.getElementById("btn-hero-upload"),
    btnLoadCrm: document.getElementById("btn-load-crm-sample"),
    btnLoadTelecom: document.getElementById("btn-load-telecom-sample"),
    btnDropzoneBrowse: document.getElementById("btn-dropzone-browse"),
    btnTogglePaste: document.getElementById("btn-toggle-paste"),
    btnLoadPasted: document.getElementById("btn-load-pasted"),
    btnCancelPaste: document.getElementById("btn-cancel-paste"),
    btnNewFile: document.getElementById("btn-new-file"),
    btnResetRules: document.getElementById("btn-reset-rules"),

    metricFilename: document.getElementById("metric-filename"),
    metricRows: document.getElementById("metric-rows"),
    metricDupes: document.getElementById("metric-dupes"),
    metricEmpty: document.getElementById("metric-empty"),
    metricCells: document.getElementById("metric-cells"),

    ruleTrim: document.getElementById("rule-trim"),
    ruleEmptyRows: document.getElementById("rule-empty-rows"),
    ruleNormalizeEmails: document.getElementById("rule-normalize-emails"),
    ruleNormalizeDates: document.getElementById("rule-normalize-dates"),
    ruleDedupe: document.getElementById("rule-dedupe"),
    dedupeOptions: document.getElementById("dedupe-options"),
    dedupeColumn: document.getElementById("dedupe-column"),
    ruleDedupeCI: document.getElementById("rule-dedupe-case-insensitive"),

    formatColumn: document.getElementById("format-column"),
    formatCase: document.getElementById("format-case"),
    toggleColumnVisible: document.getElementById("toggle-column-visible"),

    findColumn: document.getElementById("find-column"),
    findText: document.getElementById("find-text"),
    replaceText: document.getElementById("replace-text"),
    findRegex: document.getElementById("find-regex"),

    btnExportRecipe: document.getElementById("btn-export-recipe"),
    btnImportRecipe: document.getElementById("btn-import-recipe"),
    recipeInput: document.getElementById("recipe-input"),

    viewCleaned: document.getElementById("view-cleaned"),
    viewDiff: document.getElementById("view-diff"),
    viewOriginal: document.getElementById("view-original"),
    previewSearch: document.getElementById("preview-search"),

    btnDownloadCsv: document.getElementById("btn-download-csv"),
    btnMoreExports: document.getElementById("btn-more-exports"),
    exportMenu: document.getElementById("export-menu"),
    btnDownloadCsvBom: document.getElementById("btn-download-csv-bom"),
    btnDownloadTsv: document.getElementById("btn-download-tsv"),
    btnDownloadJson: document.getElementById("btn-download-json"),
    btnCopyCsv: document.getElementById("btn-copy-csv"),

    thead: document.getElementById("preview-thead"),
    tbody: document.getElementById("preview-tbody"),
    paginationInfo: document.getElementById("pagination-info"),
    btnPrevPage: document.getElementById("btn-prev-page"),
    btnNextPage: document.getElementById("btn-next-page"),
    pageIndicator: document.getElementById("page-indicator"),

    toast: document.getElementById("toast"),

    btnProHeader: document.getElementById("btn-pro-header"),
    btnProFooter: document.getElementById("btn-pro-footer"),
    proModal: document.getElementById("pro-modal"),
    btnCloseModal: document.getElementById("btn-close-modal"),
    btnCancelModal: document.getElementById("btn-cancel-modal"),
    proFeedbackForm: document.getElementById("pro-feedback-form"),
    proNote: document.getElementById("pro-note")
  };

  let toastTimer = null;

  function showToast(message) {
    el.toast.textContent = message;
    el.toast.classList.remove("hidden");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      el.toast.classList.add("hidden");
    }, 2800);
  }

  function downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  function baseFilename() {
    return (state.filename || "cleaned_data").replace(/\.[^.]+$/, "");
  }

  function populateColumnSelectors() {
    // Dedupe column
    el.dedupeColumn.innerHTML = '<option value="__ALL__">All columns (exact row)</option>';
    el.findColumn.innerHTML = '<option value="__ALL__">All columns</option>';
    el.formatColumn.innerHTML = "";

    state.headers.forEach((h, i) => {
      const opt1 = document.createElement("option");
      opt1.value = String(i);
      opt1.textContent = h;
      el.dedupeColumn.appendChild(opt1);

      const opt2 = opt1.cloneNode(true);
      el.findColumn.appendChild(opt2);

      const opt3 = opt1.cloneNode(true);
      el.formatColumn.appendChild(opt3);
    });

    syncColumnControls();
  }

  function syncColumnControls() {
    const idx = parseInt(el.formatColumn.value || "0", 10);
    el.formatCase.value = state.rules.columnCase[idx] || "none";
    el.toggleColumnVisible.checked = !state.rules.hiddenColumns[idx];
  }

  function syncRuleInputs() {
    el.ruleTrim.checked = state.rules.trim;
    el.ruleEmptyRows.checked = state.rules.removeEmptyRows;
    el.ruleNormalizeEmails.checked = state.rules.normalizeEmails;
    el.ruleNormalizeDates.checked = state.rules.normalizeDates;
    el.ruleDedupe.checked = state.rules.dedupe;
    el.dedupeOptions.classList.toggle("hidden", !state.rules.dedupe);
    el.dedupeColumn.value = state.rules.dedupeColumn;
    el.ruleDedupeCI.checked = state.rules.dedupeCaseInsensitive;
    el.findColumn.value = state.rules.findColumn;
    el.findText.value = state.rules.findText;
    el.replaceText.value = state.rules.replaceText;
    el.findRegex.checked = state.rules.findRegex;
    syncColumnControls();
  }

  function loadRawText(text, filename) {
    const parsed = window.CleanSheetCSV.parse(text);
    if (parsed.headers.length === 0) {
      showToast("No readable rows found in that input.");
      return;
    }

    state.filename = filename;
    state.headers = parsed.headers;
    state.rawRows = parsed.rows;
    state.rules = window.CleanSheetCleaner.createDefaultRules();
    state.page = 1;
    state.searchQuery = "";
    el.previewSearch.value = "";

    populateColumnSelectors();
    syncRuleInputs();

    el.dropzone.classList.add("hidden");
    el.pastePanel.classList.add("hidden");
    el.workbench.classList.remove("hidden");

    recompute();
    document.getElementById("workspace").scrollIntoView({ behavior: "smooth", block: "start" });
    showToast(`Loaded ${parsed.rows.length} rows locally`);
  }

  function readFile(file) {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      loadRawText(String(e.target.result || ""), file.name);
    };
    reader.onerror = () => {
      showToast("Could not read that file.");
    };
    reader.readAsText(file);
  }

  function recompute() {
    if (state.headers.length === 0) return;
    state.result = window.CleanSheetCleaner.run(state.headers, state.rawRows, state.rules);
    renderMetrics();
    renderTable();
  }

  function renderMetrics() {
    const s = state.result.stats;
    el.metricFilename.textContent = state.filename;
    el.metricFilename.title = state.filename;
    el.metricRows.textContent = `${s.keptCount.toLocaleString()} / ${s.totalRows.toLocaleString()}`;
    el.metricDupes.textContent = s.dupesRemoved.toLocaleString();
    el.metricEmpty.textContent = s.emptyRemoved.toLocaleString();
    el.metricCells.textContent = s.cellsModified.toLocaleString();
  }

  function getDisplayItems() {
    const q = state.searchQuery.trim().toLowerCase();
    let items;

    if (state.viewMode === "original") {
      items = state.rawRows.map((values, idx) => ({
        num: idx + 1,
        values,
        changedCols: null,
        removed: false
      }));
    } else if (state.viewMode === "diff") {
      const kept = state.result.keptRows.map((entry) => ({
        num: entry.rowIndex + 1,
        values: entry.values,
        origValues: entry.origValues,
        changedCols: entry.changedCols,
        removed: false
      }));
      const removed = state.result.removedRows.map((entry) => ({
        num: entry.rowIndex + 1,
        values: entry.origValues,
        origValues: entry.origValues,
        changedCols: null,
        removed: true,
        reason: entry.reason
      }));
      items = kept.concat(removed).sort((a, b) => a.num - b.num);
    } else {
      items = state.result.keptRows.map((entry, idx) => ({
        num: idx + 1,
        values: entry.values,
        changedCols: null,
        removed: false
      }));
    }

    if (!q) return items;
    return items.filter((item) =>
      item.values.some((cell) => String(cell ?? "").toLowerCase().includes(q))
    );
  }

  function renderTable() {
    const colIndices =
      state.viewMode === "cleaned"
        ? state.result.visibleIndices
        : state.headers.map((_, i) => i);

    // Header
    const headRow = document.createElement("tr");
    const thNum = document.createElement("th");
    thNum.className = "row-num-col";
    thNum.textContent = "#";
    headRow.appendChild(thNum);

    colIndices.forEach((c) => {
      const th = document.createElement("th");
      th.textContent = state.headers[c];
      if (state.viewMode !== "original" && state.rules.hiddenColumns[c]) {
        th.classList.add("col-hidden");
        th.title = "Excluded from export";
      }
      headRow.appendChild(th);
    });
    el.thead.innerHTML = "";
    el.thead.appendChild(headRow);

    // Rows
    const allItems = getDisplayItems();
    const total = allItems.length;
    const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const start = (state.page - 1) * PAGE_SIZE;
    const pageItems = allItems.slice(start, start + PAGE_SIZE);

    el.tbody.innerHTML = "";

    if (pageItems.length === 0) {
      const tr = document.createElement("tr");
      const td = document.createElement("td");
      td.colSpan = colIndices.length + 1;
      td.className = "table-empty-state";
      td.textContent = state.searchQuery
        ? "No rows match your filter."
        : "No rows left after applying the current rules.";
      tr.appendChild(td);
      el.tbody.appendChild(tr);
    } else {
      const frag = document.createDocumentFragment();
      for (const item of pageItems) {
        const tr = document.createElement("tr");
        if (item.removed) {
          tr.classList.add("row-removed");
          tr.title = item.reason === "empty" ? "Empty row removed" : "Duplicate row removed";
        }

        const tdNum = document.createElement("td");
        tdNum.className = "row-num-col";
        tdNum.textContent = String(item.num);
        tr.appendChild(tdNum);

        for (const c of colIndices) {
          const td = document.createElement("td");
          const val = item.values[c] ?? "";
          td.textContent = val;
          if (state.viewMode === "diff" && item.changedCols && item.changedCols[c]) {
            td.classList.add("cell-changed");
            const before = item.origValues ? item.origValues[c] : "";
            td.title = `Before: "${before}" → After: "${val}"`;
          } else if (val.length > 32) {
            td.title = val;
          }
          tr.appendChild(td);
        }
        frag.appendChild(tr);
      }
      el.tbody.appendChild(frag);
    }

    // Pagination UI
    const from = total === 0 ? 0 : start + 1;
    const to = Math.min(start + PAGE_SIZE, total);
    el.paginationInfo.textContent = `Showing ${from.toLocaleString()}–${to.toLocaleString()} of ${total.toLocaleString()} rows`;
    el.pageIndicator.textContent = `Page ${state.page} of ${totalPages}`;
    el.btnPrevPage.disabled = state.page <= 1;
    el.btnNextPage.disabled = state.page >= totalPages;
  }

  function setViewMode(mode) {
    state.viewMode = mode;
    state.page = 1;
    [
      [el.viewCleaned, "cleaned"],
      [el.viewDiff, "diff"],
      [el.viewOriginal, "original"]
    ].forEach(([btn, key]) => {
      const active = key === mode;
      btn.classList.toggle("active", active);
      btn.setAttribute("aria-selected", String(active));
    });
    renderTable();
  }

  function openModal() {
    el.proModal.classList.remove("hidden");
  }

  function closeModal() {
    el.proModal.classList.add("hidden");
  }

  // Event bindings
  el.btnHeroUpload.addEventListener("click", () => el.fileInput.click());
  el.btnDropzoneBrowse.addEventListener("click", (e) => {
    e.stopPropagation();
    el.fileInput.click();
  });
  el.btnNewFile.addEventListener("click", () => el.fileInput.click());

  el.dropzone.addEventListener("click", () => el.fileInput.click());
  el.dropzone.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      el.fileInput.click();
    }
  });

  ["dragenter", "dragover"].forEach((evt) => {
    el.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      el.dropzone.classList.add("drag-over");
    });
  });

  ["dragleave", "drop"].forEach((evt) => {
    el.dropzone.addEventListener(evt, (e) => {
      e.preventDefault();
      el.dropzone.classList.remove("drag-over");
    });
  });

  el.dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) readFile(file);
  });

  el.fileInput.addEventListener("change", () => {
    const file = el.fileInput.files && el.fileInput.files[0];
    if (file) readFile(file);
    el.fileInput.value = "";
  });

  el.btnTogglePaste.addEventListener("click", (e) => {
    e.stopPropagation();
    el.pastePanel.classList.toggle("hidden");
    if (!el.pastePanel.classList.contains("hidden")) {
      el.pasteTextarea.focus();
    }
  });

  el.btnCancelPaste.addEventListener("click", () => {
    el.pastePanel.classList.add("hidden");
  });

  el.btnLoadPasted.addEventListener("click", () => {
    const raw = el.pasteTextarea.value.trim();
    if (!raw) {
      showToast("Paste some CSV or TSV data first.");
      return;
    }
    loadRawText(raw, "pasted_data.csv");
  });

  el.btnLoadCrm.addEventListener("click", () => {
    const s = window.CleanSheetSamples.crm;
    loadRawText(s.content, s.name);
  });

  el.btnLoadTelecom.addEventListener("click", () => {
    const s = window.CleanSheetSamples.telecom;
    loadRawText(s.content, s.name);
  });

  // Cleaning rules listeners
  el.ruleTrim.addEventListener("change", () => {
    state.rules.trim = el.ruleTrim.checked;
    recompute();
  });
  el.ruleEmptyRows.addEventListener("change", () => {
    state.rules.removeEmptyRows = el.ruleEmptyRows.checked;
    recompute();
  });
  el.ruleNormalizeEmails.addEventListener("change", () => {
    state.rules.normalizeEmails = el.ruleNormalizeEmails.checked;
    recompute();
  });
  el.ruleNormalizeDates.addEventListener("change", () => {
    state.rules.normalizeDates = el.ruleNormalizeDates.checked;
    recompute();
  });
  el.ruleDedupe.addEventListener("change", () => {
    state.rules.dedupe = el.ruleDedupe.checked;
    el.dedupeOptions.classList.toggle("hidden", !state.rules.dedupe);
    recompute();
  });
  el.dedupeColumn.addEventListener("change", () => {
    state.rules.dedupeColumn = el.dedupeColumn.value;
    recompute();
  });
  el.ruleDedupeCI.addEventListener("change", () => {
    state.rules.dedupeCaseInsensitive = el.ruleDedupeCI.checked;
    recompute();
  });

  el.formatColumn.addEventListener("change", syncColumnControls);
  el.formatCase.addEventListener("change", () => {
    const idx = parseInt(el.formatColumn.value || "0", 10);
    state.rules.columnCase[idx] = el.formatCase.value;
    recompute();
  });
  el.toggleColumnVisible.addEventListener("change", () => {
    const idx = parseInt(el.formatColumn.value || "0", 10);
    state.rules.hiddenColumns[idx] = !el.toggleColumnVisible.checked;
    recompute();
  });

  el.findColumn.addEventListener("change", () => {
    state.rules.findColumn = el.findColumn.value;
    recompute();
  });
  el.findText.addEventListener("input", () => {
    state.rules.findText = el.findText.value;
    recompute();
  });
  el.replaceText.addEventListener("input", () => {
    state.rules.replaceText = el.replaceText.value;
    recompute();
  });
  el.findRegex.addEventListener("change", () => {
    state.rules.findRegex = el.findRegex.checked;
    recompute();
  });

  el.btnResetRules.addEventListener("click", () => {
    state.rules = window.CleanSheetCleaner.createDefaultRules();
    syncRuleInputs();
    recompute();
    showToast("Rules reset to defaults");
  });

  // Recipes
  el.btnExportRecipe.addEventListener("click", () => {
    const recipe = JSON.stringify(state.rules, null, 2);
    downloadFile(recipe, `${baseFilename()}-cleansheet-recipe.json`, "application/json");
    showToast("Recipe saved");
  });

  el.btnImportRecipe.addEventListener("click", () => el.recipeInput.click());
  el.recipeInput.addEventListener("change", () => {
    const file = el.recipeInput.files && el.recipeInput.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (e) => {
      try {
        const loaded = JSON.parse(String(e.target.result || "{}"));
        state.rules = Object.assign(window.CleanSheetCleaner.createDefaultRules(), loaded);
        syncRuleInputs();
        recompute();
        showToast("Recipe applied");
      } catch (_err) {
        showToast("Invalid recipe JSON file.");
      }
    };
    reader.readAsText(file);
    el.recipeInput.value = "";
  });

  // View mode & search
  el.viewCleaned.addEventListener("click", () => setViewMode("cleaned"));
  el.viewDiff.addEventListener("click", () => setViewMode("diff"));
  el.viewOriginal.addEventListener("click", () => setViewMode("original"));

  el.previewSearch.addEventListener("input", () => {
    state.searchQuery = el.previewSearch.value;
    state.page = 1;
    renderTable();
  });

  // Pagination
  el.btnPrevPage.addEventListener("click", () => {
    if (state.page > 1) {
      state.page--;
      renderTable();
    }
  });
  el.btnNextPage.addEventListener("click", () => {
    state.page++;
    renderTable();
  });

  // Exports
  el.btnDownloadCsv.addEventListener("click", () => {
    if (!state.result) return;
    const csv = window.CleanSheetCSV.serialize(state.result.exportHeaders, state.result.exportRows, ",", false);
    downloadFile(csv, `${baseFilename()}_cleaned.csv`, "text/csv;charset=utf-8");
    showToast("Downloaded cleaned CSV");
  });

  el.btnMoreExports.addEventListener("click", (e) => {
    e.stopPropagation();
    const isHidden = el.exportMenu.classList.toggle("hidden");
    el.btnMoreExports.setAttribute("aria-expanded", String(!isHidden));
  });

  document.addEventListener("click", () => {
    if (!el.exportMenu.classList.contains("hidden")) {
      el.exportMenu.classList.add("hidden");
      el.btnMoreExports.setAttribute("aria-expanded", "false");
    }
  });

  el.btnDownloadCsvBom.addEventListener("click", () => {
    if (!state.result) return;
    const csv = window.CleanSheetCSV.serialize(state.result.exportHeaders, state.result.exportRows, ",", true);
    downloadFile(csv, `${baseFilename()}_excel.csv`, "text/csv;charset=utf-8");
    showToast("Downloaded Excel-ready CSV");
  });

  el.btnDownloadTsv.addEventListener("click", () => {
    if (!state.result) return;
    const tsv = window.CleanSheetCSV.serialize(state.result.exportHeaders, state.result.exportRows, "\t", false);
    downloadFile(tsv, `${baseFilename()}_cleaned.tsv`, "text/tab-separated-values;charset=utf-8");
    showToast("Downloaded TSV");
  });

  el.btnDownloadJson.addEventListener("click", () => {
    if (!state.result) return;
    const json = window.CleanSheetCSV.toJSON(state.result.exportHeaders, state.result.exportRows);
    downloadFile(json, `${baseFilename()}_cleaned.json`, "application/json;charset=utf-8");
    showToast("Downloaded JSON");
  });

  el.btnCopyCsv.addEventListener("click", async () => {
    if (!state.result) return;
    const csv = window.CleanSheetCSV.serialize(state.result.exportHeaders, state.result.exportRows, ",", false);
    try {
      await navigator.clipboard.writeText(csv);
      showToast("Copied cleaned CSV to clipboard");
    } catch (_err) {
      showToast("Clipboard permission unavailable.");
    }
  });

  // Pro roadmap modal
  el.btnProHeader.addEventListener("click", openModal);
  el.btnProFooter.addEventListener("click", openModal);
  el.btnCloseModal.addEventListener("click", closeModal);
  el.btnCancelModal.addEventListener("click", closeModal);
  el.proModal.addEventListener("click", (e) => {
    if (e.target === el.proModal) closeModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !el.proModal.classList.contains("hidden")) {
      closeModal();
    }
  });

  el.proFeedbackForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const checked = Array.from(
      el.proFeedbackForm.querySelectorAll('input[name="feature"]:checked')
    ).map((i) => `- [x] ${i.value}`);
    const note = el.proNote.value.trim();

    const title = "Pro Feature Vote";
    const lines = ["I would be interested in these CleanSheet Pro features:"];
    if (checked.length > 0) {
      lines.push("", ...checked);
    } else {
      lines.push("", "- (No specific checkbox selected)");
    }
    if (note) {
      lines.push("", "Additional request:", note);
    }

    const url =
      `https://github.com/Ashutoshsarangi/cleansheet/issues/new` +
      `?title=${encodeURIComponent(title)}` +
      `&body=${encodeURIComponent(lines.join("\n"))}`;

    window.open(url, "_blank", "noopener,noreferrer");
    closeModal();
    showToast("Opened feature vote draft on GitHub");
  });
})();
