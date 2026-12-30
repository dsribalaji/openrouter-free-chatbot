const test = require("node:test");
const assert = require("node:assert");
const H = require("../helpers.js");

test("parseCSV keeps commas and escaped quotes inside quoted fields", () => {
  const parsed = H.parseCSV('name,age\n"Doe, Jane",30\n"He said ""hi""",41\n');
  assert.deepStrictEqual(parsed.columns, ["name", "age"]);
  assert.deepStrictEqual(parsed.rows, [
    ["Doe, Jane", "30"],
    ['He said "hi"', "41"],
  ]);
  assert.strictEqual(parsed.rowCount, 2);
});

test("parseCSV pads short rows and drops cells past the header", () => {
  const parsed = H.parseCSV("a,b\n1\n2,3,4\n");
  assert.deepStrictEqual(parsed.rows, [
    ["1", ""],
    ["2", "3"],
  ]);
});

test("parseCSV refuses empty input", () => {
  assert.throws(() => H.parseCSV(""), /input is empty/);
});

test("profileDataset reports types, null share and numeric summaries", () => {
  const profile = H.profileDataset({
    columns: ["city", "n"],
    rows: [["a", "1"], ["a", "2"], ["b", "3"]],
    rowCount: 3,
  });
  assert.strictEqual(profile.rowCount, 3);
  assert.deepStrictEqual(
    profile.columns.map((c) => [c.name, c.dtype]),
    [["city", "text"], ["n", "number"]]
  );
  assert.strictEqual(profile.columns[0].unique, 2);
  assert.deepStrictEqual(profile.numericSummaries.n, { min: 1, max: 3, mean: 2 });
});

test("describeStats ignores missing and non-numeric values", () => {
  const stats = H.describeStats([{ a: 1 }, { a: 2 }, { a: 3 }, { a: "x" }, {}], "a");
  assert.deepStrictEqual(stats, { min: 1, max: 3, mean: 2, median: 2 });
});

test("correlation is 1 for a perfect positive and -1 for a perfect negative", () => {
  assert.strictEqual(
    H.correlation([{ a: 1, b: 2 }, { a: 2, b: 4 }, { a: 3, b: 6 }], "a", "b"),
    1
  );
  assert.strictEqual(
    H.correlation([{ a: 1, b: 6 }, { a: 2, b: 4 }, { a: 3, b: 2 }], "a", "b"),
    -1
  );
});

test("correlation returns null when a column never varies", () => {
  assert.strictEqual(H.correlation([{ a: 1, b: 1 }, { a: 1, b: 2 }], "a", "b"), null);
});

test("iqrOutliers returns row indexes and needs at least four values", () => {
  assert.deepStrictEqual(
    H.iqrOutliers([{ v: 100 }, { v: 1 }, { v: 2 }, { v: 3 }, { v: 4 }], "v"),
    [0]
  );
  assert.deepStrictEqual(H.iqrOutliers([{ v: 1 }, { v: 2 }], "v"), []);
});

test("executeOps counts, sums, averages and groups", () => {
  const parsed = {
    columns: ["city", "n"],
    rows: [["a", "1"], ["a", "2"], ["b", "3"]],
    rowCount: 3,
  };
  const md = H.executeOps(parsed, [
    { op: "count" },
    { op: "sum", column: "n" },
    { op: "mean", column: "n" },
    { op: "group_count", groupBy: "city" },
    { op: "group_sum", groupBy: "city", column: "n" },
  ]);
  assert.match(md, /\| Total Row Count \| 3 \|/);
  assert.match(md, /\| n \| 6 \| 3 \|/);
  assert.match(md, /\| n \| 2 \| 3 \|/);
  assert.match(md, /\| a \| 2 \|/);
  assert.match(md, /\| b \| 3 \|/);
});

test("executeOps skips unknown ops, caps at six steps and returns nothing for no ops", () => {
  const parsed = { columns: ["n"], rows: [["1"]], rowCount: 1 };
  assert.strictEqual(H.executeOps(parsed, []), "");
  const capped = H.executeOps(parsed, Array.from({ length: 8 }, () => ({ op: "count" })));
  assert.strictEqual(capped.split("## Step").length - 1, 6);
  const withBogus = H.executeOps(parsed, [{ op: "bogus" }, { op: "count" }]);
  assert.strictEqual(withBogus.split("## Step").length - 1, 1);
});

test("barChartSVG escapes markup in labels", () => {
  const svg = H.barChartSVG({ labels: ["<a&b>"], values: [1] });
  assert.ok(svg.includes("&lt;a&amp;b&gt;"));
  assert.ok(!svg.includes("<a&b>"));
});
