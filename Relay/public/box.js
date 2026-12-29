(function(root){
 const crypto=typeof module==='object'?require('./nacl.js'):root.nacl;
 const enc=b=>btoa(String.fromCharCode(...b));
 const dec=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
 function seal(msg,pub,priv){
   const nonce=crypto.randomBytes(24);
   const data=new TextEncoder().encode(JSON.stringify(msg));
   return {nonce:enc(nonce),box:enc(crypto.box(data,nonce,pub,priv))};
 }
 function open(msg,pub,priv){
   const data=crypto.box.open(dec(msg.box),dec(msg.nonce),pub,priv);
   if(!data)throw Error('Invalid message');
   return JSON.parse(new TextDecoder().decode(data));
 }
 const api={enc,dec,seal,open,keys:crypto.box.keyPair};
 if(typeof module==='object')module.exports=api;
 else root.Box=api;
})(globalThis);
