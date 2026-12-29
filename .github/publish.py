import datetime, json, sys

raw, target, range_end = sys.argv[1:]
with open(raw, encoding="utf-8") as f:
    d = json.load(f)
# пустое расписание при status "ok" означает каникулы
if d.get("status") != "ok" or not isinstance(d.get("schedule"), dict):
    sys.exit("Unexpected API response")
# публикуем только нужные приложению поля, остальное из ответа API не попадает на сайт
out = {
    "status": d["status"],
    "schedule": d["schedule"],
    "updated_at": datetime.datetime.now(datetime.timezone.utc).isoformat(),
    "range_end": range_end,
}
with open(target, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, separators=(",", ":"))
