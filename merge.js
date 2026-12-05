/* Three-way merge of UTF-8 comma-separated records. */
"use strict";
const RecordMerge = (() => {
  function parse(text) {
    text = text.replace(/^\uFEFF/, "");
    const rows = [];
    let row = [],
      field = "",
      quoted = false,
      closed = false,
      pending = false;
    function endField() {
      row.push(field);
      field = "";
      closed = false;
    }
    function endRow() {
      endField();
      rows.push(row);
      row = [];
      pending = false;
    }
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      if (quoted) {
        if (ch !== '"') field += ch;
        else if (text[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          quoted = false;
          closed = true;
        }
      } else if (ch === ",") {
        endField();
        pending = true;
      } else if (ch === "\r" || ch === "\n") {
        if (ch === "\r" && text[i + 1] === "\n") i++;
        if (pending || row.length) endRow();
      } else if (ch === '"' && !field && !closed) {
        quoted = true;
        pending = true;
      } else {
        if (closed || ch === '"')
          throw Error(
            "Unexpected quote or trailing text in CSV record " +
              (rows.length + 1),
          );
        field += ch;
        pending = true;
      }
    }
    if (quoted) throw Error("A quoted field is unfinished.");
    if (pending || row.length) endRow();
    if (!rows.length) throw Error("The CSV needs a header row.");
    const header = rows.shift();
    if (header.some((v) => !v.trim()) || new Set(header).size !== header.length)
      throw Error("Column names must be distinct and nonempty.");
    for (const [i, values] of rows.entries()) {
      if (values.length !== header.length)
        throw Error("Wrong number of fields in record " + (i + 2));
    }
    return { header, rows };
  }
  function index(table, header, key) {
    const columns = header.map((name) => table.header.indexOf(name));
    if (table.header.length !== header.length || columns.includes(-1))
      throw Error("The three files need the same column names.");
    const byId = new Map();
    for (const row of table.rows) {
      const values = columns.map((i) => row[i]);
      const id = values[header.indexOf(key)];
      if (!id.trim() || byId.has(id))
        throw Error("Empty or duplicated key: " + JSON.stringify(id));
      byId.set(id, values);
    }
    return byId;
  }
  const same = (a, b) =>
    a === b ||
    (Array.isArray(a) &&
      Array.isArray(b) &&
      a.length === b.length &&
      a.every((v, i) => v === b[i]));
  function reconcile(tables, key) {
    const header = tables[0].header;
    if (!header.includes(key))
      throw Error("Select a key column that is present in the original file.");
    const stores = tables.map((table, i) => {
      try {
        return index(table, header, key);
      } catch (error) {
        throw Error(["Original", "Copy A", "Copy B"][i] + ": " + error.message);
      }
    });
    const records = [],
      conflicts = [];
    function conflict(id, col, values) {
      const n = conflicts.length;
      conflicts.push({ id, column: col === null ? null : header[col], values });
      return n;
    }
    for (const id of new Set(stores.flatMap((store) => [...store.keys()]))) {
      const [base, a, b] = stores.map((store) => store.get(id) ?? null);
      const rec = { id, base, value: null, cells: [], rowChoice: null };
      if (same(a, b)) rec.value = a;
      else if (same(a, base)) rec.value = b;
      else if (same(b, base)) rec.value = a;
      else if (!base || !a || !b)
        rec.rowChoice = conflict(id, null, [base, a, b]);
      else {
        rec.value = base.map((v, i) => {
          if (a[i] === b[i] || b[i] === v) return a[i];
          if (a[i] === v) return b[i];
          rec.cells.push([i, conflict(id, i, [v, a[i], b[i]])]);
          return v;
        });
      }
      records.push(rec);
    }
    return { header, key, records, conflicts };
  }
  function finish(plan, choices) {
    const picks = plan.conflicts.map((c, i) => {
      const choice = choices.get(i);
      if (![0, 1, 2].includes(choice))
        throw Error("Resolve every conflict before export.");
      return c.values[choice];
    });
    const rows = [],
      changes = [];
    for (const record of plan.records) {
      let value =
        record.rowChoice === null ? record.value : picks[record.rowChoice];
      if (value) {
        value = [...value];
        for (const [col, n] of record.cells) value[col] = picks[n];
        rows.push(value);
      }
      if (!same(record.base, value))
        changes.push({ key: record.id, before: record.base, after: value });
    }
    return { header: plan.header, rows, changes };
  }
  function csv({ header, rows }) {
    const quote = (value) =>
      /[",\r\n]/.test(value) || value === ""
        ? '"' + value.replaceAll('"', '""') + '"'
        : value;
    return (
      [header, ...rows].map((row) => row.map(quote).join(",")).join("\r\n") +
      "\r\n"
    );
  }
  return { parse, reconcile, finish, csv };
})();
if (typeof module !== "undefined" && module.exports)
  module.exports = RecordMerge;
