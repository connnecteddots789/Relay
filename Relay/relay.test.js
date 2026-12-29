'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse,apps}=require('./commands');
const {createRelay}=require('./server');
const Box=require('./public/box');
test('English, Hinglish and dictation',()=>{
 for(const text of ['Open Chrome and set volume to ten.','Chrome kholo aur volume 10 karo','Open Chrome, then set the volume to 10%','क्रोम खोलो और वॉल्यूम १० करो']){
   assert.deepEqual(parse(text).map(x=>x.action),['chrome','volume']);
   assert.equal(parse(text)[1].value,10);
 }
 assert.equal(parse('volume twenty-five percent')[0].value,25);
 assert.equal(parse('volume 0')[0].value,0);
 for(const k of Object.keys(apps))assert.equal(parse('open '+k)[0].action,k);
 for(const t of ['volume 101','volume -1','exit','open this.exe','cmd /c calc','open chrome & run powershell','open https://example.com','__proto__','a'.repeat(300),'pause and '.repeat(6)+'stop'])assert.throws(()=>parse(t));
});
test('Phone pairing, command handling and revocation',async t=>{
 const calls=[];let time=5000000;
 const app=createRelay({run:async a=>{if(a.action!=='status')calls.push(a.action);return {volume:10,muted:false,battery:92}},close(){}},'127.0.0.2',47828,()=>time);
 t.after(()=>app.close());
 const {url,laptop}=await app.start();
 async function post(host,route,body={},origin=host){
   const res=await fetch(host+'/'+route,{method:'POST',body:JSON.stringify(body),headers:{Origin:origin,'Content-Type':'application/json'}});
   return {status:res.status,data:await res.json()};
 }
 assert.equal((await post(url,'command',{text:'open chrome'})).status,403);
 assert.equal((await post(laptop,'command',{text:'open chrome'},url)).status,403);
 assert.equal((await post(url,'state')).status,403);
 assert.equal((await fetch(url+'/qr.svg')).status,404);
 assert.match(await (await fetch(laptop+'/qr.svg')).text(),/<svg/);
 assert.equal((await fetch(url+'/Windows.cs')).status,404);
 async function join(){
   const key=Box.keys(),res=(await post(url,'join',{pub:Box.enc(key.publicKey)})).data;
   const pub=Box.dec(res.pub),{id,code}=Box.open(res,pub,key.secretKey);
   let seq=0;
   return {id,code,make:(op,text)=>({id,...Box.seal({id,seq:++seq,op,text},pub,key.secretKey)}),
      open:data=>Box.open(data,pub,key.secretKey)};
 }
 let phone=await join();
 assert.equal((await post(url,'join')).status,409);
 assert.equal((await post(url,'approve',{id:phone.id,code:phone.code})).status,403);
 assert.equal((await post(laptop,'approve',{id:phone.id,code:'wrong'})).status,400);
 assert.equal(phone.open((await post(url,'phone',phone.make('command','open chrome'))).data).phase,'waiting');
 assert.equal(calls.length,0);
 assert.equal((await post(laptop,'approve',{id:phone.id,code:phone.code})).status,200);
 const cmd=phone.make('command','open chrome and set volume to 10');
 assert.match(phone.open((await post(url,'phone',cmd)).data).result,/Volume 10%/);
 assert.equal((await post(url,'phone',cmd)).status,403);
 assert.match(phone.open((await post(url,'phone',phone.make('command','volume 70 and run unknown'))).data).error,/Unrecognized/);
 assert.deepEqual(calls,['chrome','volume']);
 await post(laptop,'disconnect');
 assert.equal((await post(url,'phone',phone.make('command','open calculator'))).status,401);
 phone=await join();time+=91000;
 assert.equal((await post(laptop,'state')).data.phase,'idle');
 phone=await join();await post(laptop,'approve',{id:phone.id,code:phone.code});
 time+=1800001;
 assert.equal((await post(url,'phone',phone.make('state'))).status,401);
 assert.equal((await post(laptop,'state')).data.phase,'idle');
});

test('Static files and the Windows status command', {skip:process.platform!=='win32'}, async t=>{
 const app=createRelay(require('./windows')(),'127.0.0.2',47829);
 t.after(()=>app.close());
 const {url,laptop}=await app.start();
 const html=await (await fetch(url+'/')).text();
 const js=await (await fetch(url+'/app.js')).text();
 const ids=Array.from(html.matchAll(/ id="([^"]+)"/g),x=>x[1]);
 assert.equal(ids.length,new Set(ids).size);
 for(const m of js.matchAll(/\$\('([^']+)'\)/g)){
   assert.ok(ids.includes(m[1])||['slider','amount'].includes(m[1]),m[1]);
 }
 for(const m of html.matchAll(/(?:href|src)="(\/[^"]+)"/g)){
   assert.equal((await fetch(url+m[1])).status,200,m[1]);
 }
 const scripts=await Promise.all([...html.matchAll(/<script defer src="([^"]+)"/g)].map(async m=>(await fetch(url+m[1])).text()));
 const vm=require('node:vm');
 new vm.Script(scripts.join('\n;\n'));
 const ctx={window:{}};
 vm.runInNewContext(scripts.slice(-3,-1).join('\n;\n'),ctx);
 assert.equal(ctx.window.relayParse('volume 20')[0].value,20);
 assert.equal(ctx.window.RelayShortcuts.validate('Study mode','Open Notepad').text,'Open Notepad');
 async function post(host,path,body){
   const r=await fetch(host+'/'+path,{method:'POST',headers:{Origin:host,'Content-Type':'application/json'},body:JSON.stringify(body)});
   assert.equal(r.status,200);
   return r.json();
 }
 const key=Box.keys(),res=await post(url,'join',{pub:Box.enc(key.publicKey)});
 const pub=Box.dec(res.pub),{id,code}=Box.open(res,pub,key.secretKey);
 await post(laptop,'approve',{id,code});
 const request={id,...Box.seal({id,seq:1,op:'command',text:'Check battery'},pub,key.secretKey)};
 const result=Box.open(await post(url,'phone',request),pub,key.secretKey);
 assert.equal(result.seq,1);
 assert.match(result.result,/Battery|AC power/);
 assert.equal((await post(laptop,'state',{})).history[0].source,'Phone');
});

test('Named shortcuts expand to validated instructions and persist only when saved',()=>{
 const {create}=require('./public/shortcuts');
 const db=new Map(),storage={getItem:k=>db.get(k),setItem:(k,v)=>db.set(k,v)};
 const s=create(storage);
 const command='Open Notepad and set volume to 10';
 s.save('Study mode',command);
 assert.equal(s.expand('RUN   study mode.'),command);
 assert.equal(s.expand('Run Chrome'),'Run Chrome');
 assert.equal(create(storage).expand('Run study mode'),command);
 assert.equal(create(storage,'other').list().length,0);
 assert.deepEqual(parse(s.expand('run study mode')).map(x=>x.action),['notepad','volume']);
 for(const [name,text] of [['Study Mode','mute'],['Chrome','mute'],['Too much','volume 101'],['Test','open chrome and unknown'],['Test','run study mode'],['Test','mute and mute and mute and mute and mute and mute'],['<x>','mute']]){
   assert.throws(()=>s.save(name,text));
 }
 assert.equal(s.list().length,1);
 s.save('Study time','Open Calculator',0);
 assert.equal(s.expand('run Study mode'),'run Study mode');
 assert.equal(s.expand('run Study time'),'Open Calculator');
 s.remove(0);
 assert.deepEqual(create(storage).list(),[]);
 assert.throws(()=>create().save('Test','mute'),/Storage/);
});
