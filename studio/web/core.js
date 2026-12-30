/* MIT. CSV Workbench data operations; parsing is provided by PapaParse. */
(() => {
  "use strict";
  const MAX_ROWS = 25000;
  const MAX_COLUMNS = 100;
  const MAX_CELLS = 500000;
  const MAX_BYTES = 10 * 1024 * 1024;
  const collator = new Intl.Collator("vi", {
    numeric: true,
    sensitivity: "base",
  });
  const searchText = (value) =>
    String(value)
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .replace(/đ/g, "d")
      .replace(/Đ/g, "D")
      .toLocaleLowerCase("vi");
  const isNumber = (value) =>
    /^[+-]?(?:0|[1-9]\d*)(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(value.trim()) &&
    Number.isFinite(Number(value));
  function parse(papa, text, { delimiter = "", header = true } = {}) {
    if (new TextEncoder().encode(text).byteLength > MAX_BYTES)
      throw new Error("Dữ liệu vượt quá giới hạn 10 MB.");
    const result = papa.parse(text.replace(/^\uFEFF/, ""), {
      delimiter,
      header: false,
      dynamicTyping: false,
      skipEmptyLines: "greedy",
      preview: MAX_ROWS + 2,
    });
    const bad = result.errors.find((error) => error.type !== "Delimiter");
    if (bad)
      throw new Error(
        "CSV không hợp lệ" +
          (Number.isInteger(bad.row)
            ? " ở dòng dữ liệu " + (bad.row + 1)
            : "") +
          ": " +
          bad.message,
      );
    const data = result.data;
    if (!data.length) throw new Error("Tệp chưa có dữ liệu để đọc.");
    const rowCount = data.length - (header ? 1 : 0);
    if (result.meta.truncated || rowCount > MAX_ROWS)
      throw new Error("Tối đa 25.000 dòng mỗi lần. Hãy chia nhỏ tệp.");
    let width = 0;
    for (const row of data) width = Math.max(width, row.length);
    if (width > MAX_COLUMNS || width * rowCount > MAX_CELLS)
      throw new Error("Tối đa 100 cột và 500.000 ô mỗi lần.");
    const names = header ? data[0] : [];
    const used = new Set();
    let renamed = 0;
    const fields = Array.from({ length: width }, (_, index) => {
      const raw = names[index] == null ? "" : String(names[index]).trim();
      const base = raw || "Cột " + (index + 1);
      let name = base;
      let count = 2;
      while (used.has(name)) name = base + " (" + count++ + ")";
      used.add(name);
      if (header && (!raw || name !== raw)) renamed++;
      return name;
    });
    const records = header ? data.slice(1) : data;
    const uneven = records.filter((row) => row.length !== width).length;
    const rows = records.map((row) =>
      fields.map((_, index) => (row[index] == null ? "" : String(row[index]))),
    );
    return {
      fields,
      rows,
      delimiter: result.meta.delimiter || delimiter || ",",
      renamed,
      uneven,
    };
  }
  function clean(
    rows,
    { trim = true, deduplicate = true, removeEmpty = true } = {},
  ) {
    let next = rows.map((row) =>
      row.map((value) => (trim ? value.trim() : value)),
    );
    if (removeEmpty)
      next = next.filter((row) => row.some((value) => value.trim() !== ""));
    if (deduplicate) {
      const seen = new Set();
      next = next.filter((row) => {
        const key = JSON.stringify(row);
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    }
    return next;
  }
  function filterSort(
    rows,
    { query = "", column = -1, sortColumn = -1, direction = 1 } = {},
  ) {
    const needle = searchText(query.trim());
    let next = rows.filter(
      (row) =>
        !needle ||
        (column < 0
          ? row.some((value) => searchText(value).includes(needle))
          : searchText(row[column] || "").includes(needle)),
    );
    if (sortColumn >= 0) {
      const values = next
        .map((row) => row[sortColumn])
        .filter((value) => value.trim() !== "");
      const numeric = values.length > 0 && values.every(isNumber);
      next = next
        .map((row, index) => ({ row, index }))
        .sort((a, b) => {
          const first = a.row[sortColumn].trim();
          const second = b.row[sortColumn].trim();
          if (first === "" && second !== "") return 1;
          if (second === "" && first !== "") return -1;
          const comparison = numeric
            ? Number(first) - Number(second)
            : collator.compare(first, second);
          return comparison * direction || a.index - b.index;
        })
        .map((item) => item.row);
    }
    return next;
  }
  function summary(rows) {
    let empty = 0;
    for (const row of rows) for (const value of row) if (!value.trim()) empty++;
    return {
      empty,
      duplicates:
        rows.length - new Set(rows.map((row) => JSON.stringify(row))).size,
    };
  }
  function profile(rows, index) {
    const all = rows.map((row) => row[index] || "");
    const filled = all.filter((value) => value.trim() !== "");
    const frequencies = new Map();
    for (const value of filled)
      frequencies.set(value, (frequencies.get(value) || 0) + 1);
    const numeric = filled.length > 0 && filled.every(isNumber);
    const numbers = numeric ? filled.map(Number) : [];
    const total = numbers.reduce((sum, value) => sum + value, 0);
    return {
      type: filled.length ? (numeric ? "Số" : "Văn bản") : "Trống",
      filled: filled.length,
      empty: all.length - filled.length,
      unique: frequencies.size,
      min: numeric ? Math.min(...numbers) : null,
      max: numeric ? Math.max(...numbers) : null,
      sum: numeric ? total : null,
      average: numeric ? total / numbers.length : null,
      frequent: Array.from(frequencies)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 5),
    };
  }
  function toObjects(fields, rows) {
    return rows.map((row) =>
      Object.fromEntries(
        fields.map((field, index) => [field, row[index] || ""]),
      ),
    );
  }
  const api = {
    parse,
    clean,
    filterSort,
    summary,
    profile,
    toObjects,
    searchText,
    MAX_ROWS,
    MAX_COLUMNS,
    MAX_BYTES,
  };
  if (typeof module === "object" && module.exports) module.exports = api;
  else globalThis.CSVCore = api;
})();
