'use strict';
const http=require('node:http'),fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {randomInt,randomBytes}=require('node:crypto');
const {spawn}=require('node:child_process');
const QR=require('./vendor/QRCode'), level=require('./vendor/QRCode/QRErrorCorrectLevel');
const {parse,apps}=require('./commands'), Box=require('./public/box');
const port=47820;
const id=()=>randomBytes(16).toString('hex');
function wifi(){
 const choices=Object.entries(os.networkInterfaces()).flatMap(([name,items])=>items
   .filter(x=>!x.internal&&x.family==='IPv4'&&/^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address))
   .map(x=>({name,ip:x.address}))).filter(x=>!/virtual|vmware|vpn|vethernet|wsl|docker|loopback|bluetooth|tailscale/i.test(x.name));
 const best=choices.find(x=>/wi-?fi|wireless|wlan/i.test(x.name))||choices.find(x=>/ethernet/i.test(x.name))||choices[0];
 return best?.ip;
}
function qrImage(url){
 const qr=new QR(-1,level.M);qr.addData(url);qr.make();
 const size=qr.getModuleCount();
 let d='';
 for(let y=0;y<size;y++)for(let x=0;x<size;x++)if(qr.isDark(y,x))d+='M'+x+' '+y+'h1v1h-1z';
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="-4 -4 '+(size+8)+' '+(size+8)+'" shape-rendering="crispEdges"><rect x="-4" y="-4" width="100%" height="100%" fill="white"/><path fill="#111730" d="'+d+'"/></svg>';
}
function createRelay(worker,ip,listenPort=port,now=Date.now,connect=require('./internet')){
 const url=ip?'http://'+ip+':'+listenPort:'';
 const laptop='http://127.0.0.1:'+listenPort;
 const qr=url?qrImage(url+'/'):'';
 let link=null,internetQR='',idleUntil=0,expiryTimer;
 function endInternet(){
   if(!link)return;
   pair=null;link.close();link=null;internetQR='';clearInterval(expiryTimer);
 }
 function startInternet(){
   if(link)return;
   idleUntil=now()+600000;
   const channel=connect((route,body,keys)=>{
     expire();
     if(!link||link!==channel||closing)return {status:401,data:{error:'Session ended.'}};
     return handlePhone(route,body,'Internet',keys);
   });
   link=channel;internetQR=qrImage(link.url);
   expiryTimer=setInterval(expire,1000);
 }
 let pair=null,queue=Promise.resolve(),pendingOps=0,history=[],lastStatus={},lastRead=-Infinity,closing=false;
 const files={'/':['index.html','text/html'],'/app.js':['app.js','text/javascript'],'/style.css':['style.css','text/css'],
   '/nacl.js':['nacl.js','text/javascript'],'/box.js':['box.js','text/javascript'],'/art.svg':['art.svg','image/svg+xml'],
   '/net.js':['net.js','text/javascript'],'/shortcuts.js':['shortcuts.js','text/javascript'],'/commands.js':['../commands.js','text/javascript']};
 const servers=[];
 function expire(){
   if(pair&&now()>=pair.until){pair=null;endInternet()}
   if(link&&!pair&&now()>=idleUntil)endInternet();
 }
 function run(text,source,session){
   if(pendingOps>=5)throw Error('Busy. Try again in a moment.');
   const actions=text===null?[{action:'status'}]:parse(text);
   pendingOps++;
   const task=queue.then(async()=>{
     if(text===null&&now()-lastRead<3500)return lastStatus;
     const done=[];
     for(const item of actions){
       expire();
       if(closing||(session&&pair!==session))throw Error('Session ended.');
       try{
         const assertSession=()=>{
           expire();
           if(closing||(session&&pair!==session))throw Error('Session ended.');
         };
         const {actionResult,...status}=await worker.run(item,assertSession);
         lastStatus=status;lastRead=now();
         if(text!==null){
           let label=actionResult||item.label;
           if(['up','down','volume'].includes(item.action))label='Volume '+lastStatus.volume+'%';
           if(item.action==='status')label=(lastStatus.battery<0?'On AC power':'Battery '+lastStatus.battery+'%')+' · '+(lastStatus.muted?'Muted':'Volume '+lastStatus.volume+'%');
           done.push(label);
           history.unshift({label,source,time:now()});history=history.slice(0,8);
         }
       }catch(e){throw Error((done.length?'Completed '+done.join(', ')+'. ':'')+e.message)}
     }
     return {...lastStatus,result:done.join(' · ')};
   }).finally(()=>pendingOps--);
   queue=task.catch(()=>{});
   return task;
 }
 async function state(admin){
   const status=await run(null);
   expire();
   const info={status,device:os.hostname(),apps,history};
   if(admin) Object.assign(info,{url:link?link.url:url,internet:!!link,ready:link?link.ready:!!url,phase:pair?(pair.allowed?'paired':'waiting'):'idle',peer:pair?.addr,request:pair?.id});
   return info;
 }
 function close(){
   if(closing)return;
   closing=true;pair=null;endInternet();
   for(const s of servers){s.close();s.closeAllConnections();}
   worker.close();
 }
 async function handlePhone(route,body,addr,pinned){
   const send=(data,status=200)=>({data,status});
   const bad=(error='Access denied.',status=403)=>send({error},status);
   try{
     if(route==='/join'){
       if(pair)return bad(pair.allowed?'Another phone is paired. Disconnect it on the laptop.':'A request is already pending. Cancel it on the laptop.',409);
       const pub=Box.dec(body.pub);
       if(pub.length!==32)return bad();
       const keys=pinned||Box.keys(),code=String(randomInt(1000000)).padStart(6,'0');
       const request=id(),msg=Box.seal({code,id:request},pub,keys.secretKey);
       pair={addr,pub,keys,code,id:request,allowed:false,until:now()+90000,seq:0};
       return send({id:request,pub:Box.enc(keys.publicKey),...msg});
     }
     if(route!=='/phone')return bad();
     if(!pair||addr!==pair.addr||body.id!==pair.id)return bad('Session ended. Pair again.',401);
     const p=pair;
     const m=Box.open(body,p.pub,p.keys.secretKey);
     if(!Number.isSafeInteger(m.seq)||m.seq<=p.seq||m.id!==p.id)return bad();
     p.seq=m.seq;
     const reply=data=>send(Box.seal({...data,seq:m.seq},p.pub,p.keys.secretKey));
     if(m.op==='leave'){pair=null;if(pinned){const old=link;setTimeout(()=>{if(old===link)endInternet()},300)}return reply({ok:true})}
     if(!p.allowed)return reply({phase:'waiting'});
     if(m.op==='state')return reply({phase:'paired',...await state(false)});
     if(m.op==='command'&&typeof m.text==='string'){
       try{
         const result=await run(m.text,'Phone',p);
         p.until=now()+1800000;
         return reply(result);
       }catch(e){return reply({error:e.message})}
     }
     return bad();
   }catch{return bad('Could not process request.',400)}
 }
 function handler(admin){
   const base=admin?laptop:url;
   return async(req,res)=>{
     const send=(obj,code=200,type='application/json')=>{
       res.writeHead(code,{'Content-Type':type+'; charset=utf-8','X-Content-Type-Options':'nosniff','Cache-Control':'no-store',
        'Referrer-Policy':'no-referrer','X-Frame-Options':'DENY','Content-Security-Policy':"default-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'"});
       res.end(type==='application/json'?JSON.stringify(obj):obj);
     };
     const bad=(error='Access denied.',code=403)=>send({error},code);
     try{
       if('http://'+req.headers.host!==base||closing)return bad();
       const route=req.url;
       if(req.method==='GET'){
         if(admin&&route==='/qr.svg')return send(internetQR||qr,200,'image/svg+xml');
         if(!Object.hasOwn(files,route))return bad('Not found',404);
         const [file,type]=files[route];
         return send(fs.readFileSync(path.join(__dirname,'public',file)),200,type);
       }
       if(req.method!=='POST'||req.headers.origin!==base||req.headers['content-type']!=='application/json')return bad();
       if(!req.headers['content-length']||+req.headers['content-length']>4096)return bad('Invalid size',413);
       const chunks=[];for await(const chunk of req)chunks.push(chunk);
       const body=JSON.parse(Buffer.concat(chunks).toString('utf8'));expire();
       if(admin){
         if(route==='/state')return send(await state(true));
         if(route==='/mode'&&!pair&&typeof body.internet==='boolean'){
           if(body.internet)startInternet();else endInternet();
           return send(await state(true));
         }
         if(route==='/approve'&&pair&&!pair.allowed&&body.id===pair.id){
           if(pair.code!==body.code)return bad('Check the code shown on your phone.',400);
           pair.allowed=true;pair.until=now()+1800000;delete pair.code;
           return send({ok:true});
         }
         if(route==='/disconnect'){pair=null;endInternet();return send({ok:true})}
         if(route==='/stop'){send({ok:true});setTimeout(close,150);return}
         if(route==='/command'){
           try{return send(await run(body.text,'Laptop'))}catch(e){return bad(e.message,400)}
         }
         return bad('Refresh the laptop page.',400);
       }
       if(link)return bad('Internet mode is enabled. Scan the current QR code.',401);
       const result=await handlePhone(route,body,req.socket.remoteAddress);
       return send(result.data,result.status);
     }catch{return bad('Could not process request.',400)}
   };
 }
 async function start(){
   for(const host of ['127.0.0.1',ip].filter(Boolean)){
     const s=http.createServer({requestTimeout:7000,headersTimeout:5000},handler(host==='127.0.0.1'));
     servers.push(s);
     await new Promise((resolve,reject)=>{s.once('error',reject);s.listen(listenPort,host,resolve)});
   }
   return {laptop,url};
 }
 return {start,close};
}
module.exports={createRelay,wifi};
if(require.main===module){
 (async()=>{
   const ip=wifi(),worker=require('./windows')(),relay=createRelay(worker,ip);
   try{
     await worker.run({action:'status'});
     const {laptop,url}=await relay.start();
     console.log('\n  RELAY   |   Keep this window open\n\n  Laptop   '+laptop+'\n  Local    '+(url||'Unavailable')+'\n\n  For other networks choose Internet in the dashboard. Press Ctrl+C to stop.\n');
     process.once('SIGINT',relay.close);
     process.once('SIGTERM',relay.close);
     if(!process.argv.includes('--no-browser')){
       const child=spawn(path.join(process.env.SystemRoot,'explorer.exe'),[laptop],{windowsHide:true,stdio:'ignore'});
       child.on('error',()=>console.log('Open the laptop address above.'));child.unref();
     }
   }catch(e){relay.close();throw e}
 })().catch(e=>{console.error(e.code==='EADDRINUSE'?'Relay may already be running. Check http://127.0.0.1:47820':e.message);process.exitCode=1});
}
