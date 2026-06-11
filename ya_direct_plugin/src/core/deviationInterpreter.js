import { METRIC_DEFINITIONS } from "./metrics.js";

const METRIC_RULES = {
  ctr: {
    lowerMeaning:
      "CTR ниже ожидаемого уровня: показы есть, но пользователи кликают реже нормы.",
    lowerRecommendation:
      "Проверить релевантность площадки и рассмотреть ее исключение из РСЯ.",
    higherMeaning:
      "CTR выше ожидаемого уровня: площадка привлекает клики активнее нормы.",
    higherRecommendation:
      "Не отключать автоматически; дополнительно проверить стоимость и конверсии."
  },
  cost: {
    higherMeaning:
      "Расход выше ожидаемого уровня: площадка забирает заметную долю бюджета.",
    higherRecommendation:
      "Проверить наличие конверсий; при слабом результате снизить ставку или исключить площадку.",
    lowerMeaning:
      "Расход ниже ожидаемого уровня: площадка почти не влияет на бюджет кампании.",
    lowerRecommendation:
      "Оставить под наблюдением, если нет других негативных показателей."
  },
  cpa: {
    higherMeaning:
      "CPA выше ожидаемого уровня: целевое действие обходится дороже нормы.",
    higherRecommendation:
      "Рассмотреть снижение ставки, корректировку условий показа или исключение площадки.",
    lowerMeaning:
      "CPA ниже ожидаемого уровня: площадка получает цели дешевле нормы.",
    lowerRecommendation:
      "Сохранить площадку и проверить возможность масштабирования трафика."
  },
  cpc: {
    higherMeaning:
      "CPC выше ожидаемого уровня: клики с площадки обходятся дороже нормы.",
    higherRecommendation:
      "Проверить эффективность кликов и при отсутствии конверсий снизить ставку.",
    lowerMeaning:
      "CPC ниже ожидаемого уровня: клики дешевле нормы.",
    lowerRecommendation:
      "Оценить качество трафика по глубине и конверсиям перед отключением."
  },
  cpm: {
    higherMeaning:
      "CPM выше ожидаемого уровня: показы на площадке стоят дороже нормы.",
    higherRecommendation:
      "Проверить CTR и конверсии; при низкой вовлеченности рассмотреть исключение.",
    lowerMeaning:
      "CPM ниже ожидаемого уровня: показы дешевле нормы.",
    lowerRecommendation:
      "Оставить площадку под наблюдением и оценивать по кликам и целям."
  },
  clicks: {
    lowerMeaning:
      "Кликов ниже ожидаемого уровня: площадка слабее вовлекает аудиторию.",
    lowerRecommendation:
      "Проверить CTR и релевантность площадки; при большом числе показов рассмотреть исключение.",
    higherMeaning:
      "Кликов выше ожидаемого уровня: площадка активно приводит трафик.",
    higherRecommendation:
      "Проверить, приводит ли этот трафик к конверсиям и приемлемой CPA."
  },
  conversions: {
    lowerMeaning:
      "Конверсий ниже ожидаемого уровня: площадка хуже приводит целевые действия.",
    lowerRecommendation:
      "Если расход или клики заметные, рассмотреть исключение площадки.",
    higherMeaning:
      "Конверсий выше ожидаемого уровня: площадка эффективнее средней нормы.",
    higherRecommendation:
      "Не отключать площадку; использовать как ориентир качественного размещения."
  },
  conversionRate: {
    lowerMeaning:
      "Конверсия ниже ожидаемого уровня: трафик хуже достигает цели.",
    lowerRecommendation:
      "Проверить качество аудитории и посадочную страницу; при устойчивом отклонении исключить площадку.",
    higherMeaning:
      "Конверсия выше ожидаемого уровня: площадка дает более качественный трафик.",
    higherRecommendation:
      "Сохранить площадку и контролировать объем трафика."
  },
  depth: {
    lowerMeaning:
      "Глубина ниже ожидаемого уровня: пользователи меньше взаимодействуют с сайтом.",
    lowerRecommendation:
      "Проверить качество трафика; при сочетании с низкой конверсией рассмотреть исключение.",
    higherMeaning:
      "Глубина выше ожидаемого уровня: пользователи активнее просматривают сайт.",
    higherRecommendation:
      "Оставить площадку под наблюдением и оценить дальнейшие цели."
  }
};

function formatNumber(value, metricKey) {
  if (!Number.isFinite(value)) {
    return "нет данных";
  }

  const formatted = new Intl.NumberFormat("ru-RU", {
    maximumFractionDigits: 2
  })
    .format(value)
    .replace(/\u00a0/g, " ");
  const type = METRIC_DEFINITIONS[metricKey]?.type;

  if (type === "percent") {
    return `${formatted}%`;
  }

  if (type === "currency") {
    return `${formatted} руб.`;
  }

  return formatted;
}

function getSeverity(actual, expected) {
  if (!Number.isFinite(actual) || !Number.isFinite(expected)) {
    return "unknown";
  }

  const difference = Math.abs(actual - expected);
  const base = Math.max(Math.abs(expected), 1);
  const ratio = difference / base;

  if (ratio >= 0.75) {
    return "high";
  }

  if (ratio >= 0.3) {
    return "medium";
  }

  return "low";
}

export function interpretDeviation(row, metricKey) {
  const actual = row.metrics[metricKey];
  const expected = row.analysis?.expectedValues?.[metricKey];
  const residual = row.analysis?.residuals?.[metricKey];
  const residualVariance = row.analysis?.residualVariances?.[metricKey] ?? 0;
  const definition = METRIC_DEFINITIONS[metricKey];
  const metricLabel = definition?.label ?? metricKey;
  const rule = METRIC_RULES[metricKey];
  const direction = residual > 0 ? "higher" : residual < 0 ? "lower" : "normal";
  const directionLabel =
    direction === "higher"
      ? "выше нормы"
      : direction === "lower"
        ? "ниже нормы"
        : "на уровне нормы";

  const meaning =
    direction === "normal"
      ? `${metricLabel} находится около ожидаемого значения.`
      : rule?.[`${direction}Meaning`] ??
        `${metricLabel} ${directionLabel}, поэтому площадка требует дополнительной проверки.`;
  const recommendation =
    direction === "normal"
      ? "Критичных действий по этому показателю не требуется."
      : rule?.[`${direction}Recommendation`] ??
        "Сравнить площадку с другими метриками и принять решение вручную.";

  return {
    metricKey,
    metricLabel,
    actual,
    expected,
    residual,
    residualVariance,
    direction,
    directionLabel,
    severity: getSeverity(actual, expected),
    actualLabel: formatNumber(actual, metricKey),
    expectedLabel: formatNumber(expected, metricKey),
    residualLabel: formatNumber(residual, metricKey),
    meaning,
    recommendation
  };
}
