import test from "node:test";
import assert from "node:assert/strict";
import { interpretDeviation } from "../src/core/deviationInterpreter.js";

test("interpretDeviation explains low CTR", () => {
  const row = {
    metrics: { ctr: 0.2 },
    analysis: {
      expectedValues: { ctr: 1 },
      residuals: { ctr: -0.8 },
      residualVariances: { ctr: 0.64 }
    }
  };

  const result = interpretDeviation(row, "ctr");

  assert.equal(result.direction, "lower");
  assert.equal(result.directionLabel, "ниже нормы");
  assert.match(result.meaning, /CTR ниже ожидаемого уровня/);
  assert.match(result.recommendation, /исключение/);
});

test("interpretDeviation explains high CPA", () => {
  const row = {
    metrics: { cpa: 1200 },
    analysis: {
      expectedValues: { cpa: 500 },
      residuals: { cpa: 700 },
      residualVariances: { cpa: 490000 }
    }
  };

  const result = interpretDeviation(row, "cpa");

  assert.equal(result.direction, "higher");
  assert.equal(result.actualLabel, "1 200 руб.");
  assert.equal(result.expectedLabel, "500 руб.");
  assert.match(result.recommendation, /снижение ставки/);
});
