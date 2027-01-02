'use strict';
const {randomBytes}=require('node:crypto');
const Box=require('./public/box');
const gateway='wss://relay-link.pujarichinmay705.workers.dev/v1/host';

// The fragment pins the ephemeral laptop public key without sending it to Pages.
function connect(receive,Socket=WebSocket){
 const room=randomBytes(24).toString('hex'),keys=Box.keys();
 const url='https://relay-remote.pages.dev/remote/#'+room+'.'+Buffer.from(keys.publicKey).toString('base64url');
 let socket,retry,heartbeat,closed=false,connected=false,backoff=1000;
 function open(){
   if(closed)return;
   const ws=socket=new Socket(gateway,'relay1.'+room);
   let deadline=Date.now()+12000;
   const lost=()=>{
     if(ws!==socket)return;
     socket=null;connected=false;clearInterval(heartbeat);
     try{ws.close()}catch{}
     if(!closed){
       retry=setTimeout(open,backoff+Math.random()*500);
       backoff=Math.min(backoff*2,20000);
     }
   };
   heartbeat=setInterval(()=>{
     if(Date.now()>deadline)return lost();
     if(connected)ws.send('ping');
   },10000);
   ws.onopen=()=>{
     if(socket!==ws)return ws.close();
     connected=true;backoff=1000;deadline=Date.now()+35000;
   };
   ws.onerror=ws.onclose=lost;
   ws.onmessage=async({data})=>{
     if(ws!==socket||closed||typeof data!=='string'||data.length>4096)return;
     deadline=Date.now()+35000;
     if(data==='pong')return;
     try{
       const frame=JSON.parse(data);
       if(!/^[a-f0-9]{24}$/.test(frame.rid)||!['join','phone'].includes(frame.route))return;
       const reply=await receive('/'+frame.route,frame.data,keys);
       if(socket===ws&&connected)ws.send(JSON.stringify({rid:frame.rid,...reply}));
     }catch{} // Drop malformed frames. Never log pairing material or command text.
   };
 }
 open();
 return {url,get ready(){return connected},close(){
   closed=true;clearTimeout(retry);clearInterval(heartbeat);connected=false;
   const ws=socket;socket=null;ws?.close(4003,'Session ended');
 }};
}
module.exports=connect;
