"use strict";
const test = require("node:test");
const assert = require("node:assert/strict");
const { parse, csv, reconcile, finish } = require("./merge");
const run = (b, a, c) =>
  reconcile(
    [b, a, c].map((s) => parse("id,x,y\n" + s)),
    "id",
  );

test("quoted CSV, escaped quotes, UTF-8 BOM and multiline fields", () => {
  const s = '\ufeffid,x\r\n007,"a, b\r\nc ""word"""\r\n';
  const data = parse(s);
  assert.deepEqual(data.rows, [["007", 'a, b\r\nc "word"']]);
  assert.deepEqual(parse(csv(data)), data);
});
test("requires valid rows and headers", () => {
  for (const s of [
    "",
    "x,x",
    "id,x\n1",
    'id\n"unfinished',
    'id\n"x"y',
    'id\na"b',
  ])
    assert.throws(() => parse(s));
});
test("column reordering and unrelated edits merge without review", () => {
  const p = reconcile(
    ["id,x,y\n01,A,B", "y,id,x\nB,01,C", "x,y,id\nA,D,01"].map(parse),
    "id",
  );
  assert.deepEqual(finish(p, new Map()).rows, [["01", "C", "D"]]);
});
test("independent additions, removals and agreed edits", () => {
  const p = run("1,a,b\n2,c,d", "1,z,b\n3,h,i", "1,z,b\n2,c,d\n4,j,k");
  assert.deepEqual(finish(p, new Map()).rows, [
    ["1", "z", "b"],
    ["3", "h", "i"],
    ["4", "j", "k"],
  ]);
});
test("competing field edits require an explicit decision", () => {
  const p = run("1,a,b", "1,c,b", "1,d,b");
  assert.equal(p.conflicts.length, 1);
  assert.throws(() => finish(p, new Map()));
  assert.deepEqual(finish(p, new Map([[0, 2]])).rows, [["1", "d", "b"]]);
});
test("delete versus edit can be restored, removed or accepted", () => {
  const p = run("1,a,b", "", "1,z,b");
  assert.equal(p.conflicts[0].column, null);
  assert.deepEqual(finish(p, new Map([[0, 1]])).rows, []);
  assert.deepEqual(finish(p, new Map([[0, 0]])).changes, []);
});
test("competing additions have no original record", () => {
  const p = run("", "1,a,b", "1,c,d");
  assert.deepEqual(finish(p, new Map([[0, 0]])).rows, []);
});
test("duplicate and missing keys are rejected with file context", () => {
  assert.throws(() => run("1,a,b", "1,a,b\n1,d,f", "1,a,b"), /Copy A/);
  assert.throws(() => run(",x,y", "", ""), /Original/);
});
test("columns with arbitrary names and rows with special keys are safe", () => {
  const data = parse("__proto__,constructor\n__proto__,xx");
  const p = reconcile([data, data, data], "__proto__");
  assert.deepEqual(finish(p, new Map()).rows, data.rows);
});
test("multiple conflicts on the same row preserve the final decision for each cell", () => {
  const p = run("1,a,b", "1,c,d", "1,e,f");
  assert.equal(p.conflicts.length, 2);
  assert.deepEqual(
    finish(
      p,
      new Map([
        [0, 1],
        [1, 2],
      ]),
    ).rows,
    [["1", "c", "f"]],
  );
});
test("no schema drift or silent column loss", () => {
  assert.throws(() => reconcile(["id,x", "id,z", "id,x"].map(parse), "id"));
});
