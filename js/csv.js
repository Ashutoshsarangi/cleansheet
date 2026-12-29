/**
 * CleanSheet CSV/TSV parser and serializer (zero external dependencies).
 * Handles quoted fields, escaped quotes, CRLF/LF newlines, and auto-detects delimiters.
 */
window.CleanSheetCSV = (function () {
  function detectDelimiter(text) {
    const sample = text.split(/\r?\n/).slice(0, 5).join("\n");
    const candidates = [",", ";", "\t", "|"];
    let best = ",";
    let bestCount = -1;

    for (const delim of candidates) {
      let inQuotes = false;
      let count = 0;
      for (let i = 0; i < sample.length; i++) {
        const ch = sample[i];
        if (ch === '"') {
          if (inQuotes && sample[i + 1] === '"') {
            i++;
          } else {
            inQuotes = !inQuotes;
          }
        } else if (!inQuotes && ch === delim) {
          count++;
        }
      }
      if (count > bestCount) {
        bestCount = count;
        best = delim;
      }
    }
    return bestCount > 0 ? best : ",";
  }

  function parse(rawText) {
    const text = rawText.replace(/^\uFEFF/, "");
    const delimiter = detectDelimiter(text);
    const rows = [];
    let currentRow = [];
    let currentField = "";
    let inQuotes = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      const next = text[i + 1];

      if (inQuotes) {
        if (ch === '"' && next === '"') {
          currentField += '"';
          i++;
        } else if (ch === '"') {
          inQuotes = false;
        } else {
          currentField += ch;
        }
      } else {
        if (ch === '"') {
          inQuotes = true;
        } else if (ch === delimiter) {
          currentRow.push(currentField);
          currentField = "";
        } else if (ch === "\r" && next === "\n") {
          currentRow.push(currentField);
          rows.push(currentRow);
          currentRow = [];
          currentField = "";
          i++;
        } else if (ch === "\n" || ch === "\r") {
          currentRow.push(currentField);
          rows.push(currentRow);
          currentRow = [];
          currentField = "";
        } else {
          currentField += ch;
        }
      }
    }

    if (currentField.length > 0 || currentRow.length > 0) {
      currentRow.push(currentField);
      rows.push(currentRow);
    }

    // Drop trailing completely empty line caused by final newline
    if (rows.length > 1) {
      const last = rows[rows.length - 1];
      if (last.length === 1 && last[0] === "") {
        rows.pop();
      }
    }

    if (rows.length === 0) {
      return { headers: [], rows: [], delimiter };
    }

    const rawHeaders = rows[0].map((h, idx) => {
      const clean = h.trim();
      return clean || `Column ${idx + 1}`;
    });

    const maxCols = rows.reduce((m, r) => Math.max(m, r.length), rawHeaders.length);
    const headers = rawHeaders.slice();
    while (headers.length < maxCols) {
      headers.push(`Column ${headers.length + 1}`);
    }

    const dataRows = rows.slice(1).map((row) => {
      const padded = row.slice();
      while (padded.length < maxCols) padded.push("");
      return padded;
    });

    return { headers, rows: dataRows, delimiter };
  }

  function escapeField(value, delimiter) {
    const str = value == null ? "" : String(value);
    const needsQuotes =
      str.includes(delimiter) || str.includes('"') || str.includes("\n") || str.includes("\r");
    if (!needsQuotes) return str;
    return `"${str.replace(/"/g, '""')}"`;
  }

  function serialize(headers, rows, delimiter = ",", withBom = false) {
    const lines = [headers.map((h) => escapeField(h, delimiter)).join(delimiter)];
    for (const row of rows) {
      lines.push(row.map((cell) => escapeField(cell, delimiter)).join(delimiter));
    }
    return (withBom ? "\uFEFF" : "") + lines.join("\r\n");
  }

  function toJSON(headers, rows) {
    const list = rows.map((row) => {
      const obj = {};
      headers.forEach((h, i) => {
        obj[h] = row[i] ?? "";
      });
      return obj;
    });
    return JSON.stringify(list, null, 2);
  }

  return { parse, serialize, toJSON, detectDelimiter };
})();
