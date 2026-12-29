'use strict';
const el=id=>document.getElementById(id);
const field=el('instruction');
const reduced=matchMedia('(prefers-reduced-motion: reduce)');
let volume=35,muted=false,playing=false,slide=1;
let db;
try{db=window.localStorage}catch{}
const shortcuts=window.RelayShortcuts.create(db,'relay.demo.shortcuts');
function result(text,kind='Command sent',error=false){
 el('kind').textContent=kind;
 el('result').textContent=text;
 el('resultIcon').setAttribute('href',error?'#typing':'#check');
 const toast=document.querySelector('.toast');
 toast.classList.toggle('bad',error);
 if(!reduced.matches&&toast.animate)toast.animate([{transform:'translateY(5px) scale(.98)',opacity:.7},{transform:'none',opacity:1}],{duration:230});
}
function paint(){
 el('level').value=volume;
 el('level').style.setProperty('--v',volume+'%');
 el('vol').textContent=muted?'Muted':volume+'%';
 el('mediaIcon').setAttribute('href',playing?'#pause':'#play');
 el('media').querySelector('span').textContent=playing?'Pause':'Play';
 el('audioIcon').setAttribute('href',muted||!volume?'#muted':'#speaker');
}
function simulate(item){
 const action=item.action;
 switch(action){
 case 'up':case 'down':case 'volume':
  volume=action==='volume'?item.value:Math.max(0,Math.min(100,volume+(action==='up'?5:-5)));
  muted=false;return 'Volume set to '+volume+'%';
 case 'mute':case 'unmute':muted=action==='mute';return muted?'Sound muted':'Sound unmuted';
 case 'play':case 'resume':case 'pause':case 'toggle':case 'stop':
  playing=action==='toggle'?!playing:action==='resume'||action==='play';
  return playing?'Playing media':action==='stop'?'Media stopped':'Media paused';
 case 'status':return 'Battery 86% · '+(muted?'Muted':'Volume '+volume+'%');
 case 'slideNext':case 'slideBack':slide=Math.max(1,slide+(action==='slideNext'?1:-1));return 'Slide '+slide;
 case 'desktop':return 'Desktop toggled';
 default:return item.label.startsWith('Open ')?item.label.slice(5)+' opened':item.label;
 }
}
function run(text){
 field.value=text;
 try{
   const all=window.relayParse(shortcuts.expand(text)).map(simulate);paint();
   if(all.length>1)result(all.at(-1),all.length+' actions completed');else result(all[0]);
 }catch{
   result('Try “Open Chrome” or “Volume 25”','Unsupported command',true);
 }
}
function focusDemo(){
 el('demo').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
}
el('send').onsubmit=e=>{e.preventDefault();run(field.value)};
el('try').onclick=()=>{
 focusDemo();field.value='Set volume to 10%';field.focus({preventScroll:true});field.select();
 result('Edit the text or tap ↑','Try a command');
};
el('level').oninput=e=>run('Volume '+e.target.value+'%');
el('mute').onclick=()=>run(muted?'Unmute':'Mute');
document.querySelectorAll('[data-action]').forEach(b=>b.onclick=()=>run(b.dataset.action));
document.querySelectorAll('[data-example]').forEach(b=>b.onclick=()=>{focusDemo();run(b.dataset.example)});
el('restore').onclick=()=>{slide=1;playing=false;run('Set volume to 35%')};
function toggleMenu(open){
 el('links').classList.toggle('open',open);
 el('menu').setAttribute('aria-expanded',String(open));
}
el('menu').onclick=()=>toggleMenu(!el('links').classList.contains('open'));
document.addEventListener('click',e=>{if(!el('menu').contains(e.target))toggleMenu(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')toggleMenu(false)});
paint();
let editing=-1;
function plan(){
 try{el('plan').textContent=window.relayParse(el('phrase').value).map(a=>a.label).join(' → ')}
 catch(e){el('plan').textContent=e.message}
}
function edit(index){
 editing=index;
 const row=shortcuts.list()[index];
 el('nickname').value=row?.name||'';
 el('phrase').value=row?.text||'';
 el('saveShortcut').textContent=row?'Save changes':'Save shortcut';
 el('cancelEdit').hidden=!row;
 plan();
}
function renderShortcuts(){
 const list=el('saved');
 list.replaceChildren();
 shortcuts.list().forEach(({name,text},index)=>{
   const row=document.createElement('div');
   function add(label,click){
     const b=document.createElement('button');
     b.textContent=label;b.onclick=click;b.title=text;
     b.setAttribute('aria-label',label+' '+name);
     row.append(b);
     return b;
   }
   const play=add('▶  '+name,()=>{focusDemo();run('Run '+name)});
   play.setAttribute('aria-label','Run '+name);
   add('Edit',()=>{edit(index);el('nickname').focus()});
   const remove=add('Delete',()=>{
     if(remove.textContent==='Delete'){remove.textContent='Confirm';return}
     try{shortcuts.remove(index);edit(-1);renderShortcuts();el('plan').textContent='Shortcut removed.'}
     catch(e){el('plan').textContent=e.message}
   });
   list.append(row);
 });
}
el('phrase').oninput=plan;
el('cancelEdit').onclick=()=>edit(-1);
el('build').onsubmit=e=>{
 e.preventDefault();
 try{
   const name=el('nickname').value.trim();
   shortcuts.save(name,el('phrase').value,editing);
   edit(-1);renderShortcuts();el('plan').textContent='Saved. Tap '+name+' below to run the demo.';
 }catch(err){el('plan').textContent=err.message}
};
renderShortcuts();plan();

