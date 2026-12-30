(() => {
  const statusEl = document.getElementById("status");
  const statusDot = document.getElementById("status-dot");
  const weeksEl = document.getElementById("weeks");
  const refreshBtn = document.getElementById("refresh");
  const updatedEl = document.getElementById("updated");
  const dateRange = document.getElementById("date-range");
  const CACHE_KEY = "heart-schedule-cache-v1";
  const weekdays = ["Воскресенье","Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"];
  if(!window.ScheduleDates){statusEl.textContent="Приложение обновилось, откройте его ещё раз";return;}
  const {dateKey,startOfDay,visibleWeeks,windowEnd,isNoData,isStale} = window.ScheduleDates;
  const formatDate = d => d.toLocaleDateString("ru-RU",{day:"numeric",month:"long"});
  const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function setStatus(message,type=""){statusEl.textContent=message;statusDot.className=`status-dot ${type}`;}
  function renderLesson(l){
    const time=`${escapeHtml(l.nf||"—")} — ${escapeHtml(l.kf||"—")}`;
    const details=[l.number?`Ауд. ${escapeHtml(l.number)}`:"",l.teacher?escapeHtml(l.teacher):""].filter(Boolean).join(" · ");
    const type=[l.type_block,l.type_block_group].filter(Boolean).map(escapeHtml).join(" · ");
    return `<article class="lesson"><div class="lesson-time">${time}</div><div><div class="lesson-subject">${escapeHtml(l.subject||"Занятие")}</div>${details?`<div class="lesson-meta">${details}</div>`:""}${type?`<div class="lesson-meta lesson-type">${type}</div>`:""}</div></article>`;
  }
  function renderDay(date,data,rangeEnd){
    const lessons=Array.isArray(data?.lessons)?[...data.lessons]:[];
    lessons.sort((a,b)=>String(a.nf||"").localeCompare(String(b.nf||""),undefined,{numeric:true}));
    const isToday=dateKey(date)===dateKey(new Date());
    const noData=isNoData(date,data,rangeEnd);
    const body=lessons.length?`<div class="lesson-list">${lessons.map(renderLesson).join("")}</div>`:noData?`<div class="empty"><span>Нет данных</span></div>`:`<div class="empty"><span class="heart">♥</span><span>Можно будет отдохнуть ♡</span></div>`;
    return `<article class="day-card"><div class="day-head"><div><span class="day-name">${escapeHtml(data?.day_of_week_rus||weekdays[date.getDay()])}</span><span class="day-date">${formatDate(date)}</span></div>${isToday?'<span class="today-tag">СЕГОДНЯ</span>':""}</div>${body}</article>`;
  }
  function renderWeek(title,days,schedule,rangeEnd){
    if(!days.length)return "";
    return `<section class="week"><div class="week-heading"><h2>${title}</h2><span>${formatDate(days[0])} — ${formatDate(days[days.length-1])}</span></div><div class="day-list">${days.map(d=>renderDay(d,schedule[dateKey(d)],rangeEnd)).join("")}</div></section>`;
  }
  function render(schedule,today,rangeEnd){
    weeksEl.innerHTML=visibleWeeks(today).map(([title,days])=>renderWeek(title,days,schedule,rangeEnd)).join("");
  }
  function showCached(today){
    try{
      const cached=JSON.parse(localStorage.getItem(CACHE_KEY)||"null");
      if(cached?.schedule){render(cached.schedule,today,cached.rangeEnd);updatedEl.textContent=cached.savedAt?`Последнее сохранение: ${new Date(cached.savedAt).toLocaleString("ru-RU")}`:"Показано сохранённое расписание";return true;}
    }catch(e){console.warn("Cache read failed",e);}
    return false;
  }
  let loadedDay="",loadedAt=0;
  async function loadSchedule(){
    const today=startOfDay(new Date());
    loadedDay=dateKey(today);loadedAt=Date.now();
    const end=windowEnd(today);
    dateRange.textContent=`${formatDate(today)} — ${formatDate(end)}`;
    refreshBtn.disabled=true;
    setStatus("Загрузка…");
    try{
      // Данные загружает GitHub Actions на серверной стороне; браузеру не нужен прямой доступ к API.
      const response=await fetch("./schedule.json",{cache:"no-store",signal:AbortSignal.timeout?.(8000)});
      if(!response.ok)throw new Error(`Не удалось получить опубликованное расписание (${response.status})`);
      const result=await response.json();
      if(result.status!=="ok"||!result.schedule)throw new Error("В опубликованном файле нет актуального расписания");
      const schedule=result.schedule;
      const updatedAt=Date.parse(result.updated_at||"");
      const stale=isStale(updatedAt,Date.now());
      render(schedule,today,result.range_end);
      try{localStorage.setItem(CACHE_KEY,JSON.stringify({schedule,savedAt:result.updated_at,rangeEnd:result.range_end}));}catch(e){console.warn("Cache write failed",e);}
      if(stale){
        setStatus("Данные устарели","error");
        updatedEl.textContent=Number.isFinite(updatedAt)?`Последнее обновление: ${new Date(updatedAt).toLocaleString("ru-RU")}`:"Не удалось определить время обновления данных";
        return;
      }
      setStatus("Загружено","success");
      updatedEl.textContent=`Данные обновлены: ${new Date(updatedAt).toLocaleString("ru-RU")}`;
    }catch(error){
      console.error("Schedule:",error);
      loadedAt=0; // при следующем возврате в приложение пробуем снова
      const hadCache=showCached(today);
      setStatus(hadCache?"Сохранённая копия":weeksEl.childElementCount?"Не удалось обновить":"Нет данных","error");
    }finally{refreshBtn.disabled=false;}
  }
  refreshBtn.addEventListener("click",loadSchedule);
  // приложение разворачивается из фона, а не перезапускается: обновляем при смене дня или через 10 минут
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!refreshBtn.disabled&&(dateKey(new Date())!==loadedDay||Date.now()-loadedAt>10*60e3))loadSchedule();});
  loadSchedule();
})();