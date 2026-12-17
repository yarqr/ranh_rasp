const test = require("node:test");
const assert = require("node:assert");
const D = require("../dates.js");

const day = (y, m, d) => new Date(y, m - 1, d, 9, 30); // 09:30 локального времени
const keys = days => days.map(D.dateKey);
const weeks = today => Object.fromEntries(D.visibleWeeks(D.startOfDay(today)).map(([title, days]) => [title, keys(days)]));

test("среда: текущая неделя без прошедших дней, следующая целиком", () => {
  const w = weeks(day(2026, 12, 23));
  assert.deepStrictEqual(w["Текущая неделя"], ["2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
  assert.deepStrictEqual(w["Следующая неделя"], ["2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03"]);
});

test("воскресенье: в текущей неделе остаётся только сегодня, следующая целиком", () => {
  const w = weeks(day(2026, 12, 20));
  assert.deepStrictEqual(w["Текущая неделя"], ["2026-12-20"]);
  assert.deepStrictEqual(w["Следующая неделя"], ["2026-12-21", "2026-12-22", "2026-12-23", "2026-12-24", "2026-12-25", "2026-12-26", "2026-12-27"]);
});

test("понедельник: обе недели целиком", () => {
  const w = weeks(day(2026, 12, 21));
  assert.strictEqual(w["Текущая неделя"].length, 7);
  assert.strictEqual(w["Текущая неделя"][0], "2026-12-21");
  assert.strictEqual(w["Следующая неделя"][0], "2026-12-28");
  assert.strictEqual(w["Следующая неделя"][6], "2027-01-03");
});

test("ни при каком дне недели нет прошедших дней и дыр между днями", () => {
  for (let i = 0; i < 14; i++) {
    const today = D.startOfDay(day(2026, 12, 14 + i));
    const all = D.visibleWeeks(today).flatMap(([, days]) => days);
    assert.ok(all.length >= 8 && all.length <= 14, `число дней ${all.length} при today=${D.dateKey(today)}`);
    assert.strictEqual(D.dateKey(all[0]), D.dateKey(today));
    all.forEach((d, n) => n && assert.strictEqual(D.dateKey(d), D.dateKey(D.addDays(all[n - 1], 1))));
    assert.strictEqual(D.dateKey(all[all.length - 1]), D.dateKey(D.windowEnd(today)));
  }
});

test("окно кончается в воскресенье следующей недели, даже через границу года", () => {
  assert.strictEqual(D.dateKey(D.windowEnd(day(2026, 12, 28))), "2027-01-10");
  assert.strictEqual(D.windowEnd(day(2026, 12, 20)).getDay(), 0);
});

test("переход на летнее и зимнее время не съедает и не дублирует день", () => {
  for (const [y, m, d] of [[2026, 3, 25], [2026, 10, 21]]) {
    let prev = D.startOfDay(day(y, m, d));
    for (let i = 0; i < 14; i++) {
      const next = D.addDays(prev, 1);
      assert.notStrictEqual(D.dateKey(next), D.dateKey(prev));
      assert.strictEqual(D.dateKey(next), D.dateKey(new Date(prev.getFullYear(), prev.getMonth(), prev.getDate() + 1)));
      prev = next;
    }
  }
});

test("«Нет данных» только после последнего запрошенного дня и только без данных", () => {
  const rangeEnd = "2026-12-30";
  assert.strictEqual(D.isNoData(day(2026, 12, 31), undefined, rangeEnd), true);
  assert.strictEqual(D.isNoData(day(2026, 12, 30), undefined, rangeEnd), false); // сам последний день входит в окно
  assert.strictEqual(D.isNoData(day(2026, 12, 29), undefined, rangeEnd), false);
  assert.strictEqual(D.isNoData(day(2026, 12, 31), { lessons: [] }, rangeEnd), false);
  assert.strictEqual(D.isNoData(day(2026, 12, 31), undefined, undefined), false); // старая копия без range_end
});

test("данные устарели через 36 часов, а не раньше", () => {
  const now = Date.parse("2026-12-18T12:00:00Z");
  const ago = h => now - h * 3600e3;
  assert.strictEqual(D.isStale(ago(35.9), now), false);
  assert.strictEqual(D.isStale(ago(36), now), false);
  assert.strictEqual(D.isStale(ago(36.1), now), true);
  assert.strictEqual(D.isStale(NaN, now), true);
});
