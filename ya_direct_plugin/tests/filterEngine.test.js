import test from "node:test";
import assert from "node:assert/strict";
import { filterRows } from "../src/core/filterEngine.js";

const rows = [
  {
    id: "good-site.ru",
    metrics: { placement: "good-site.ru", cost: 120, ctr: 2.7, conversions: 3 },
    analysis: { totalResidualVariance: 16 }
  },
  {
    id: "expensive-site.ru",
    metrics: {
      placement: "expensive-site.ru",
      cost: 1800,
      ctr: 0.4,
      conversions: 0
    },
    analysis: { totalResidualVariance: 2400 }
  }
];

test("filterRows applies all conditions by default", () => {
  const result = filterRows(rows, [
    { metricKey: "cost", operator: "gt", value: 1000 },
    { metricKey: "conversions", operator: "eq", value: 0 }
  ]);

  assert.deepEqual(
    result.map((row) => row.id),
    ["expensive-site.ru"]
  );
});

test("filterRows can use residual variance as a condition", () => {
  const result = filterRows(rows, [
    { metricKey: "totalResidualVariance", operator: "gte", value: 1000 }
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, "expensive-site.ru");
});

test("filterRows supports text search for placement names", () => {
  const result = filterRows(rows, [
    { metricKey: "placement", operator: "contains", value: "good" }
  ]);

  assert.equal(result.length, 1);
  assert.equal(result[0].id, "good-site.ru");
});
