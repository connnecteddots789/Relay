'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {createRelay}=require('./server');
const Box=require('./public/box');

test('Internet is opt-in, isolated from LAN and accepts only approved phone traffic',async t=>{
 let clock=10000,receive,closed=0,actions=[];
 const keys=Box.keys(),phone=Box.keys();
 function connect(handler){
   receive=(route,body)=>handler(route,body,keys);
   return {ready:true,url:'https://example.com/remote/#room',close(){closed++}};
 }
 const server=createRelay({async run(item){
   if(item.action!=='status')actions.push(item);
   return {battery:50,volume:20,actionResult:'Opened video'};
 },close(){}},'127.0.0.2',47845,()=>clock,connect);
 t.after(()=>server.close());
 const {laptop,url}=await server.start();
 async function post(host,route,body={}){
   const res=await fetch(host+'/'+route,{method:'POST',headers:{Origin:host,'Content-Type':'application/json'},body:JSON.stringify(body)});
   return {data:await res.json(),status:res.status};
 }
 const enable=()=>post(laptop,'mode',{internet:true});
 assert.equal((await post(laptop,'state')).data.internet,false);
 assert.equal((await post(url,'mode',{internet:true})).status,403);
 assert.equal(receive,undefined);
 assert.equal((await enable()).data.internet,true);
 const join={pub:Box.enc(phone.publicKey)};
 assert.equal((await post(url,'join',join)).status,401);
 assert.equal((await receive('/command',{text:'open chrome'})).status,403);
 const {data}=await receive('/join',join);
 assert.equal(data.pub,Box.enc(keys.publicKey));
 const {id,code}=Box.open(data,keys.publicKey,phone.secretKey);
 const cmd=seq=>({id,...Box.seal({seq,id,op:'command',text:'play NASA on YouTube'},keys.publicKey,phone.secretKey)});
 const ask=async packet=>Box.open((await receive('/phone',packet)).data,keys.publicKey,phone.secretKey);
 assert.equal((await ask(cmd(1))).phase,'waiting');
 assert.equal(actions.length,0);
 assert.equal((await receive('/approve',{id,code})).status,403);
 assert.equal((await post(laptop,'approve',{id,code})).status,200);
 const once=cmd(2);
 assert.equal((await ask(once)).result,'Opened video');
 assert.equal((await receive('/phone',once)).status,403);
 assert.equal(actions.length,1);
 assert.equal(actions[0].query,'NASA');
 const prev=receive;
 await post(laptop,'disconnect');
 assert.equal(closed,1);
 await enable();
 assert.equal((await prev('/join',join)).status,401);
 assert.equal((await receive('/phone',cmd(3))).status,401);
 clock+=600001;
 assert.equal((await post(laptop,'state')).data.internet,false);
 assert.equal(closed,2);
});

test('Loopback dashboard works without a private network interface',async t=>{
 const server=createRelay({async run(){return {}},close(){}},undefined,47846);
 t.after(()=>server.close());
 const {laptop,url}=await server.start();
 assert.equal(url,'');
 assert.equal((await fetch(laptop)).status,200);
});
