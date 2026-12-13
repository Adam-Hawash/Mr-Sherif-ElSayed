"use client";
import { FractionText } from "@/components/FractionText";
export function hasWorksheetFields(q) {
  if (!q || typeof q !== "object") return false;
  return !!(q.table || q.figure || q.optionFigures || typeof q.sourcePage === "number" && q.sourcePage > 0 || typeof q.sourcePage === "string" && parseInt(q.sourcePage, 10) > 0 || q.srcName && String(q.srcName).trim());
}
export function isWorksheetQuestionSet(qs) {
  if (!Array.isArray(qs)) return false;
  return qs.some(function(q) {
    return hasWorksheetFields(q);
  });
}
export function worksheetGroupKey(q) {
  if (!q) return "|1";
  var sn = String(q.srcName || "").trim();
  var sp = parseInt(String(q.sourcePage), 10);
  if (!isFinite(sp) || sp <= 0) sp = 1;
  return sn + "|" + sp;
}
export function groupWorksheetPages(qs) {
  var groups = [];
  if (!Array.isArray(qs)) return groups;
  var lastKey = null;
  var current = null;
  qs.forEach(function(q, idx) {
    var k = worksheetGroupKey(q);
    if (k !== lastKey || !current) {
      var sn = String(q && q.srcName || "").trim();
      var sp = parseInt(String(q && q.sourcePage || 1), 10);
      if (!isFinite(sp) || sp <= 0) sp = 1;
      current = { key: k, srcName: sn, page: sp, items: [] };
      groups.push(current);
      lastKey = k;
    }
    current.items.push({ q, idx });
  });
  return groups;
}
export function tableBlankCoords(table) {
  var out = [];
  var rows = table && Array.isArray(table.rows) ? table.rows : [];
  rows.forEach(function(row, r) {
    if (!Array.isArray(row)) return;
    row.forEach(function(cell, c) {
      if (cell && typeof cell === "object" && cell.blank === true) out.push({ r, c });
      else if (typeof cell === "string" && cell.trim() === "") {
      }
    });
  });
  return out;
}
export function emptyTableValues(table) {
  var rows = table && Array.isArray(table.rows) ? table.rows : [];
  return rows.map(function(row) {
    var arr = Array.isArray(row) ? row : [];
    return arr.map(function() {
      return "";
    });
  });
}
export function tableValuesAreEmpty(values) {
  if (!values) return true;
  for (var r = 0; r < values.length; r++) {
    var row = values[r] || [];
    for (var c = 0; c < row.length; c++) {
      if (String(row[c] || "").trim() !== "") return false;
    }
  }
  return true;
}
export function worksheetRowsText(table, values) {
  var rows = table && Array.isArray(table.rows) ? table.rows : [];
  var parts = [];
  rows.forEach(function(row, r) {
    if (!Array.isArray(row)) return;
    var vals = [];
    row.forEach(function(cell, c) {
      var isBlank = cell && typeof cell === "object" && cell.blank === true;
      if (!isBlank) return;
      var v = values && values[r] ? String(values[r][c] || "").trim() : "";
      vals.push(v === "" ? "\u2014" : v);
    });
    if (vals.length > 0) parts.push("\u0635\u0641 " + (r + 1) + ": " + vals.join("\u060C "));
  });
  return parts.join("\u061B ");
}
export function buildAnswerWithTable(text, table, values) {
  var base = String(text || "");
  if (!table || tableValuesAreEmpty(values)) return base;
  var rowsText = worksheetRowsText(table, values);
  if (!rowsText) return base;
  return base + (base.trim() ? "\n" : "") + "\u0627\u0644\u062C\u062F\u0648\u0644: " + rowsText;
}
export function parseTableValuesFromText(answerText, table) {
  var rows = table && Array.isArray(table.rows) ? table.rows : [];
  if (rows.length === 0) return null;
  var values = emptyTableValues(table);
  var txt = String(answerText || "");
  var m = txt.match(/الجدول\s*:\s*([\s\S]*)/);
  if (!m) return null;
  var body = m[1];
  var rowParts = body.split(/؛|\||\n/);
  var coords = tableBlankCoords(table);
  var coordsByRow = {};
  coords.forEach(function(co) {
    if (!coordsByRow[co.r]) coordsByRow[co.r] = [];
    coordsByRow[co.r].push({ c: co.c });
  });
  var used = false;
  rowParts.forEach(function(rp) {
    var mm = rp.match(/صف\s*(\d+)\s*:\s*(.*)/);
    if (!mm) return;
    var r = parseInt(mm[1], 10) - 1;
    if (r < 0 || r >= rows.length || !coordsByRow[r]) return;
    var vals = mm[2].split(/،/);
    coordsByRow[r].forEach(function(co, i) {
      var v = String(vals[i] || "").trim();
      if (v && v !== "\u2014") {
        values[r][co.c] = v;
        used = true;
      }
    });
  });
  return used ? values : null;
}
function cellText(cell) {
  if (cell === null || cell === void 0) return "";
  if (typeof cell === "object") return String(cell.t === void 0 || cell.t === null ? "" : cell.t);
  return String(cell);
}
export function WorksheetQuestionBadge({ n, size }) {
  var cls = size === "sm" ? "h-6 w-6 text-[11px]" : "h-8 w-8 text-sm";
  return <span
    className={"shrink-0 rounded-full bg-slate-900 dark:bg-slate-800 text-white font-bold flex items-center justify-center shadow-sm " + cls}
    aria-label={"\u0633\u0624\u0627\u0644 " + n}
  >
      {n}
    </span>;
}
export function WorksheetPageChip({ srcName, page }) {
  var label = (srcName && srcName.trim() ? srcName.trim() + " \u2014 " : "") + "\u0635\u0641\u062D\u0629 " + page;
  return <div className="flex items-center gap-2">
      <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 dark:bg-amber-900/40 border border-amber-300/60 dark:border-amber-700/60 px-3 py-1 text-[11px] font-bold text-amber-800 dark:text-amber-300">
        📄 {label}
      </span>
      <span className="flex-1 h-px bg-amber-200 dark:bg-amber-900/50" />
    </div>;
}
export function WorksheetFigure({ figure, className }) {
  if (!figure) return null;
  var url = String(figure.url || "");
  var page = parseInt(String(figure.page || 1), 10) || 1;
  var bbox = figure.bbox || {};
  if (url && /^\/api\/files\//.test(url)) {
    return <div className={"mt-2 " + (className || "")}>
        {
      /* eslint-disable-next-line @next/next/no-img-element */
    }
        <img
      src={url}
      alt={"\u0631\u0633\u0645\u0629 \u0627\u0644\u0633\u0624\u0627\u0644 \u2014 \u0635\u0641\u062D\u0629 " + page}
      className="max-w-full max-h-80 rounded-lg border border-slate-300 dark:border-slate-700 bg-white object-contain"
      onError={function(e) {
        var t = e.currentTarget;
        t.style.display = "none";
      }}
    />
      </div>;
  }
  var bw = Math.round((Number(bbox.w) || 0.3) * 100);
  var bh = Math.round((Number(bbox.h) || 0.2) * 100);
  return <div
    className={"mt-2 flex items-center justify-center rounded-lg border-2 border-dashed border-slate-300 dark:border-slate-600 bg-slate-50 dark:bg-slate-900/40 text-slate-500 dark:text-slate-400 " + (className || "")}
    style={{ minHeight: 84 }}
  >
      <p className="text-[11px] font-semibold text-center px-3 py-2">
        📐 رسمة السؤال — صفحة {page} ({bw}%×{bh}% من الصفحة)
      </p>
    </div>;
}
export function WorksheetTableEditable({ table, values, onChange, disabled }) {
  if (!table) return null;
  var headers = Array.isArray(table.headers) ? table.headers : [];
  var rows = Array.isArray(table.rows) ? table.rows : [];
  return <div className="mt-2 overflow-x-auto" dir="ltr">
      <table className="w-full text-sm border-collapse rounded-lg overflow-hidden">
        {headers.length > 0 && <thead>
            <tr>
              {headers.map(function(h, hi) {
    return <th key={hi} className="border border-slate-300 dark:border-slate-600 bg-muted px-2 py-1.5 text-center font-bold text-[13px]">
                    <FractionText text={cellText(h)} />
                  </th>;
  })}
            </tr>
          </thead>}
        <tbody>
          {rows.map(function(row, r) {
    var cells = Array.isArray(row) ? row : [];
    return <tr key={r}>
                {cells.map(function(cell, c) {
      var isBlank = cell && typeof cell === "object" && cell.blank === true;
      if (isBlank) {
        var v = values && values[r] ? String(values[r][c] || "") : "";
        return <td key={c} className="border border-slate-300 dark:border-slate-600 p-0 bg-amber-50/70 dark:bg-amber-900/10" style={{ minWidth: 64 }}>
                        <input
          type="text"
          inputMode="text"
          value={v}
          disabled={disabled}
          onChange={function(e) {
            if (onChange) onChange(r, c, e.target.value);
          }}
          className="min-h-9 w-full bg-transparent px-2 py-1.5 text-center text-sm outline-none focus:bg-amber-100/80 dark:focus:bg-amber-900/30 disabled:opacity-60"
          aria-label={"\u062E\u0627\u0646\u0629 \u0635\u0641 " + (r + 1) + " \u0639\u0645\u0648\u062F " + (c + 1)}
        />
                      </td>;
      }
      return <td key={c} className="border border-slate-300 dark:border-slate-600 px-2 py-1.5 text-center text-[13px]" dir="auto">
                      <FractionText text={cellText(cell)} />
                    </td>;
    })}
              </tr>;
  })}
        </tbody>
      </table>
    </div>;
}
export function WorksheetTableReadonly({ table, values, className }) {
  if (!table) return null;
  var headers = Array.isArray(table.headers) ? table.headers : [];
  var rows = Array.isArray(table.rows) ? table.rows : [];
  return <div className={"mt-2 overflow-x-auto " + (className || "")} dir="ltr">
      <table className="w-full text-sm border-collapse rounded-lg overflow-hidden">
        {headers.length > 0 && <thead>
            <tr>
              {headers.map(function(h, hi) {
    return <th key={hi} className="border border-slate-300 dark:border-slate-600 bg-muted px-2 py-1 text-center font-bold text-[12px]">
                    <FractionText text={cellText(h)} />
                  </th>;
  })}
            </tr>
          </thead>}
        <tbody>
          {rows.map(function(row, r) {
    var cells = Array.isArray(row) ? row : [];
    return <tr key={r}>
                {cells.map(function(cell, c) {
      var isBlank = cell && typeof cell === "object" && cell.blank === true;
      var v = isBlank && values && values[r] ? String(values[r][c] || "").trim() : "";
      if (isBlank) {
        return <td key={c} className={"border border-slate-300 dark:border-slate-600 px-2 py-1 text-center text-[12px] font-semibold " + (v ? "bg-amber-50 dark:bg-amber-900/20 text-foreground" : "bg-muted/30 text-muted-foreground")}>
                        {v || "\u2014"}
                      </td>;
      }
      return <td key={c} className="border border-slate-300 dark:border-slate-600 px-2 py-1 text-center text-[12px]" dir="auto">
                      <FractionText text={cellText(cell)} />
                    </td>;
    })}
              </tr>;
  })}
        </tbody>
      </table>
    </div>;
}
