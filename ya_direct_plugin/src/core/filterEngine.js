export const OPERATORS = {
  gt: (actual, expected) => actual > expected,
  gte: (actual, expected) => actual >= expected,
  lt: (actual, expected) => actual < expected,
  lte: (actual, expected) => actual <= expected,
  eq: (actual, expected) => actual === expected,
  contains: (actual, expected) =>
    String(actual ?? "")
      .toLowerCase()
      .includes(String(expected ?? "").toLowerCase())
};

export function evaluateCondition(row, condition) {
  const { metricKey, operator, value } = condition;
  const compare = OPERATORS[operator];

  if (!metricKey || !compare) {
    return true;
  }

  const actualValue =
    metricKey === "totalResidualVariance"
      ? row.analysis?.totalResidualVariance
      : row.metrics[metricKey];

  if (actualValue === null || actualValue === undefined || value === "") {
    return false;
  }

  return compare(actualValue, value);
}

export function filterRows(rows, conditions, mode = "all") {
  const activeConditions = conditions.filter(
    (condition) => condition.metricKey && condition.operator && condition.value !== ""
  );

  if (activeConditions.length === 0) {
    return rows;
  }

  return rows.filter((row) => {
    const checks = activeConditions.map((condition) =>
      evaluateCondition(row, condition)
    );

    return mode === "any" ? checks.some(Boolean) : checks.every(Boolean);
  });
}
