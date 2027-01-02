'use strict';
window.RelayNetwork=(()=>{
 if(location.protocol!=='https:')return null;
 const gateway='wss://relay-link.pujarichinmay705.workers.dev/v1/phone';
 const match=location.hash.match(/^#([a-f0-9]{48})\.([A-Za-z0-9_-]{43})$/);
 const hint='Select Internet on the laptop and scan its current QR code.';
 if(!match)return {invalid:true,hint};
 const [,room,key]=match;
 const pinned=key.replace(/-/g,'+').replace(/_/g,'/')+'=';
 let socket,connection,pending;
 function connect(){
   if(connection)return connection;
   const ws=socket=new WebSocket(gateway,'relay1.'+room);
   connection=new Promise((resolve,reject)=>{
     const timer=setTimeout(()=>ws.close(),9000);
     ws.onopen=()=>{clearTimeout(timer);resolve(ws)};
     ws.onmessage=({data})=>{
       if(socket!==ws||!pending||typeof data!=='string'||data.length>24576)return;
       let res;try{res=JSON.parse(data)}catch{return}
       if(res.rid!==pending.rid)return;
       if(res.status!==200){
         const error=Error(res.data?.error||hint);error.status=res.status;
         pending.reject(error);
       }else pending.resolve(res.data);
     };
     ws.onerror=ws.onclose=event=>{
       clearTimeout(timer);
       const error=Error('Laptop offline. '+hint);
       reject(error);
       if(socket!==ws)return;
       connection=null;socket=null;
       if(event.code===4003){
         error.status=401;
         window.dispatchEvent(new Event('relay-ended'));
       }
       if(pending)pending.reject(error);
     };
   });
   return connection;
 }
 async function post(route,data){
   const ws=await connect();
   if(ws!==socket||ws.readyState!==1||pending)throw Error('Reconnect to the laptop.');
   const rid=Array.from(crypto.getRandomValues(new Uint8Array(12)),n=>n.toString(16).padStart(2,'0')).join('');
   let timer;
   try{
     const result=await new Promise((resolve,reject)=>{
       pending={rid,resolve,reject};
       timer=setTimeout(()=>{reject(Error('Reply timed out. Check the laptop before retrying.'));ws.close()},16000);
       ws.send(JSON.stringify({rid,route,data}));
     });
     if(route==='join'&&result.pub!==pinned)throw Error('Laptop identity changed. '+hint);
     return result;
   }finally{pending=null;clearTimeout(timer)}
 }
 return {post,pinned,room,hint,close:()=>socket?.close()};
})();
