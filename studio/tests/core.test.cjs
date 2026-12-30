const test = require("node:test");
const assert = require("node:assert/strict");
const Papa = require("../../papaparse.js");
const core = require("../web/core.js");
test("quoted delimiters, embedded newlines, BOM and leading zeros round-trip", () => {
  const data = core.parse(
    Papa,
    '\uFEFFMã;Ghi chú\r\n0012;"xin; chào\nViệt Nam"',
    { delimiter: ";" },
  );
  assert.deepEqual(data.fields, ["Mã", "Ghi chú"]);
  assert.deepEqual(data.rows, [["0012", "xin; chào\nViệt Nam"]]);
  const csv = Papa.unparse(
    { fields: data.fields, data: data.rows },
    { delimiter: ";" },
  );
  assert.deepEqual(core.parse(Papa, csv, { delimiter: ";" }).rows, data.rows);
});
test("duplicate and missing headers stay unique without losing ragged cells", () => {
  const data = core.parse(Papa, "A,A,\n1,2,3,4\n5");
  assert.equal(new Set(data.fields).size, 4);
  assert.deepEqual(data.rows, [
    ["1", "2", "3", "4"],
    ["5", "", "", ""],
  ]);
  assert.equal(data.uneven, 1);
  assert.deepEqual(Object.values(core.toObjects(data.fields, data.rows)[0]), [
    "1",
    "2",
    "3",
    "4",
  ]);
});
test("headerless input keeps the first row", () => {
  const data = core.parse(Papa, "001,Huế\n002,Quy Nhơn", { header: false });
  assert.equal(data.rows.length, 2);
  assert.deepEqual(data.fields, ["Cột 1", "Cột 2"]);
  assert.equal(data.rows[0][0], "001");
});
test("accent-insensitive filtering, numeric sorting and blank ordering are deterministic", () => {
  const rows = [
    ["Cà phê", "10"],
    ["Trà", "2"],
    ["CÀ PHÊ", "  "],
    ["Cà phê", "1"],
  ];
  assert.deepEqual(
    core
      .filterSort(rows, { query: "ca phe", sortColumn: 1 })
      .map((row) => row[1]),
    ["1", "10", "  "],
  );
  assert.deepEqual(
    core
      .filterSort(rows, { sortColumn: 1, direction: -1 })
      .map((row) => row[1]),
    ["10", "2", "1", "  "],
  );
});
test("cleaning is reversible by retaining originals and preserves interior whitespace", () => {
  const rows = [
    [" 001 ", "a  b"],
    ["001", "a  b"],
    [" ", ""],
  ];
  const copy = JSON.stringify(rows);
  assert.deepEqual(core.clean(rows), [["001", "a  b"]]);
  assert.equal(JSON.stringify(rows), copy);
});
test("profile treats identifiers as text and computes numeric statistics", () => {
  const rows = [
    ["001", "2"],
    ["002", "4"],
    ["", ""],
  ];
  assert.equal(core.profile(rows, 0).type, "Văn bản");
  const p = core.profile(rows, 1);
  assert.equal(p.type, "Số");
  assert.equal(p.average, 3);
  assert.equal(p.min, 2);
  assert.equal(p.max, 4);
  assert.equal(p.empty, 1);
});
test("JSON fields named __proto__ are ordinary data properties", () => {
  const row = core.toObjects(
    ["__proto__", "constructor"],
    [["hello", "world"]],
  )[0];
  assert.equal(Object.getPrototypeOf(row), Object.prototype);
  assert.equal(Object.hasOwn(row, "__proto__"), true);
  assert.equal(JSON.parse(JSON.stringify(row)).__proto__, "hello");
});
test("malformed quoting, too many rows and excessive columns have actionable errors", () => {
  assert.throws(
    () => core.parse(Papa, 'A,B\n"missing,quote'),
    /CSV không hợp lệ/,
  );
  assert.throws(
    () => core.parse(Papa, "A\n" + "x\n".repeat(25001)),
    /25.000 dòng/,
  );
  assert.throws(
    () =>
      core.parse(
        Papa,
        Array.from({ length: 101 }, (_, i) => "C" + i).join(","),
      ),
    /100 cột/,
  );
});
test("Excel formula protection is optional and ordinary identifiers stay unchanged", () => {
  const csv = Papa.unparse(
    {
      fields: ["Mã", "Ô"],
      data: [
        ["0012", "=1+1"],
        ["0013", "-7"],
      ],
    },
    { escapeFormulae: true },
  );
  const rows = Papa.parse(csv).data;
  assert.equal(rows[1][0], "0012");
  assert.equal(rows[1][1], "'=1+1");
  assert.equal(rows[2][1], "'-7");
});
