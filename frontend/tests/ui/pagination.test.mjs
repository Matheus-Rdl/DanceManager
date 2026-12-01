import { test } from "node:test";
import assert from "node:assert/strict";
import { getPagination, normalizePageSize } from "../../src/utils/pagination.js";

test("defaults to 25 items and displays the first page", () => {
  const info = getPagination(137);
  assert.deepEqual([info.page, info.pageSize, info.totalPages, info.firstItem, info.lastItem], [1, 25, 6, 1, 25]);
  assert.equal(info.hasPrevious, false);
  assert.equal(info.hasNext, true);
});
test("middle page and partial final page", () => {
  assert.deepEqual([getPagination(137, 3, 50).startIndex, getPagination(137, 3, 50).endIndex], [100, 137]);
  assert.deepEqual([getPagination(137, 2).firstItem, getPagination(137, 2).lastItem], [26, 50]);
  assert.equal(getPagination(137, 6).hasNext, false);
});
test("empty data has a safe range and disabled navigation", () => {
  const info = getPagination(0, 9);
  assert.deepEqual([info.page, info.totalPages, info.firstItem, info.lastItem], [1, 1, 0, 0]);
  assert.equal(info.hasPrevious || info.hasNext, false);
});
test("all records ignore the old page and expose every record", () => {
  const info = getPagination(137, 6, "all");
  assert.deepEqual([info.page, info.totalPages, info.startIndex, info.endIndex], [1, 1, 0, 137]);
  assert.equal(info.hasPrevious || info.hasNext, false);
});
test("clamps when records disappear after a filter and handles exact multiples", () => {
  assert.equal(getPagination(27, 6).page, 2);
  assert.equal(getPagination(100, 5).page, 4);
  assert.equal(getPagination(100, -2).page, 1);
  assert.equal(getPagination(137, 1, 100).totalPages, 2);
});
test("normalizes input from a native select and rejects invalid sizes", () => {
  assert.equal(normalizePageSize("50"), 50);
  assert.equal(normalizePageSize("all"), "all");
  for (const value of [0, -5, "wrong", null, Infinity, 2.5]) assert.equal(normalizePageSize(value), 25);
});
