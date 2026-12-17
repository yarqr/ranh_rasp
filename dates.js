(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.ScheduleDates = factory();
})(typeof self !== "undefined" ? self : this, function () {
  const STALE_MS = 36 * 3600e3;
  const pad = n => String(n).padStart(2, "0");
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const startOfDay = d => new Date(d.getFullYear(), d.getMonth(), d.getDate());
  const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
  const mondayOf = d => addDays(startOfDay(d), -((d.getDay() + 6) % 7));
  // дни от from до to; прошедшие (раньше today) не показываем
  function weekDays(from, to, today) {
    const days = [];
    for (let d = new Date(from < today ? today : from); d <= to; d = addDays(d, 1)) days.push(d);
    return days;
  }
  // две недели, которые показывает приложение: текущая и следующая
  function visibleWeeks(today) {
    const monday = mondayOf(today);
    return [
      ["Текущая неделя", weekDays(monday, addDays(monday, 6), today)],
      ["Следующая неделя", weekDays(addDays(monday, 7), addDays(monday, 13), today)]
    ];
  }
  const windowEnd = today => addDays(mondayOf(today), 13);
  // дня нет в данных и он позже последнего дня, который запрашивали: данных нет, а не «пар нет»
  const isNoData = (date, data, rangeEnd) => !data && Boolean(rangeEnd) && dateKey(date) > rangeEnd;
  const isStale = (updatedAt, now) => !Number.isFinite(updatedAt) || now - updatedAt > STALE_MS;
  return { dateKey, startOfDay, addDays, mondayOf, weekDays, visibleWeeks, windowEnd, isNoData, isStale };
});
