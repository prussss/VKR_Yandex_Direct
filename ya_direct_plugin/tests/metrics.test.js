import test from "node:test";
import assert from "node:assert/strict";
import {
  detectMetricByHeader,
  parseMetricValue,
  parseNumberValue
} from "../src/core/metrics.js";

test("parseNumberValue converts Russian numeric formats", () => {
  assert.equal(parseNumberValue("1 234,56 руб."), 1234.56);
  assert.equal(parseNumberValue("12,5%"), 12.5);
  assert.equal(parseNumberValue("7.89"), 7.89);
  assert.equal(parseNumberValue("—"), null);
  assert.equal(parseNumberValue(""), null);
});

test("parseMetricValue keeps text fields and parses numeric metrics", () => {
  assert.equal(parseMetricValue("placement", "example.ru"), "example.ru");
  assert.equal(parseMetricValue("ctr", "3,4%"), 3.4);
  assert.equal(parseMetricValue("cost", "540,10 ₽"), 540.1);
});

test("detectMetricByHeader maps Yandex.Direct headers to internal keys", () => {
  assert.equal(detectMetricByHeader("Расход всего, руб."), "cost");
  assert.equal(detectMetricByHeader("Средняя цена клика"), "cpc");
  assert.equal(detectMetricByHeader("Количество конверсий"), "conversions");
  assert.equal(detectMetricByHeader("Адрес площадки"), "placement");
  assert.equal(detectMetricByHeader("Тип площадки"), null);
});
