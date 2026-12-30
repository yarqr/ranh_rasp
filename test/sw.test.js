const test=require("node:test");
const assert=require("node:assert");
const fs=require("node:fs");
const vm=require("node:vm");

const code=fs.readFileSync(`${__dirname}/../sw.js`,"utf8");
const origin="https://example.test";

// запускает sw.js с поддельными fetch и caches
function load({fetch,cached,keys=[],setTimeout=()=>{}}){
  const handlers={},deleted=[];
  vm.runInNewContext(code,{
    URL,Response,fetch,setTimeout,
    self:{registration:{scope:`${origin}/app/`},location:{origin},clients:{claim(){}},addEventListener:(n,f)=>{handlers[n]=f;}},
    caches:{match:async()=>cached,keys:async()=>keys,delete:async k=>{deleted.push(k);}},
  });
  return {handlers,deleted};
}

function request(handlers){
  let response;
  handlers.fetch({request:{method:"GET",url:`${origin}/app/index.html`},respondWith:p=>{response=p;},waitUntil(){}});
  return response;
}

test("server error: cached copy is served",async()=>{
  const cached=new Response("copy");
  const {handlers}=load({fetch:async()=>new Response("",{status:503}),cached});
  assert.strictEqual(await request(handlers),cached);
});

test("server error without a copy: the error is passed through",async()=>{
  const {handlers}=load({fetch:async()=>new Response("",{status:503})});
  assert.strictEqual((await request(handlers)).status,503);
});

test("activate deletes only old caches of this app",async()=>{
  const current=code.match(/CACHE="([^"]+)"/)[1];
  const {handlers,deleted}=load({keys:["heart-schedule-shell-v1",current,"other-app"]});
  let done;
  handlers.activate({waitUntil:p=>{done=p;}});
  await done;
  assert.deepStrictEqual(deleted,["heart-schedule-shell-v1"]);
});

test("no network: cached copy is served",async()=>{
  const cached=new Response("copy");
  const {handlers}=load({fetch:async()=>{throw new TypeError("offline");},cached});
  assert.strictEqual(await request(handlers),cached);
});

test("install takes files from the server, not the browser cache",async()=>{
  const added=[];
  const handlers={};
  vm.runInNewContext(code,{
    URL,
    Request:class{constructor(url,options){this.url=url;this.cache=options?.cache;}},
    self:{registration:{scope:`${origin}/app/`},location:{origin},skipWaiting(){},addEventListener:(n,f)=>{handlers[n]=f;}},
    caches:{open:async()=>({addAll:async r=>{added.push(...r);}})},
  });
  let done;
  handlers.install({waitUntil:p=>{done=p;}});
  await done;
  assert.ok(added.length>0);
  assert.ok(added.every(r=>r.cache==="reload"));
});

test("silent network: cached copy is served after the timeout",async()=>{
  const cached=new Response("copy");
  const {handlers}=load({fetch:()=>new Promise(()=>{}),cached,setTimeout:f=>queueMicrotask(f)});
  assert.strictEqual(await request(handlers),cached);
});

test("schedule.json is not intercepted",()=>{
  const {handlers}=load({fetch:async()=>new Response("")});
  let intercepted=false;
  handlers.fetch({request:{method:"GET",url:`${origin}/app/schedule.json`},respondWith(){intercepted=true;},waitUntil(){}});
  assert.strictEqual(intercepted,false);
});
