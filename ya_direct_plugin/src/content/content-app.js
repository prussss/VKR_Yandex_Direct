import {
  METRIC_DEFINITIONS,
  parseMetricValue,
  parseNumberValue
} from "../core/metrics.js";
import { parseCurrentStatsTable } from "../core/tableParser.js";
import { filterRows } from "../core/filterEngine.js";
import { interpretDeviation } from "../core/deviationInterpreter.js";
import { rankRowsByResidualVariance } from "../core/residualVariance.js";

const PANEL_ID = "yda-panel";
const STYLE_ID = "yda-styles";
const NORMAL_CLASS = "yda-normal";
const WARNING_CLASS = "yda-warning";
const CRITICAL_CLASS = "yda-critical";
const HIDDEN_UI_METRICS = new Set(["postViews", "cpm"]);
const LEGACY_STORAGE_KEY = "yda-panel-preferences";
const STORAGE_KEYS = {
  varianceMetric: "yda-variance-metric",
  filterMode: "yda-filter-mode"
};

function ensureStyles() {
  if (document.getElementById(STYLE_ID)) {
    return;
  }

  const style = document.createElement("style");
  style.id = STYLE_ID;
  style.textContent = `
    #${PANEL_ID} {
      position: fixed;
      right: 24px;
      top: 12px;
      z-index: 2147483647;
      width: clamp(460px, 25vw, 540px);
      max-height: calc(100vh - 72px);
      overflow: auto;
      box-sizing: border-box;
      padding: 0;
      border: 1px solid #dbe4f2;
      border-radius: 16px;
      background: #f4f7fb;
      color: #1f2937;
      font: 16px/1.45 "YS Text", Arial, sans-serif;
      box-shadow: 0 18px 54px rgba(31, 41, 55, 0.18);
    }

    #${PANEL_ID} * {
      box-sizing: border-box;
    }

    #${PANEL_ID} h2 {
      margin: 0;
      font-size: 24px;
      line-height: 1.25;
    }

    .yda-header {
      padding: 20px 22px;
      border-radius: 16px 16px 0 0;
      background: linear-gradient(135deg, #2457ff, #1f3fd6);
      color: #ffffff;
    }

    .yda-subtitle {
      margin: 6px 0 0;
      color: rgba(255, 255, 255, 0.82);
      font-size: 15px;
    }

    .yda-body {
      padding: 18px 22px 22px;
    }

    #${PANEL_ID} label {
      display: block;
      margin: 10px 0 4px;
      color: #1f2937;
      font-size: 16px;
      font-weight: 600;
    }

    #${PANEL_ID} select,
    #${PANEL_ID} input {
      width: 100%;
      min-height: 42px;
      border: 1px solid #d4ddeb;
      border-radius: 10px;
      padding: 8px 10px;
      font: 16px/1.35 "YS Text", Arial, sans-serif;
      background: #ffffff;
    }

    #${PANEL_ID} button {
      width: 100%;
      min-height: 48px;
      margin-top: 12px;
      border: 0;
      border-radius: 12px;
      background: #ffcc00;
      color: #17212b;
      font: 700 16px Arial, sans-serif;
      cursor: pointer;
    }

    #${PANEL_ID} button.secondary {
      background: #e9eef7;
      font-weight: 600;
    }

    .yda-filter {
      margin-top: 12px;
      border: 0;
      border-radius: 12px;
      background: transparent;
    }

    .yda-filter summary {
      display: flex;
      align-items: center;
      justify-content: space-between;
      min-height: 48px;
      padding: 12px 16px;
      border: 1px solid #cfdaf0;
      border-radius: 12px;
      background: #ffffff;
      color: #1f2937;
      font-size: 16px;
      font-weight: 700;
      cursor: pointer;
      list-style: none;
      box-shadow: 0 2px 0 rgba(36, 87, 255, 0.08);
    }

    .yda-filter summary::after {
      color: #2457ff;
      content: "Развернуть";
      font-size: 13px;
      font-weight: 700;
    }

    .yda-filter[open] summary::after {
      content: "Свернуть";
    }

    .yda-filter summary::-webkit-details-marker {
      display: none;
    }

    .yda-filter-body {
      margin-top: 8px;
      padding: 12px 14px 14px;
      border: 1px solid #dbe4f2;
      border-radius: 12px;
      background: #ffffff;
    }

    .yda-filter-row {
      display: grid;
      grid-template-columns: 1fr 110px;
      gap: 8px;
      margin-top: 8px;
    }

    .yda-filter-row input {
      grid-column: 1 / -1;
    }

    .yda-small {
      margin: 8px 0 0;
      color: #586575;
      font-size: 14px;
    }

    .yda-result-list {
      margin: 12px 0 0;
      padding: 0;
      max-height: 220px;
      overflow: auto;
      list-style: none;
    }

    .yda-result-card {
      margin: 8px 0 0;
      padding: 12px;
      border: 1px solid #f0bdc8;
      border-radius: 12px;
      background: #fff7f9;
    }

    .yda-summary {
      display: grid;
      grid-template-columns: repeat(3, 1fr);
      gap: 8px;
      margin-top: 10px;
    }

    .yda-summary-item {
      padding: 8px;
      border-radius: 12px;
      background: #ffffff;
      border: 1px solid #dbe4f2;
    }

    .yda-summary-value {
      display: block;
      font-weight: 700;
      font-size: 18px;
    }

    .yda-summary-label {
      display: block;
      color: #64748b;
      font-size: 13px;
    }

    .yda-result-title {
      margin: 0 0 6px;
      color: #111827;
      font-size: 17px;
      font-weight: 700;
      overflow-wrap: anywhere;
    }

    .yda-result-meta {
      margin: 0 0 6px;
      color: #4b5563;
      font-size: 14px;
      font-weight: 600;
    }

    .yda-result-text {
      margin: 6px 0 0;
      color: #202735;
      font-size: 14px;
    }

    .yda-legend {
      display: grid;
      grid-template-columns: 1fr 1fr 1fr;
      gap: 6px;
      margin: 12px 0 0;
      color: #4b5563;
      font-size: 13px;
    }

    .yda-legend span {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      white-space: nowrap;
    }

    .yda-legend span::before {
      width: 10px;
      height: 10px;
      border-radius: 999px;
      content: "";
    }

    .yda-legend .normal::before {
      background: #16a34a;
    }

    .yda-legend .warning::before {
      background: #facc15;
    }

    .yda-legend .critical::before {
      background: #e11d48;
    }

    .${NORMAL_CLASS} {
      outline: 1px solid #22c55e !important;
      background: rgba(34, 197, 94, 0.12) !important;
    }

    .${WARNING_CLASS} {
      outline: 2px solid #facc15 !important;
      background: rgba(250, 204, 21, 0.18) !important;
    }

    .${CRITICAL_CLASS} {
      outline: 3px solid #e11d48 !important;
      background: rgba(225, 29, 72, 0.16) !important;
      box-shadow: inset 5px 0 0 #e11d48 !important;
    }

    @media (max-width: 1200px) {
      #${PANEL_ID} {
        right: 16px;
        width: min(460px, calc(100vw - 32px));
      }
    }
  `;
  document.documentElement.append(style);
}

function metricOptions({ includeText = false, includeResidual = false } = {}) {
  return Object.entries(METRIC_DEFINITIONS)
    .filter(([metricKey, definition]) => {
      if (metricKey === "date") {
        return false;
      }

      return !HIDDEN_UI_METRICS.has(metricKey) && (includeText || definition.type !== "text");
    })
    .map(
      ([metricKey, definition]) =>
        `<option value="${metricKey}">${definition.label}</option>`
    )
    .join("") +
    (includeResidual
      ? '<option value="totalResidualVariance">Остаточная дисперсия</option>'
      : "");
}

function createFilterRow(index) {
  const wrapper = document.createElement("div");
  wrapper.className = "yda-filter-row";
  wrapper.innerHTML = `
    <select data-filter="${index}" data-field="metricKey">
      <option value="">Условие не задано</option>
      ${metricOptions({ includeText: true, includeResidual: true })}
    </select>
    <select data-filter="${index}" data-field="operator">
      <option value="gt">&gt;</option>
      <option value="gte">&gt;=</option>
      <option value="lt">&lt;</option>
      <option value="lte">&lt;=</option>
      <option value="eq">=</option>
      <option value="contains">содержит</option>
    </select>
    <input data-filter="${index}" data-field="value" placeholder="Значение">
  `;
  return wrapper;
}

function getStorageArea() {
  return typeof chrome === "undefined" ? null : chrome.storage?.local ?? null;
}

async function loadPreferences(panel) {
  const storage = getStorageArea();

  if (!storage) {
    return;
  }

  const stored = await storage.get([
    STORAGE_KEYS.varianceMetric,
    STORAGE_KEYS.filterMode,
    LEGACY_STORAGE_KEY
  ]);
  const legacyPreferences = stored[LEGACY_STORAGE_KEY] ?? {};
  const preferences = {
    varianceMetric:
      stored[STORAGE_KEYS.varianceMetric] ?? legacyPreferences.varianceMetric,
    filterMode: stored[STORAGE_KEYS.filterMode] ?? legacyPreferences.filterMode
  };
  const metricSelect = panel.querySelector("#yda-variance-metric");
  const filterModeSelect = panel.querySelector("#yda-filter-mode");

  if (
    preferences.varianceMetric &&
    metricSelect.querySelector(`option[value="${preferences.varianceMetric}"]`)
  ) {
    metricSelect.value = preferences.varianceMetric;
  }

  if (
    preferences.filterMode &&
    filterModeSelect.querySelector(`option[value="${preferences.filterMode}"]`)
  ) {
    filterModeSelect.value = preferences.filterMode;
  }
}

async function savePreferencePatch(patch) {
  const storage = getStorageArea();

  if (!storage) {
    return;
  }

  await storage.set(patch);
}

function saveVarianceMetric(panel) {
  return savePreferencePatch({
    [STORAGE_KEYS.varianceMetric]: panel.querySelector("#yda-variance-metric").value
  });
}

function saveFilterMode(panel) {
  return savePreferencePatch({
    [STORAGE_KEYS.filterMode]: panel.querySelector("#yda-filter-mode").value
  });
}

function savePreferences(panel) {
  return savePreferencePatch({
    [STORAGE_KEYS.varianceMetric]: panel.querySelector("#yda-variance-metric").value,
    [STORAGE_KEYS.filterMode]: panel.querySelector("#yda-filter-mode").value
  });
}

function createPanel() {
  const existingPanel = document.getElementById(PANEL_ID);

  if (existingPanel) {
    return existingPanel;
  }

  ensureStyles();

  const panel = document.createElement("aside");
  panel.id = PANEL_ID;
  panel.innerHTML = `
    <div class="yda-header">
      <h2>Фильтр для ДиректПро</h2>
      <p class="yda-subtitle">Анализ площадок РСЯ</p>
    </div>
    <div class="yda-body">
      <label for="yda-variance-metric">Показатель анализа</label>
      <select id="yda-variance-metric">
        ${metricOptions()}
      </select>
      <div class="yda-legend">
        <span class="normal">норма</span>
        <span class="warning">умеренно</span>
        <span class="critical">сильно</span>
      </div>
      <div class="yda-summary" id="yda-summary" hidden></div>

      <details class="yda-filter">
        <summary>Фильтр по условиям пользователя</summary>
        <div class="yda-filter-body">
          <label for="yda-filter-mode">Логика условий</label>
          <select id="yda-filter-mode">
            <option value="all">Все условия одновременно</option>
            <option value="any">Любое из условий</option>
          </select>
          <div id="yda-filter-conditions"></div>
        </div>
      </details>

      <button id="yda-run">Анализировать таблицу</button>
      <button id="yda-reset" class="secondary">Сбросить анализ</button>
      <p class="yda-small" id="yda-status">Ожидание запуска анализа.</p>
      <ol class="yda-result-list" id="yda-results"></ol>
    </div>
  `;

  document.body.append(panel);
  const filterConditions = panel.querySelector("#yda-filter-conditions");
  for (let index = 0; index < 3; index += 1) {
    filterConditions.append(createFilterRow(index));
  }

  panel.querySelector("#yda-run").addEventListener("click", scheduleAnalysis);
  panel.querySelector("#yda-reset").addEventListener("click", resetAnalysis);
  panel
    .querySelector("#yda-variance-metric")
    .addEventListener("change", () => saveVarianceMetric(panel));
  panel
    .querySelector("#yda-filter-mode")
    .addEventListener("change", () => saveFilterMode(panel));
  loadPreferences(panel);

  return panel;
}

function openPanel() {
  const panel = createPanel();
  panel.hidden = false;
  panel.querySelector("#yda-status").textContent =
    "Панель открыта. Выберите показатель и запустите анализ таблицы.";
  return panel;
}

function closePanel() {
  const panel = document.getElementById(PANEL_ID);

  if (panel) {
    panel.remove();
  }
}

function togglePanel() {
  const panel = document.getElementById(PANEL_ID);

  if (panel) {
    closePanel();
    return { opened: false };
  }

  openPanel();
  return { opened: true };
}

function readFilterConditions(panel) {
  const conditions = [];

  for (let index = 0; index < 3; index += 1) {
    const metricKey = panel.querySelector(
      `[data-filter="${index}"][data-field="metricKey"]`
    ).value;
    const operator = panel.querySelector(
      `[data-filter="${index}"][data-field="operator"]`
    ).value;
    const rawValue = panel.querySelector(
      `[data-filter="${index}"][data-field="value"]`
    ).value;
    const value =
      operator === "contains"
        ? rawValue
        : metricKey === "totalResidualVariance"
          ? parseNumberValue(rawValue)
          : parseMetricValue(metricKey, rawValue);

    conditions.push({ metricKey, operator, value });
  }

  return conditions.filter(
    (condition) =>
      condition.metricKey &&
      condition.operator &&
      condition.value !== "" &&
      condition.value !== null &&
      condition.value !== undefined
  );
}

function clearHighlights() {
  document
    .querySelectorAll(
      `.${NORMAL_CLASS}, .${WARNING_CLASS}, .${CRITICAL_CLASS}`
    )
    .forEach((element) => {
      element.classList.remove(
        NORMAL_CLASS,
        WARNING_CLASS,
        CRITICAL_CLASS
      );
    });
}

function resetAnalysis() {
  const panel = createPanel();

  clearHighlights();
  panel.querySelector("#yda-results").innerHTML = "";
  panel.querySelector("#yda-summary").hidden = true;
  panel.querySelector("#yda-status").textContent =
    "Анализ сброшен. Можно выбрать показатель и запустить проверку заново.";
}

function calculateDeviationThresholds(rows, metricKey) {
  const absoluteResiduals = rows
    .map((row) => Math.abs(row.analysis?.residuals?.[metricKey]))
    .filter((value) => Number.isFinite(value));

  if (absoluteResiduals.length === 0) {
    return {
      warning: Number.POSITIVE_INFINITY,
      critical: Number.POSITIVE_INFINITY
    };
  }

  const mean =
    absoluteResiduals.reduce((sum, value) => sum + value, 0) /
    absoluteResiduals.length;
  const variance =
    absoluteResiduals.reduce((sum, value) => sum + (value - mean) ** 2, 0) /
    absoluteResiduals.length;
  const standardDeviation = Math.sqrt(variance);

  return {
    warning: mean,
    critical: mean + standardDeviation
  };
}

function classifyDeviation(row, metricKey, thresholds) {
  const absoluteResidual = Math.abs(row.analysis?.residuals?.[metricKey]);

  if (!Number.isFinite(absoluteResidual)) {
    return "normal";
  }

  if (absoluteResidual >= thresholds.critical) {
    return "critical";
  }

  if (absoluteResidual >= thresholds.warning) {
    return "warning";
  }

  return "normal";
}

function applyDeviationColors(rows, metricKey, thresholds) {
  const counters = {
    normal: 0,
    warning: 0,
    critical: 0
  };

  rows.forEach((row) => {
    const level = classifyDeviation(row, metricKey, thresholds);
    counters[level] += 1;

    if (level === "critical") {
      row.element.classList.add(CRITICAL_CLASS);
    } else if (level === "warning") {
      row.element.classList.add(WARNING_CLASS);
    } else {
      row.element.classList.add(NORMAL_CLASS);
    }
  });

  return counters;
}

function renderResults(
  panel,
  analyzedRows,
  varianceRows,
  metricKey
) {
  const results = panel.querySelector("#yda-results");
  results.innerHTML = "";

  varianceRows.forEach((row) => {
    const item = document.createElement("li");
    item.className = "yda-result-card";
    const placement = row.metrics.placement || row.id;
    const interpretation = interpretDeviation(row, metricKey);

    const title = document.createElement("p");
    title.className = "yda-result-title";
    title.textContent = placement;

    const meta = document.createElement("p");
    meta.className = "yda-result-meta";
    meta.textContent = `${interpretation.metricLabel}: ${interpretation.directionLabel}`;

    const meaning = document.createElement("p");
    meaning.className = "yda-result-text";
    meaning.textContent = `Что значит: ${interpretation.meaning}`;

    const recommendation = document.createElement("p");
    recommendation.className = "yda-result-text";
    recommendation.textContent = `Что сделать: ${interpretation.recommendation}`;

    item.append(title, meta, meaning, recommendation);
    results.append(item);
  });

  const status = panel.querySelector("#yda-status");
  status.textContent = `Проанализировано строк: ${analyzedRows.length}. Критических отклонений: ${varianceRows.length}.`;
}

function renderSummary(panel, counters) {
  const summary = panel.querySelector("#yda-summary");
  summary.hidden = false;
  summary.innerHTML = `
    <div class="yda-summary-item">
      <span class="yda-summary-value">${counters.normal}</span>
      <span class="yda-summary-label">норма</span>
    </div>
    <div class="yda-summary-item">
      <span class="yda-summary-value">${counters.warning}</span>
      <span class="yda-summary-label">умеренно</span>
    </div>
    <div class="yda-summary-item">
      <span class="yda-summary-value">${counters.critical}</span>
      <span class="yda-summary-label">сильно</span>
    </div>
  `;
}

function scheduleAnalysis() {
  const panel = createPanel();
  panel.querySelector("#yda-status").textContent = "Анализ запущен...";
  savePreferences(panel);

  window.setTimeout(runAnalysis, 0);
}

function runAnalysis() {
  const panel = createPanel();
  const parsed = parseCurrentStatsTable(document);

  clearHighlights();

  if (!parsed.table || parsed.rows.length === 0) {
    panel.querySelector("#yda-status").textContent =
      parsed.table
        ? "Контейнер статистики найден, но строки данных не распознаны."
        : "Таблица статистики не найдена. Откройте отчет с площадками и повторите анализ.";
    panel.querySelector("#yda-results").innerHTML = "";
    panel.querySelector("#yda-summary").hidden = true;
    return;
  }

  const varianceMetric = panel.querySelector("#yda-variance-metric").value;
  const rankedRows = rankRowsByResidualVariance(parsed.rows, {
    metricKeys: [varianceMetric]
  });
  const filterConditions = readFilterConditions(panel);
  const filterMode = panel.querySelector("#yda-filter-mode").value;
  const analyzedRows =
    filterConditions.length > 0
      ? filterRows(rankedRows, filterConditions, filterMode)
      : rankedRows;
  const thresholds = calculateDeviationThresholds(analyzedRows, varianceMetric);
  const counters = applyDeviationColors(analyzedRows, varianceMetric, thresholds);
  const criticalRows = analyzedRows.filter(
    (row) => classifyDeviation(row, varianceMetric, thresholds) === "critical"
  );

  const firstCriticalRow = criticalRows[0] ?? analyzedRows[0];

  firstCriticalRow?.element.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });
  renderResults(
    panel,
    analyzedRows,
    criticalRows,
    varianceMetric
  );
  renderSummary(panel, counters);
  panel.querySelector("#yda-status").textContent +=
    ` Норма: ${counters.normal}, умеренно: ${counters.warning}, сильно: ${counters.critical}.`;

  if (filterConditions.length > 0) {
    panel.querySelector("#yda-status").textContent +=
      ` Фильтр применен: ${analyzedRows.length} из ${parsed.rows.length}.`;
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "YDA_OPEN_PANEL") {
    openPanel();
    sendResponse({ ok: true, opened: true });
    return false;
  }

  if (message?.type === "YDA_TOGGLE_PANEL") {
    sendResponse({ ok: true, ...togglePanel() });
    return false;
  }

  return false;
});
