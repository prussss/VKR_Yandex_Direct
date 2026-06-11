import test from "node:test";
import assert from "node:assert/strict";
import {
  buildExpectedValues,
  calculateResidualVariance,
  rankRowsByResidualVariance
} from "../src/core/residualVariance.js";

test("calculateResidualVariance follows S squared formula", () => {
  const actualValues = [10, 14, 18];
  const expectedValues = [14, 14, 14];

  assert.equal(calculateResidualVariance(actualValues, expectedValues), 32 / 3);
});

test("buildExpectedValues can use the sample mean as expected value", () => {
  const rows = [
    { metrics: { cost: 100 } },
    { metrics: { cost: 200 } },
    { metrics: { cost: 300 } }
  ];

  assert.deepEqual(buildExpectedValues(rows, "cost"), [200, 200, 200]);
});

test("rankRowsByResidualVariance sorts rows by deviation from expected values", () => {
  const rows = [
    { id: "low", index: 0, metrics: { cost: 10 } },
    { id: "normal", index: 1, metrics: { cost: 20 } },
    { id: "high", index: 2, metrics: { cost: 40 } }
  ];

  const rankedRows = rankRowsByResidualVariance(rows, { metricKeys: ["cost"] });

  assert.equal(rankedRows[0].id, "high");
  assert.equal(rankedRows[0].analysis.totalResidualVariance > 100, true);
  assert.equal(rankedRows[0].analysis.expectedValues.cost, 70 / 3);
  assert.equal(rankedRows[0].analysis.residuals.cost, 40 - 70 / 3);
});
