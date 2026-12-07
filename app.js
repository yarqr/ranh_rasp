(() => {
  const config = window.APP_CONFIG || {};
  const statusEl = document.getElementById("status");
  const weeksEl = document.getElementById("weeks");
  const refreshBtn = document.getElementById("refresh");
  const updatedEl = document.getElementById("updated");
  const monthLabel = document.getElementById("month-label");
  const dateRange = document.getElementById("date-range");
  const CACHE_KEY = "heart-schedule-cache-v1";
  const months = ["января","февраля","марта","апреля","мая","июня","июля","августа","сентября","октября","ноября","декабря"];
  const weekdays = ["Воскресенье","Понедельник","Вторник","Среда","Четверг","Пятница","Суббота"];
  const pad = n => String(n).padStart(2,"0");
  const dateKey = d => `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`;
  const startOfDay = d => new Date(d.getFullYear(),d.getMonth(),d.getDate());
  const addDays = (d,n) => { const x = new Date(d); x.setDate(x.getDate()+n); return x; };
  const mondayOf = d => addDays(startOfDay(d),-((d.getDay()+6)%7));
  const formatDate = d => `${d.getDate()} ${months[d.getMonth()]}`;
  const escapeHtml = v => String(v ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  function setStatus(message,type=""){statusEl.className=`status ${type}`;statusEl.textContent=message;}
  function renderLesson(l){
    const time=`${escapeHtml(l.nf||"—")} — ${escapeHtml(l.kf||"—")}`;
    const details=[l.number?`Ауд. ${escapeHtml(l.number)}`:"",l.teacher?escapeHtml(l.teacher):""].filter(Boolean).join(" · ");
    const type=[l.type_block,l.type_block_group].filter(Boolean).map(escapeHtml).join(" · ");
    return `<article class="lesson"><div class="lesson-time">${time}</div><div><div class="lesson-subject">${escapeHtml(l.subject||"Занятие")}</div>${details?`<div class="lesson-meta">${details}</div>`:""}${type?`<div class="lesson-meta lesson-type">${type}</div>`:""}</div></article>`;
  }
  function renderDay(date,data){
    const lessons=Array.isArray(data?.lessons)?[...data.lessons]:[];
    lessons.sort((a,b)=>String(a.nf||"").localeCompare(String(b.nf||"")));
    const isToday=dateKey(date)===dateKey(new Date());
    const body=lessons.length?`<div class="lesson-list">${lessons.map(renderLesson).join("")}</div>`:`<div class="empty"><span class="heart">♥</span><span>Можно будет отдохнуть ♡</span></div>`;
    return `<article class="day-card"><div class="day-head"><div><span class="day-name">${escapeHtml(data?.day_of_week_rus||weekdays[date.getDay()])}</span><span class="day-date">${formatDate(date)}</span></div>${isToday?'<span class="today-tag">СЕГОДНЯ</span>':""}</div>${body}</article>`;
  }
  function renderWeek(title,from,to,schedule,today){
    const first=from<today?today:from,days=[];
    for(let d=new Date(first);d<=to;d=addDays(d,1)) days.push(renderDay(d,schedule[dateKey(d)]));
    if(!days.length)return "";
    return `<section class="week"><div class="week-heading"><h2>${title}</h2><span>${formatDate(first)} — ${formatDate(to)}</span></div><div class="day-list">${days.join("")}</div></section>`;
  }
  function render(schedule,today,end){
    const monday=mondayOf(today),sunday=addDays(monday,6),nextMonday=addDays(monday,7);
    weeksEl.innerHTML=renderWeek("Текущая неделя",monday,sunday,schedule,today)+renderWeek("Следующая неделя",nextMonday,end,schedule,today);
  }
  function showCached(today,end){
    try{
      const cached=JSON.parse(localStorage.getItem(CACHE_KEY)||"null");
      if(cached?.schedule){render(cached.schedule,today,end);updatedEl.textContent=cached.savedAt?`Последнее сохранение: ${new Date(cached.savedAt).toLocaleString("ru-RU")}`:"Показано сохранённое расписание";return true;}
    }catch(e){console.warn("Cache read failed",e);}
    return false;
  }
  async function loadSchedule(){
    const id=String(config.telegramId||"").trim();
    if(!id){setStatus("Не указан Telegram ID.","error");return;}
    const today=startOfDay(new Date());
    const monday=mondayOf(today);
    const end=addDays(monday,13); // воскресенье следующей недели
    monthLabel.textContent=months[today.getMonth()].toUpperCase();
    dateRange.textContent=`${formatDate(today)} — ${formatDate(end)}`;
    const url=new URL(config.apiUrl||"https://jingsaw.ru/schedule_api");
    url.searchParams.set("tg_id",id);
    url.searchParams.set("date_start",dateKey(today));
    url.searchParams.set("date_end",dateKey(end));
    refreshBtn.disabled=true;
    setStatus("Загружаем расписание");
    try{
      const response=await fetch(url.toString(),{cache:"no-store"});
      if(!response.ok)throw new Error(`Сервер ответил кодом ${response.status}`);
      const result=await response.json();
      if(result.status!=="ok")throw new Error("API не подтвердило успешную загрузку");
      const schedule=result.schedule||{};
      render(schedule,today,end);
      try{localStorage.setItem(CACHE_KEY,JSON.stringify({schedule,savedAt:new Date().toISOString()}));}catch(e){console.warn("Cache write failed",e);}
      setStatus("Расписание обновлено","success");
      updatedEl.textContent=`Обновлено в ${new Date().toLocaleTimeString("ru-RU",{hour:"2-digit",minute:"2-digit"})}`;
    }catch(error){
      console.error("Schedule API:",error);
      const hadCache=showCached(today,end);
      setStatus(hadCache?"Нет соединения — показано последнее сохранённое расписание.":"Не удалось загрузить расписание. Возможно, API блокирует запросы с сайта (CORS).","error");
    }finally{refreshBtn.disabled=false;}
  }
  refreshBtn.addEventListener("click",loadSchedule);
  loadSchedule();
})();