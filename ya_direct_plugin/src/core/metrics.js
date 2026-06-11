export const METRIC_DEFINITIONS = {
  date: {
    label: "Дата",
    type: "text",
    aliases: ["дата", "day"]
  },
  impressions: {
    label: "Показы",
    type: "number",
    aliases: ["показы", "impressions"]
  },
  postViews: {
    label: "Просмотры постов",
    type: "number",
    aliases: ["просмотры постов", "просмотры", "post views"]
  },
  clicks: {
    label: "Клики",
    type: "number",
    aliases: ["клики", "clicks"]
  },
  ctr: {
    label: "CTR",
    type: "percent",
    aliases: ["ctr", "цтр"]
  },
  cost: {
    label: "Расход всего, руб.",
    type: "currency",
    aliases: ["расход всего", "расход", "стоимость", "затраты", "cost"]
  },
  cpc: {
    label: "CPC",
    type: "currency",
    aliases: ["средняя цена клика", "ср. цена клика", "цена клика", "cpc"]
  },
  cpm: {
    label: "CPM",
    type: "currency",
    aliases: ["средняя цена тысячи показов", "цена тысячи показов", "cpm"]
  },
  depth: {
    label: "Глубина",
    type: "number",
    aliases: ["глубина", "depth"]
  },
  conversionRate: {
    label: "Конверсия",
    type: "percent",
    aliases: ["коэффициент конверсии", "конверсия", "conversion rate"]
  },
  cpa: {
    label: "CPA",
    type: "currency",
    aliases: ["цена цели", "цена конверсии", "cpa"]
  },
  conversions: {
    label: "Количество конверсий",
    type: "number",
    aliases: ["количество конверсий", "конверсии", "цели", "conversions"]
  },
  placement: {
    label: "Площадка",
    type: "text",
    aliases: ["площадка", "адрес площадки", "название площадки", "место показа", "сайт", "placement"]
  }
};

const EMPTY_MARKERS = new Set(["", "-", "—", "нет", "n/a", "nan"]);
const IGNORED_HEADERS = new Set(["тип площадки"]);

export function normalizeText(value) {
  return String(value ?? "")
    .replace(/\u00a0/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function normalizeHeader(value) {
  return normalizeText(value)
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[().,:%№]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

export function parseNumberValue(value) {
  const text = normalizeText(value).toLowerCase();

  if (EMPTY_MARKERS.has(text)) {
    return null;
  }

  let compact = text
    .replace(/\s/g, "")
    .replace(/[₽ррубa-zа-я%]/gi, "")
    .replace(/[^\d,.-]/g, "");

  if (!compact || compact === "-" || compact === "—") {
    return null;
  }

  if (compact.includes(",") && /\.$/.test(compact)) {
    compact = compact.replace(/\.+$/, "");
  }

  const lastComma = compact.lastIndexOf(",");
  const lastDot = compact.lastIndexOf(".");

  if (lastComma !== -1 && lastDot !== -1) {
    compact =
      lastComma > lastDot
        ? compact.replace(/\./g, "").replace(",", ".")
        : compact.replace(/,/g, "");
  } else if (lastComma !== -1) {
    compact = compact.replace(",", ".");
  }

  const number = Number.parseFloat(compact);
  return Number.isFinite(number) ? number : null;
}

export function parseMetricValue(metricKey, value) {
  const definition = METRIC_DEFINITIONS[metricKey];

  if (!definition || definition.type === "text") {
    return normalizeText(value);
  }

  return parseNumberValue(value);
}

export function detectMetricByHeader(headerValue) {
  const normalizedHeader = normalizeHeader(headerValue);

  if (!normalizedHeader) {
    return null;
  }

  if (IGNORED_HEADERS.has(normalizedHeader)) {
    return null;
  }

  let bestMatch = null;
  let bestScore = 0;

  for (const [metricKey, definition] of Object.entries(METRIC_DEFINITIONS)) {
    for (const alias of definition.aliases) {
      const normalizedAlias = normalizeHeader(alias);
      const exactScore = normalizedHeader === normalizedAlias ? 100 : 0;
      const includeScore = normalizedHeader.includes(normalizedAlias)
        ? normalizedAlias.length
        : 0;
      const score = exactScore || includeScore;

      if (score > bestScore) {
        bestMatch = metricKey;
        bestScore = score;
      }
    }
  }

  return bestMatch;
}

export function getNumericMetricKeys() {
  return Object.entries(METRIC_DEFINITIONS)
    .filter(([, definition]) => definition.type !== "text")
    .map(([metricKey]) => metricKey);
}
