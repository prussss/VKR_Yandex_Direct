import { getNumericMetricKeys } from "./metrics.js";

export function mean(values) {
  const validValues = values.filter((value) => Number.isFinite(value));

  if (validValues.length === 0) {
    return null;
  }

  return validValues.reduce((sum, value) => sum + value, 0) / validValues.length;
}

export function calculateResidualVariance(actualValues, expectedValues) {
  const squaredResiduals = [];

  for (let index = 0; index < actualValues.length; index += 1) {
    const actual = actualValues[index];
    const expected = Array.isArray(expectedValues)
      ? expectedValues[index]
      : expectedValues;

    if (Number.isFinite(actual) && Number.isFinite(expected)) {
      squaredResiduals.push((actual - expected) ** 2);
    }
  }

  if (squaredResiduals.length === 0) {
    return null;
  }

  return (
    squaredResiduals.reduce((sum, residual) => sum + residual, 0) /
    squaredResiduals.length
  );
}

export function buildExpectedValues(rows, metricKey, strategy = "mean") {
  const actualValues = rows.map((row) => row.metrics[metricKey]);

  if (strategy === "zero") {
    return actualValues.map(() => 0);
  }

  const expected = mean(actualValues);
  return actualValues.map(() => expected);
}

export function rankRowsByResidualVariance(rows, options = {}) {
  const metricKeys = options.metricKeys?.length
    ? options.metricKeys
    : getNumericMetricKeys();
  const expectedStrategy = options.expectedStrategy ?? "mean";
  const expectedValuesByMetric = Object.fromEntries(
    metricKeys.map((metricKey) => [
      metricKey,
      buildExpectedValues(rows, metricKey, expectedStrategy)
    ])
  );

  return rows
    .map((row, rowIndex) => {
      const residualVariances = {};
      const expectedValues = {};
      const residuals = {};

      for (const metricKey of metricKeys) {
        const actualValue = row.metrics[metricKey];
        const expectedValue = expectedValuesByMetric[metricKey][rowIndex];
        const residual =
          Number.isFinite(actualValue) && Number.isFinite(expectedValue)
            ? actualValue - expectedValue
            : null;

        expectedValues[metricKey] = expectedValue;
        residuals[metricKey] = residual;
        residualVariances[metricKey] = calculateResidualVariance(
          [actualValue],
          [expectedValue]
        );
      }

      const validResiduals = Object.values(residualVariances).filter((value) =>
        Number.isFinite(value)
      );
      const totalResidualVariance =
        validResiduals.length === 0
          ? 0
          : validResiduals.reduce((sum, value) => sum + value, 0);

      return {
        ...row,
        analysis: {
          ...(row.analysis ?? {}),
          expectedValues,
          residuals,
          residualVariances,
          totalResidualVariance
        }
      };
    })
    .sort(
      (left, right) =>
        right.analysis.totalResidualVariance -
        left.analysis.totalResidualVariance
    );
}
