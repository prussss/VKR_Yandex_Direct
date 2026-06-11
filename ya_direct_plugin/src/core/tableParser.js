import { detectMetricByHeader, parseMetricValue, normalizeText } from "./metrics.js";

const CELL_SELECTOR = [
  "th",
  "td",
  '[role="columnheader"]',
  '[role="gridcell"]',
  '[role="cell"]',
  '[class*="cell"]',
  '[class*="Cell"]'
].join(",");

const ROW_SELECTOR = [
  "tr",
  '[role="row"]'
].join(",");

const CONTAINER_SELECTOR = [
  "table",
  '[role="grid"]',
  '[role="table"]',
  '[class*="table"]',
  '[class*="Table"]',
  '[class*="grid"]',
  '[class*="Grid"]'
].join(",");

const MAX_CANDIDATES = 25;
const MAX_ROWS = 250;

const YANDEX_DIRECT_TABLE_SELECTOR = "table.b-stat-table";
const YANDEX_DIRECT_ROW_SELECTOR = "tr.b-stat-table__row";
const YANDEX_DIRECT_CELL_SELECTOR = "td.b-stat-table__row-col";

const YANDEX_DIRECT_CLASS_METRICS = [
  {
    pattern: /b-stat-table__row-col_content-type_date/,
    metricKey: "date"
  },
  {
    pattern: /b-stat-table__row-col_content-type_page-group/,
    metricKey: "placement"
  }
];

function getCellText(cell) {
  return normalizeText(cell?.innerText || cell?.textContent || "");
}

function uniqueElements(elements) {
  return Array.from(new Set(elements.filter(Boolean)));
}

function isYandexDirectTable(container) {
  return container?.matches?.(YANDEX_DIRECT_TABLE_SELECTOR);
}

function detectYandexMetricByCellClass(cell) {
  const className = String(cell?.className ?? "");
  const match = YANDEX_DIRECT_CLASS_METRICS.find((item) =>
    item.pattern.test(className)
  );

  return match?.metricKey ?? null;
}

function getYandexDirectRows(table) {
  return Array.from(table.querySelectorAll(YANDEX_DIRECT_ROW_SELECTOR)).slice(
    0,
    MAX_ROWS
  );
}

function getYandexDirectCells(rowElement) {
  return Array.from(rowElement.querySelectorAll(`:scope > ${YANDEX_DIRECT_CELL_SELECTOR}`));
}

function isYandexDataRow(rowElement) {
  const cells = getYandexDirectCells(rowElement);

  if (cells.length < 3) {
    return false;
  }

  const text = getCellText(rowElement);
  const hasDate = /^\d{2}\.\d{2}\.\d{4}/.test(getCellText(cells[0]));
  const hasPlacement = cells.some(
    (cell) =>
      detectYandexMetricByCellClass(cell) === "placement" ||
      cell.querySelector("a[href]")
  );

  return (hasDate || hasPlacement) && /\d/.test(text);
}

function buildYandexColumnMap(table) {
  const headerCells = getHeaderCells(table);
  const headerColumnMap = buildColumnMap(headerCells);
  const firstDataRow = getYandexDirectRows(table).find(isYandexDataRow);
  const firstDataCells = firstDataRow ? getYandexDirectCells(firstDataRow) : [];
  const classColumnMap = {};

  firstDataCells.forEach((cell, columnIndex) => {
    const metricKey = detectYandexMetricByCellClass(cell);

    if (metricKey && classColumnMap[metricKey] === undefined) {
      classColumnMap[metricKey] = columnIndex;
    }
  });

  return {
    ...headerColumnMap,
    ...classColumnMap
  };
}

function parseYandexDirectRow(rowElement, columnMap, rowIndex) {
  const cells = getYandexDirectCells(rowElement);
  const raw = {};
  const metrics = {};

  for (const [metricKey, columnIndex] of Object.entries(columnMap)) {
    const cell = cells[columnIndex];
    const rawValue = getCellText(cell);
    raw[metricKey] = rawValue;
    metrics[metricKey] = parseMetricValue(metricKey, rawValue);
  }

  return {
    id: metrics.placement || `row-${rowIndex + 1}`,
    index: rowIndex,
    element: rowElement,
    raw,
    metrics
  };
}

function parseYandexDirectTable(table) {
  const columnMap = buildYandexColumnMap(table);
  const rows = getYandexDirectRows(table)
    .filter(isYandexDataRow)
    .map((row, index) => parseYandexDirectRow(row, columnMap, index));

  return {
    table,
    sourceType: "yandex-direct-stat-table",
    columnMap,
    rows
  };
}

function getDirectCells(rowElement) {
  const semanticCells = Array.from(
    rowElement.querySelectorAll(
      ':scope > th, :scope > td, :scope > [role="columnheader"], :scope > [role="gridcell"], :scope > [role="cell"]'
    )
  );

  if (semanticCells.length > 0) {
    return semanticCells;
  }

  const nestedCells = Array.from(rowElement.querySelectorAll(CELL_SELECTOR))
    .slice(0, 40)
    .filter((cell) => !cell.querySelector(CELL_SELECTOR));

  if (nestedCells.length >= 3) {
    return nestedCells;
  }

  const directChildren = Array.from(rowElement.children).filter((child) => {
    const text = getCellText(child);
    return text && !child.querySelector(ROW_SELECTOR);
  });

  return directChildren.length > 0 ? directChildren : Array.from(rowElement.children);
}

function findHeaderRow(container) {
  const rows = uniqueElements(Array.from(container.querySelectorAll(ROW_SELECTOR))).slice(
    0,
    MAX_ROWS
  );

  for (const row of rows) {
    const cells = getDirectCells(row);
    const metricCount = cells.filter((cell) => detectMetricByHeader(getCellText(cell)))
      .length;

    if (metricCount >= 3) {
      return row;
    }
  }

  return null;
}

export function getHeaderCells(container) {
  const tableHeaderCells = Array.from(container.querySelectorAll("thead th"));

  if (tableHeaderCells.length > 0) {
    return tableHeaderCells;
  }

  const roleHeaderCells = Array.from(
    container.querySelectorAll('[role="columnheader"]')
  );

  if (roleHeaderCells.length > 0) {
    return roleHeaderCells;
  }

  const headerRow = findHeaderRow(container);
  if (headerRow) {
    return getDirectCells(headerRow);
  }

  return [];
}

export function buildColumnMap(headerCells) {
  const map = {};

  headerCells.forEach((cell, columnIndex) => {
    const metricKey = detectMetricByHeader(getCellText(cell));

    if (metricKey && map[metricKey] === undefined) {
      map[metricKey] = columnIndex;
    }
  });

  return map;
}

export function parseTableRow(rowElement, columnMap, rowIndex) {
  const cells = getDirectCells(rowElement);
  const raw = {};
  const metrics = {};

  for (const [metricKey, columnIndex] of Object.entries(columnMap)) {
    const rawValue = getCellText(cells[columnIndex]);
    raw[metricKey] = rawValue;
    metrics[metricKey] = parseMetricValue(metricKey, rawValue);
  }

  return {
    id: metrics.placement || `row-${rowIndex + 1}`,
    index: rowIndex,
    element: rowElement,
    raw,
    metrics
  };
}

function isDataRow(row, headerRow, headerCellCount) {
  if (row === headerRow || row.closest("thead")) {
    return false;
  }

  const cells = getDirectCells(row);
  const text = getCellText(row);

  if (cells.length < Math.max(3, Math.floor(headerCellCount / 2))) {
    return false;
  }

  if (!/\d/.test(text)) {
    return false;
  }

  const headerLikeCells = cells.filter((cell) =>
    detectMetricByHeader(getCellText(cell))
  ).length;

  return headerLikeCells < 3;
}

export function parseTable(container) {
  if (isYandexDirectTable(container)) {
    return parseYandexDirectTable(container);
  }

  const headerCells = getHeaderCells(container);
  const columnMap = buildColumnMap(headerCells);
  const headerRow = findHeaderRow(container);
  const bodyRows = Array.from(container.querySelectorAll("tbody tr"));
  const roleRows = uniqueElements(Array.from(container.querySelectorAll(ROW_SELECTOR)));
  const siblingRows = headerRow?.parentElement
    ? Array.from(headerRow.parentElement.children)
    : [];
  const rows =
    bodyRows.length > 0
      ? bodyRows
      : roleRows.length > 1
        ? roleRows
        : siblingRows.length > 1
          ? siblingRows
          : Array.from(container.children);
  const limitedRows = rows.slice(0, MAX_ROWS);

  return {
    table: container,
    sourceType: container.tagName?.toLowerCase() === "table" ? "table" : "grid",
    columnMap,
    rows: limitedRows
      .filter((row) => isDataRow(row, headerRow, headerCells.length))
      .map((row, index) => parseTableRow(row, columnMap, index))
  };
}

function scoreContainer(container) {
  if (isYandexDirectTable(container)) {
    const parsed = parseYandexDirectTable(container);
    const metricCount = Object.keys(parsed.columnMap).length;

    return {
      container,
      score: 100 + metricCount * 2 + Math.min(parsed.rows.length, 20) / 2,
      metricCount,
      rowCount: parsed.rows.length,
      columnMap: parsed.columnMap
    };
  }

  const headerCells = getHeaderCells(container);
  const columnMap = buildColumnMap(headerCells);
  const headerRow = findHeaderRow(container);
  const rows = uniqueElements(Array.from(container.querySelectorAll(ROW_SELECTOR))).slice(
    0,
    MAX_ROWS
  );
  const rowCount = rows.filter((row) =>
    isDataRow(row, headerRow, headerCells.length)
  ).length;
  const metricCount = Object.keys(columnMap).length;
  const hasPlacement = columnMap.placement !== undefined ? 4 : 0;
  const hasEfficiencyMetric =
    columnMap.cost !== undefined ||
    columnMap.clicks !== undefined ||
    columnMap.ctr !== undefined
      ? 3
      : 0;

  return {
    container,
    score:
      metricCount * 2 +
      hasPlacement +
      hasEfficiencyMetric +
      Math.min(rowCount, 20) / 2,
    metricCount,
    rowCount,
    columnMap
  };
}

export function findStatsTable(root = document) {
  const yandexTable = Array.from(
    root.querySelectorAll(YANDEX_DIRECT_TABLE_SELECTOR)
  ).find((table) => parseYandexDirectTable(table).rows.length > 0);

  if (yandexTable) {
    return yandexTable;
  }

  const candidates = uniqueElements(
    Array.from(root.querySelectorAll(CONTAINER_SELECTOR))
  ).slice(0, MAX_CANDIDATES);

  if (candidates.length === 0) {
    return null;
  }

  const scoredContainers = candidates
    .map(scoreContainer)
    .filter((candidate) => candidate.metricCount >= 3 && candidate.rowCount > 0)
    .sort((left, right) => right.score - left.score);

  return scoredContainers[0]?.container ?? null;
}

export function collectTableDiagnostics(root = document) {
  const candidates = uniqueElements(
    Array.from(root.querySelectorAll(CONTAINER_SELECTOR))
  ).slice(0, MAX_CANDIDATES);

  return candidates
    .map(scoreContainer)
    .sort((left, right) => right.score - left.score)
    .slice(0, 5)
    .map((candidate) => ({
      tag: candidate.container.tagName?.toLowerCase() ?? "unknown",
      role: candidate.container.getAttribute?.("role") ?? "",
      className: String(candidate.container.className ?? "").slice(0, 120),
      score: Number(candidate.score.toFixed(1)),
      metrics: Object.keys(candidate.columnMap),
      rows: candidate.rowCount
    }));
}

export function parseCurrentStatsTable(root = document) {
  const table = findStatsTable(root);

  if (!table) {
    return {
      table: null,
      sourceType: "none",
      columnMap: {},
      rows: []
    };
  }

  return parseTable(table);
}
