/**
 * Pure transformation pipeline for CleanSheet.
 * Produces cleaned rows, removed rows, and exact per-cell diff metadata.
 */
window.CleanSheetCleaner = (function () {
  const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  const MONTHS = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    may: "05",
    jun: "06",
    jul: "07",
    aug: "08",
    sep: "09",
    oct: "10",
    nov: "11",
    dec: "12"
  };

  function toTitleCase(str) {
    return str.replace(/\w\S*/g, (word) => {
      return word.charAt(0).toUpperCase() + word.slice(1).toLowerCase();
    });
  }

  function pad2(n) {
    return String(n).padStart(2, "0");
  }

  function tryNormalizeDate(raw) {
    const val = raw.trim();
    if (!val) return raw;

    // Already ISO YYYY-MM-DD
    if (/^\d{4}-\d{2}-\d{2}$/.test(val)) return val;

    // YYYY/MM/DD or YYYY.MM.DD
    let m = val.match(/^(\d{4})[/.](\d{1,2})[/.](\d{1,2})$/);
    if (m) {
      const [, y, mo, d] = m;
      if (+mo >= 1 && +mo <= 12 && +d >= 1 && +d <= 31) {
        return `${y}-${pad2(mo)}-${pad2(d)}`;
      }
    }

    // DD/MM/YYYY or DD-MM-YYYY or MM/DD/YYYY (defaults to DD/MM when ambiguous, swaps if first > 12 or second > 12)
    m = val.match(/^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/);
    if (m) {
      let a = parseInt(m[1], 10);
      let b = parseInt(m[2], 10);
      const y = m[3];
      let day = a;
      let month = b;
      if (a <= 12 && b > 12) {
        month = a;
        day = b;
      }
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${y}-${pad2(month)}-${pad2(day)}`;
      }
    }

    // "Mar 19 2026" or "Mar 19, 2026"
    m = val.match(/^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/);
    if (m) {
      const mo = MONTHS[m[1].slice(0, 3).toLowerCase()];
      const d = parseInt(m[2], 10);
      if (mo && d >= 1 && d <= 31) {
        return `${m[3]}-${mo}-${pad2(d)}`;
      }
    }

    // "19 Mar 2026"
    m = val.match(/^(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})$/);
    if (m) {
      const mo = MONTHS[m[2].slice(0, 3).toLowerCase()];
      const d = parseInt(m[1], 10);
      if (mo && d >= 1 && d <= 31) {
        return `${m[3]}-${mo}-${pad2(d)}`;
      }
    }

    return raw;
  }

  function applyFindReplace(value, rules) {
    if (!rules.findText) return value;
    try {
      if (rules.findRegex) {
        const re = new RegExp(rules.findText, "g");
        return value.replace(re, rules.replaceText);
      }
      return value.split(rules.findText).join(rules.replaceText);
    } catch (_err) {
      // Invalid regex pattern while user is still typing; safely leave value unchanged
      return value;
    }
  }

  function createDefaultRules() {
    return {
      trim: true,
      removeEmptyRows: true,
      normalizeEmails: true,
      normalizeDates: false,
      dedupe: true,
      dedupeColumn: "__ALL__",
      dedupeCaseInsensitive: true,
      columnCase: {},
      hiddenColumns: {},
      findColumn: "__ALL__",
      findText: "",
      replaceText: "",
      findRegex: false
    };
  }

  function run(headers, rawRows, rules) {
    const keptRows = [];
    const removedRows = [];
    const seenKeys = new Set();

    let emptyRemoved = 0;
    let dupesRemoved = 0;
    let cellsModified = 0;

    const dedupeIdx = rules.dedupeColumn === "__ALL__" ? -1 : parseInt(rules.dedupeColumn, 10);
    const findIdx = rules.findColumn === "__ALL__" ? -1 : parseInt(rules.findColumn, 10);

    for (let r = 0; r < rawRows.length; r++) {
      const origRow = rawRows[r];
      const cleanedRow = new Array(headers.length);
      const changedCols = new Array(headers.length).fill(false);

      for (let c = 0; c < headers.length; c++) {
        const origVal = origRow[c] ?? "";
        let val = origVal;

        if (rules.trim) {
          val = val.trim().replace(/\s{2,}/g, " ");
        }

        if (rules.findText && (findIdx === -1 || findIdx === c)) {
          val = applyFindReplace(val, rules);
        }

        const caseMode = rules.columnCase[c] || "none";
        if (caseMode === "title") {
          val = toTitleCase(val);
        } else if (caseMode === "lower") {
          val = val.toLowerCase();
        } else if (caseMode === "upper") {
          val = val.toUpperCase();
        }

        if (rules.normalizeEmails && EMAIL_RE.test(val.trim())) {
          val = val.trim().toLowerCase();
        }

        if (rules.normalizeDates) {
          val = tryNormalizeDate(val);
        }

        cleanedRow[c] = val;
        if (val !== origVal) {
          changedCols[c] = true;
        }
      }

      // Check empty row
      const isEmpty = cleanedRow.every((v) => v.trim() === "");
      if (rules.removeEmptyRows && isEmpty) {
        emptyRemoved++;
        removedRows.push({
          rowIndex: r,
          reason: "empty",
          values: cleanedRow,
          origValues: origRow
        });
        continue;
      }

      // Check duplicate row
      if (rules.dedupe) {
        let key;
        if (dedupeIdx >= 0 && dedupeIdx < headers.length) {
          key = cleanedRow[dedupeIdx] ?? "";
        } else {
          key = cleanedRow.join("\u001F");
        }
        if (rules.dedupeCaseInsensitive) {
          key = key.toLowerCase();
        }

        if (seenKeys.has(key)) {
          dupesRemoved++;
          removedRows.push({
            rowIndex: r,
            reason: "duplicate",
            values: cleanedRow,
            origValues: origRow
          });
          continue;
        }
        seenKeys.add(key);
      }

      let rowChangedCount = 0;
      for (let c = 0; c < headers.length; c++) {
        if (changedCols[c] && !rules.hiddenColumns[c]) rowChangedCount++;
      }
      cellsModified += rowChangedCount;

      keptRows.push({
        rowIndex: r,
        values: cleanedRow,
        origValues: origRow,
        changedCols
      });
    }

    const visibleIndices = headers
      .map((_, i) => i)
      .filter((i) => !rules.hiddenColumns[i]);

    const exportHeaders = visibleIndices.map((i) => headers[i]);
    const exportRows = keptRows.map((entry) => visibleIndices.map((i) => entry.values[i]));

    return {
      keptRows,
      removedRows,
      visibleIndices,
      exportHeaders,
      exportRows,
      stats: {
        totalRows: rawRows.length,
        keptCount: keptRows.length,
        emptyRemoved,
        dupesRemoved,
        cellsModified
      }
    };
  }

  return { createDefaultRules, run };
})();
