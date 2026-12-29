'use strict';
const $=id=>document.getElementById(id);
const admin=location.hostname==='127.0.0.1';
const paths={
 laptop:'M4 16V5h16v11M2 19h20M3 16h18',
 phone:'M7 2h10q2 0 2 2v16q0 2-2 2H7q-2 0-2-2V4q0-2 2-2M10 18h4',
 keyboard:'M2 5h20v14H2zM6 9h.1M10 9h.1M14 9h.1M18 9h.1M6 12h.1M10 12h.1M14 12h.1M18 12h.1M8 15h8',
 arrow:'M4 12h16m-6-6 6 6-6 6',shield:'M12 2l8 3v7q0 6-8 10-8-4-8-10V5zM8.5 12l2.5 2.5 5-5',
 book:'M12 6Q8 3 2 5v14q6-2 10 1 4-3 10-1V5q-6-2-10 1v14',
 history:'M3 4v6h6M3 10a9 9 0 1 1 .6 6M12 7v5l3 2',power:'M12 2v10M6 5a9 9 0 1 0 12 0',
 wifi:'M2 8q10-9 20 0M5 12q7-7 14 0m-11 4q4-4 8 0m-4 3v.2',
 volume:'M3 9h4l5-4v14l-5-4H3zM16 9q3 3 0 6M19 6q6 6 0 12',
 mute:'M3 9h4l5-4v14l-5-4H3zM16 10l5 5m0-5-5 5',
 battery:'M3 6h15q1 0 1 1v10q0 1-1 1H3q-1 0-1-1V7q0-1 1-1M22 10v4M6 10v4m3-4v4m3-4v4m3-4v4',
 x:'M6 6l12 12M18 6 6 18',check:'M4 12l5 5L20 6',
 chrome:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0M12 8h9M9 14 4 6m11 9-4 7',
 play:'M5 5l9 7-9 7zM17 5v14M21 5v14',prev:'M19 5 9 12l10 7zM5 5v14',next:'M5 5l10 7-10 7zM19 5v14',
 plus:'M5 12h14M12 5v14',minus:'M5 12h14',folder:'M2 19V5h7l2 3h11v11z',
 app:'M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h7v7h-7z',
};
function icon(name){
 const i=document.createElement('i');i.setAttribute('aria-hidden','true');
 i.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linejoin="round" stroke-linecap="round" stroke-width="1.8"><path d="'+paths[name]+'"/></svg>';
 return i;
}
document.querySelectorAll('[data-i]').forEach(el=>el.replaceWith(icon(el.dataset.i)));
const show=(name,yes=true)=>$(name).hidden=!yes;
function tell(where,text,error=false){
 const el=$(where);el.textContent=text;el.classList.toggle('error',error);el.hidden=!text;
}
function button(title,ic,action){
 const b=document.createElement('button');b.type='button';if(ic)b.append(icon(ic));b.append(title);b.onclick=action;return b;
}
let session,phase='',stopped=false,busy=false,serial=Promise.resolve(),lastHistory='',tab='Sound',apps={},latest={};
const save=()=>{try{if(session)sessionStorage.setItem('relay',JSON.stringify(session));else sessionStorage.removeItem('relay')}catch{}};
async function post(route,data={}){
 const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000);
 try{
  const res=await fetch('/'+route,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data),signal:ctrl.signal});
  const obj=await res.json();
  if(!res.ok){const e=Error(obj.error);e.status=res.status;throw e}
  return obj;
 }finally{clearTimeout(timer)}
}
function phone(op,text){
 const current=session;
 async function request(){
  if(!current||current!==session)throw Error('Pair your phone again.');
  const seq=++current.seq,id=current.id;save();
  const pub=Box.dec(current.pub),priv=Box.dec(current.key);
  const data=await post('phone',{id,...Box.seal({op,text,id,seq},pub,priv)});
  const msg=Box.open(data,pub,priv);
  if(msg.seq!==seq)throw Error('Unexpected reply. Pair again.');
  if(msg.error)throw Error(msg.error);
  return msg;
 }
 const out=serial.then(request);serial=out.catch(()=>{});return out;
}
function reset(){
 $('editor').close();$('preview').hidden=true;
 session=null;phase='';save();show('dashboard',false);show('welcome');show('leave',false);
 show('join');show('cancel',false);show('code',false);$('code').textContent='';
 $('instructions').textContent='Request a code here, then enter it in the Relay window on your laptop.';
 $('text').value='';tell('response','');
}
function waiting(){
 show('join',false);show('cancel');show('code');$('code').textContent=session.code;
 $('instructions').textContent='Enter this code on your laptop within 90 seconds. Keep this page open.';
}
$('join').onclick=async()=>{
 $('join').disabled=true;tell('notice','');
 try{
  const keys=Box.keys(),data=await post('join',{pub:Box.enc(keys.publicKey)});
  const msg=Box.open(data,Box.dec(data.pub),keys.secretKey);
  if(data.id!==msg.id)throw Error('Pairing failed.');
  session={id:msg.id,code:msg.code,pub:data.pub,key:Box.enc(keys.secretKey),seq:0};
  save();waiting();refresh();
 }catch(e){tell('notice',e.message,true)}
 finally{$('join').disabled=false}
};
$('cancel').onclick=$('leave').onclick=async()=>{
 try{await phone('leave')}catch{}reset();tell('notice','Disconnected.');
};
function renderPair(data){
 const idle=data.phase==='idle',paired=data.phase==='paired';
 if(data.request!==$('approve').dataset.id){$('pin').value='';$('approve').dataset.id=data.request||''}
 $('url').textContent=data.url;
 show('idle',idle);show('approve',data.phase==='waiting');show('connected',paired);show('peerBlock',!idle);
 $('pairTitle').textContent=idle?'Pair your phone':paired?'Connected device':'Confirm pairing';
 $('peer').textContent='Phone · '+data.peer;
 $('disconnect').textContent=paired?'Disconnect phone':'Cancel request';
 if(data.phase==='waiting'&&phase!=='waiting')$('pin').focus();
}
function metrics(s){
 latest=s;
 $('battery').textContent=s.battery<0?'AC':s.battery+'%';
 $('volume').textContent=s.muted?'Muted':s.volume<0?'N/A':s.volume+'%';
 if($('slider')&&Number.isFinite(s.volume)&&document.activeElement!==$('slider')&&!$('slider').matches(':active')){
  $('slider').value=Math.max(0,s.volume);$('amount').textContent=$('volume').textContent;
 }
}
function historyRows(items){
 const key=JSON.stringify(items);
 if(lastHistory===key)return;lastHistory=key;
 $('list').replaceChildren();
 if(!items.length){
  const p=document.createElement('p');p.textContent='No commands yet. Completed actions will appear here.';$('list').append(p);
 }
 for(const item of items){
  const row=document.createElement('div');row.className='row';
  const who=document.createElement('span'),time=document.createElement('time');
  who.textContent=item.source;
  time.textContent=new Date(item.time).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'});
  row.append(icon('check'),item.label,who,time);$('list').append(row);
 }
}
function render(data){
 if(stopped||(!admin&&!session))return;
 document.querySelector('.online').classList.remove('lost');
 if($('notice').dataset.offline){tell('notice','');delete $('notice').dataset.offline}
 if(admin)renderPair(data);
 else if(data.phase==='waiting')return;
 else if(phase!=='paired'){
   show('welcome',false);show('dashboard');show('leave');show('quick');apps=data.apps;quick('Sound');
   delete session.code;$('code').textContent='';save();
 }
 phase=data.phase;
 $('connection').textContent=phase==='paired'?'Connected':phase==='waiting'?'Pairing':'Server online';
 $('device').textContent=data.device;
 metrics(data.status);historyRows(data.history);
}
let reading=false;
async function refresh(){
 if(stopped||reading||(!admin&&!session))return;
 reading=true;
 try{render(await (admin?post('state'):phone('state')))}
 catch(e){
  if(stopped)return;
  if(!admin&&e.status===401){reset();tell('notice','Session ended. Request a new code to reconnect.',true);return}
  $('notice').dataset.offline='yes';
  tell('notice','Laptop unreachable. Check Wi-Fi and make sure Relay is running.',true);
  document.querySelector('.online').classList.add('lost');$('connection').textContent='Offline';
 }finally{reading=false}
}
$('approve').onsubmit=async e=>{
 e.preventDefault();
 try{await post('approve',{code:$('pin').value,id:$('approve').dataset.id});tell('notice','');refresh()}
 catch(e){tell('notice',e.message,true)}
};
$('disconnect').onclick=async()=>{try{await post('disconnect');tell('notice','');refresh()}catch(e){tell('notice',e.message,true)}};
$('stop').onclick=async()=>{
 try{await post('stop');stopped=true;show('dashboard',false);show('stop',false);
 tell('notice','Relay stopped. Double-click Start Relay.cmd to start again.')}
 catch(e){tell('notice','Close the Relay terminal window to stop the server.',true)}
};
async function send(text,clear=false){
 if(busy||!text.trim())return;
 const command=shortcuts.expand(text);
 busy=true;$('submit').disabled=true;tell('response','Sending…');
 try{
  const result=await(admin?post('command',{text:command}):phone('command',command));
  metrics(result);tell('response','✓  '+result.result);
  if(clear&&$('text').value===text){$('text').value='';preview()}
  refresh();
 }catch(e){tell('response',e.message,true)}
 finally{busy=false;$('submit').disabled=false}
}
if(!window.RelayShortcuts||!window.relayParse){
 tell('notice','Relay was updated. Stop Relay on your laptop, reopen Start Relay.cmd and refresh this page.',true);
 show('stop',admin);
 throw Error('Relay requires an updated server.');
}
let localStore;
try{localStore=window.localStorage}catch{}
const shortcuts=RelayShortcuts.create(localStore);
let editing=-1;
function actionSummary(text){
 return relayParse(text).map(a=>a.label).join(' → ');
}
function preview(){
 const text=$('text').value.trim();
 if(!text){show('preview',false);return}
 try{tell('preview',actionSummary(shortcuts.expand(text)))}
 catch{tell('preview','Finish a supported command or check the command guide.',true)}
}
function previewEdit(){
 tell('editError','');
 $('remove').textContent='Delete';
 const text=$('shortcutText').value.trim();
 if(!text){tell('steps','Choose a preset or enter up to five actions.');return}
 try{tell('steps',actionSummary(text))}catch(e){tell('steps',e.message,true)}
}
function editShortcut(index){
 editing=index;
 const item=shortcuts.list()[index];
 $('editorTitle').textContent=item?'Edit shortcut':'New shortcut';
 $('shortcutName').value=item?.name||'';
 $('shortcutText').value=item?.text||shortcuts.expand($('text').value);
 show('remove',!!item);show('templates',!item);
 previewEdit();$('editor').showModal();
}
function drawShortcuts(){
 const container=$('favorites');container.replaceChildren();
 const items=shortcuts.list();
 if(!items.length){
   const hint=document.createElement('p');hint.textContent='Save commands you use often and run them with one tap.';container.append(hint);
 }
 items.forEach(({name,text},index)=>{
   const line=document.createElement('div'),run=button('','next',()=>send(text));
   const inner=document.createElement('span'),label=document.createElement('b'),summary=document.createElement('small');
   label.textContent=name;summary.textContent=actionSummary(text);
   inner.append(label,summary);run.append(inner);run.className='runShortcut';
   const edit=button('Edit','',()=>editShortcut(index));
   edit.setAttribute('aria-label','Edit '+name);
   line.append(run,edit);container.append(line);
 });
 preview();
}
for(const [name,text] of [['Study mode','Open Notepad and set volume to 10'],['Quiet time','Mute and show desktop'],['Morning','Open Calendar and open Gmail']]){
 $('templates').append(button(name,'',()=>{$('shortcutName').value=name;$('shortcutText').value=text;previewEdit()}));
}
$('text').oninput=preview;
$('newShortcut').onclick=()=>editShortcut(-1);
$('dismiss').onclick=()=>$('editor').close();
$('shortcutText').oninput=$('shortcutName').oninput=previewEdit;
$('editForm').onsubmit=e=>{
 e.preventDefault();
 try{shortcuts.save($('shortcutName').value,$('shortcutText').value,editing);drawShortcuts();$('editor').close()}
 catch(err){tell('editError',err.message,true)}
};
$('remove').onclick=()=>{
 if($('remove').textContent==='Delete'){$('remove').textContent='Confirm delete';return}
 try{shortcuts.remove(editing);drawShortcuts();$('editor').close()}
 catch(err){tell('editError',err.message,true)}
};
drawShortcuts();
$('send').onsubmit=e=>{e.preventDefault();send($('text').value,true)};
$('text').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();send($('text').value,true)}};
$('guide').onclick=()=>$('help').showModal();
$('close').onclick=()=>$('help').close();
for(const [label,ic] of [['Open Chrome','chrome'],['Volume 10%','volume'],['Battery','battery']]){
 $('examples').append(button(label,ic,()=>{$('text').value=label;preview();$('text').focus()}));
}
const sound=[['Quieter','minus','volume down'],['Mute','mute','mute'],['Louder','plus','volume up'],
 ['Previous','prev','previous'],['Play / pause','play','play pause'],['Next','next','next'],['Unmute','volume','unmute']];
const system=[['Desktop','laptop','show desktop'],['Battery','battery','battery'],['Files','folder','open explorer'],['Prev slide','prev','previous slide'],['Next slide','next','next slide'],['Settings','app','open settings']];
function quick(name){
 tab=name;
 for(const el of $('tabs').children){el.classList.toggle('active',el.textContent===tab);el.setAttribute('aria-pressed',String(el.textContent===tab))}
 const area=$('actions');area.replaceChildren();
 if(name==='Sound'){
   const label=document.createElement('label');label.innerHTML='<input type="range" id="slider" min="0" max="100" aria-label="Laptop volume"><output id="amount"></output>';
   label.prepend(icon('volume'));area.append(label);
   $('slider').oninput=e=>$('amount').textContent=e.target.value+'%';
   $('slider').onchange=e=>{e.target.blur();send('volume '+e.target.value)};
   metrics(latest);
 }
 const list=name==='Sound'?sound:name==='Windows'?system:Object.entries(apps).map(([k,v])=>[v,k==='chrome'?'chrome':['music','downloads','pictures','documents','explorer'].includes(k)?'folder':'app','open '+k]);
 for(const [title,ic,text] of list)area.append(button(title,ic,()=>send(text)));
}
for(const name of ['Sound','Apps','Windows'])$('tabs').append(button(name,'',()=>quick(name)));
if(admin){
 show('dashboard');show('pair');show('stop');$('qr').src='/qr.svg';
}else{
 document.body.classList.add('phone');$('title').textContent='Remote control';$('commandTitle').textContent='Send a command';$('hint').textContent='Type or use keyboard dictation';
 show('welcome');
 try{session=JSON.parse(sessionStorage.getItem('relay'));if(session){if(session.code)waiting();else show('join',false)}}catch{reset()}
}
refresh();
setInterval(()=>{if(!document.hidden)refresh()},admin?1600:1400);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh()});
