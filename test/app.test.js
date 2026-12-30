const test=require("node:test");
const assert=require("node:assert");
const fs=require("node:fs");
const vm=require("node:vm");
const {dateKey}=require("../dates.js");

const read=f=>fs.readFileSync(`${__dirname}/../${f}`,"utf8");
const tick=()=>new Promise(r=>setImmediate(r));
const schedule={[dateKey(new Date())]:{lessons:[{subject:"<img src=x>",nf:"09:00",kf:"10:30"}]}};
const online=async()=>({ok:true,json:async()=>({status:"ok",schedule,updated_at:new Date().toISOString()})});
const offline=async()=>{throw new TypeError("offline");};

// запускает dates.js и app.js с поддельными document, fetch и localStorage
async function start({fetch,localStorage}){
  const elements={};
  const element=id=>elements[id]??={innerHTML:"",textContent:"",get childElementCount(){return this.innerHTML?1:0;},addEventListener(n,f){this[n]=f;}};
  const window={},events={};
  const context=vm.createContext({
    window,self:window,localStorage,fetch,AbortSignal:{},
    console:{warn(){},error(){}},
    document:{getElementById:element,addEventListener(n,f){events[n]=f;}},
  });
  vm.runInContext(read("dates.js"),context);
  vm.runInContext(read("app.js"),context);
  await tick();
  return {element,events};
}

function storage(){
  const data={};
  return {getItem:k=>data[k]??null,setItem:(k,v)=>{data[k]=v;}};
}

test("HTML in the API answer is shown as text",async()=>{
  const {element}=await start({fetch:online,localStorage:storage()});
  assert.match(element("weeks").innerHTML,/&lt;img src=x&gt;/);
  assert.doesNotMatch(element("weeks").innerHTML,/<img/);
});

test("network error: the saved copy is shown",async()=>{
  const localStorage=storage();
  await start({fetch:online,localStorage});
  const {element}=await start({fetch:offline,localStorage});
  assert.match(element("weeks").innerHTML,/&lt;img/);
  assert.strictEqual(element("status").textContent,"Сохранённая копия");
});

test("network error without a copy: no data",async()=>{
  const {element}=await start({fetch:offline,localStorage:storage()});
  assert.strictEqual(element("status").textContent,"Нет данных");
});

test("failed refresh without storage: the schedule stays, the status says so",async()=>{
  const blocked=()=>{throw new Error("blocked");};
  let fetch=online;
  const {element}=await start({fetch:(...a)=>fetch(...a),localStorage:{getItem:blocked,setItem:blocked}});
  fetch=offline;
  element("refresh").click();
  await tick();
  assert.match(element("weeks").innerHTML,/&lt;img/);
  assert.strictEqual(element("status").textContent,"Не удалось обновить");
});

test("old published data: the status warns about it",async()=>{
  const fetch=async()=>({ok:true,json:async()=>({status:"ok",schedule,updated_at:"2020-01-01T00:00:00Z"})});
  const {element}=await start({fetch,localStorage:storage()});
  assert.strictEqual(element("status").textContent,"Данные устарели");
});

test("after a failed load, returning to the app tries again",async()=>{
  let fetch=offline;
  const {element,events}=await start({fetch:(...a)=>fetch(...a),localStorage:storage()});
  fetch=online;
  events.visibilitychange();
  await tick();
  assert.strictEqual(element("status").textContent,"Загружено");
});

test("days after range_end show no data, also from the saved copy",async()=>{
  const fetch=async()=>({ok:true,json:async()=>({status:"ok",schedule:{},range_end:"2000-01-01",updated_at:new Date().toISOString()})});
  const localStorage=storage();
  for(const f of [fetch,offline]){
    const {element}=await start({fetch:f,localStorage});
    assert.match(element("weeks").innerHTML,/Нет данных/);
    assert.doesNotMatch(element("weeks").innerHTML,/отдохнуть/);
  }
});

test("lessons are shown in order of start time",async()=>{
  const day={lessons:[{subject:"Second",nf:"10:30"},{subject:"First",nf:"9:00"}]};
  const fetch=async()=>({ok:true,json:async()=>({status:"ok",schedule:{[dateKey(new Date())]:day},updated_at:new Date().toISOString()})});
  const {element}=await start({fetch,localStorage:storage()});
  assert.match(element("weeks").innerHTML,/First[\s\S]*Second/);
});
