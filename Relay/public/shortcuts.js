'use strict';
// A shortcut only expands to a supported instruction. The server parses it again.
(function(){
 const node=typeof module==='object';
 const parse=node?require('../commands').parse:window.relayParse;
 const key=s=>s.trim().replace(/\s+/g,' ').toLowerCase();
 function validate(name,text){
   if(typeof name!=='string'||typeof text!=='string')throw Error('Invalid shortcut.');
   name=name.trim().replace(/\s+/g,' ');text=text.trim();
   if(!/^[\p{L}\p{N}][\p{L}\p{M}\p{N} _-]{0,31}$/u.test(name))throw Error('Use a name with 1–32 letters, numbers, spaces, underscores or hyphens.');
   let reserved=false;
   try{parse('run '+name);reserved=true}catch{}
   if(reserved)throw Error('That name already runs a built-in command. Choose another.');
   parse(text);
   return {name,text};
 }
 function create(storage,namespace='relay.shortcuts.v1'){
   let items=[];
   try{
     const saved=JSON.parse(storage.getItem(namespace)||'[]');
     if(Array.isArray(saved))for(const row of saved.slice(0,20)){
       try{const item=validate(row.name,row.text);if(!items.some(x=>key(x.name)===key(item.name)))items.push(item)}catch{}
     }
   }catch{}
   function persist(next){
     try{storage.setItem(namespace,JSON.stringify(next))}
     catch{throw Error('Storage is unavailable. Allow this browser to save site data to keep shortcuts.')}
     items=next;
   }
   function save(name,text,index=-1){
     const item=validate(name,text);
     if(items.some((v,i)=>i!==index&&key(v.name)===key(item.name)))throw Error('That name is already in use.');
     const next=items.slice();
     if(index===-1){
       if(next.length>=20)throw Error('You have 20 shortcuts. Remove one first.');
       next.push(item);
     }else if(!next[index])throw Error('Shortcut not found.');
     else next[index]=item;
     persist(next);
   }
   function expand(input){
     const m=key(input).replace(/[.!?।]+$/,'').match(/^run (.+)$/);
     return (m&&items.find(x=>key(x.name)===m[1])?.text)||input;
   }
   return {save,expand,list:()=>items.map(x=>({...x})),remove:index=>persist(items.filter((_,i)=>i!==index))};
 }
 if(node)module.exports={create,validate};
 else window.RelayShortcuts={create,validate};
})();
