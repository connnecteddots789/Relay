'use strict';
const $=id=>document.getElementById(id);
const admin=location.hostname==='127.0.0.1';
const net=window.RelayNetwork;
const paths={
 mic:'M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1M12 18v4M9 22h6',
 globe:'M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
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
 if(net)return net.post(route,data);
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
 abortSpeech();$('auto').checked=false;net?.close?.();
 $('editor').close();$('preview').hidden=true;
 session=null;phase='';save();show('dashboard',false);show('welcome');show('leave',false);
 show('join',!net);show('cancel',false);show('code',false);$('code').textContent='';
 $('instructions').textContent=net?net.hint:'Request a code here, then enter it in the Relay window on your laptop.';
 $('text').value='';tell('response','');
}
window.addEventListener('relay-ended',()=>{
 if(session){reset();tell('notice','The laptop ended this session.')}
});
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
  session={room:net?.room,id:msg.id,code:msg.code,pub:data.pub,key:Box.enc(keys.secretKey),seq:0};
  save();waiting();refresh();
 }catch(e){tell('notice',e.message,true)}
 finally{$('join').disabled=false}
};
$('cancel').onclick=$('leave').onclick=async()=>{
 try{await phone('leave')}catch{}reset();tell('notice','Disconnected.');
};
let lastQR='',switching=false;
async function mode(internet){
 if(switching)return;
 switching=true;
 $('localMode').disabled=$('internetMode').disabled=true;
 try{render(await post('mode',{internet}));tell('notice','')}
 catch(e){tell('notice',e.message,true)}
 finally{switching=false;$('localMode').disabled=$('internetMode').disabled=false}
}
$('localMode').onclick=()=>mode(false);
$('internetMode').onclick=()=>mode(true);
function renderPair(data){
 const idle=data.phase==='idle',paired=data.phase==='paired';
 if(data.request!==$('approve').dataset.id){$('pin').value='';$('approve').dataset.id=data.request||''}
 const remote=data.internet;
 $('localMode').setAttribute('aria-pressed',String(!remote));
 $('internetMode').setAttribute('aria-pressed',String(remote));
 show('scan',data.ready);show('localAddress',!remote);show('internetNote',remote);
 $('url').textContent=remote?'':data.url;
 $('pairHint').textContent=remote?
   (data.ready?'Mobile data or Wi-Fi. Scan with your phone and tap Get pairing code.':'Connecting to Cloudflare… Check this laptop’s internet connection if the QR code doesn’t appear.'):
   (data.ready?'On the same private Wi-Fi, scan and tap Get pairing code. For mobile data or voice input, choose Internet.':'No local address. Choose Internet to pair across networks.');
 if(data.ready&&lastQR!==data.url){
   lastQR=data.url;$('qr').style.visibility='hidden';
   $('qr').onload=()=>$('qr').style.visibility='visible';
   $('qr').onerror=()=>{lastQR=''};
   $('qr').src='/qr.svg';
 }
 $('foot').textContent=remote?'Internet mode · No shared Wi-Fi needed. Sessions expire after 30 minutes without a phone command.':'Use local mode only on trusted Wi-Fi. Sessions expire after 30 minutes without a phone command.';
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
 $('connection').textContent=admin&&data.internet&&!data.ready?'Connecting…':phase==='paired'?'Connected':phase==='waiting'?'Pairing':'Server online';
 $('device').textContent=data.device;
 metrics(data.status);historyRows(data.history);
}
let reading=false;
async function refresh(){
 if(stopped||switching||reading||(!admin&&!session))return;
 reading=true;
 try{
   const data=await (admin?post('state'):phone('state'));
   if(!switching)render(data);
 }
 catch(e){
  if(stopped||(!admin&&!session))return;
  if(!admin&&e.status===401){reset();tell('notice','Session ended. Request a new code to reconnect.',true);return}
  $('notice').dataset.offline='yes';
  tell('notice',net?'Reconnecting… If the session ended, select Internet again and scan a fresh QR code.':'Laptop unreachable. Check Wi-Fi and make sure Relay is running.',true);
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
 abortSpeech();try{await post('stop');stopped=true;show('dashboard',false);show('stop',false);
 tell('notice','Relay stopped. Double-click Start Relay.cmd to start again.')}
 catch(e){tell('notice','Close the Relay terminal window to stop the server.',true)}
};
async function send(text,clear=false){
 abortSpeech();
 if(busy||!text.trim())return;
 const command=shortcuts.expand(text);
 busy=true;$('submit').disabled=true;tell('response','Sending…');
 try{
  const result=await(admin?post('command',{text:command}):phone('command',command));
  metrics(result);tell('response','✓  '+result.result);
  if(clear&&instruction()===text){$('text').value='';preview()}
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
 try{tell('preview',actionSummary(shortcuts.expand(instruction())))}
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
 $('shortcutText').value=item?.text||shortcuts.expand(instruction());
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
const modes=[
 ['Command','','Play ocean waves on YouTube','Send'],
 ['Play','play on YouTube ','Video title or YouTube link','Play'],
 ['YouTube','search YouTube for ','Search videos on your laptop','Search'],
 ['Google','search Google for ','Search the web on your laptop','Search']
];
let selected=modes[0],speech=null;
const Speech=window.isSecureContext&&(window.SpeechRecognition||window.webkitSpeechRecognition);
function instruction(){
 const term=$('text').value.trim();
 return term?selected[1]+term:'';
}
function submitInput(){
 if(!instruction())return;
 try{actionSummary(shortcuts.expand(instruction()))}
 catch(e){tell('response',e.message,true);return}
 send(instruction(),true);
}
function abortSpeech(){
 if(!speech)return;
 const recognizer=speech;speech=null;recognizer.abort();
 $('micLabel').textContent='Speak';$('mic').setAttribute('aria-pressed','false');
}
function selectMode(entry){
 abortSpeech();selected=entry;
 for(const el of $('modes').children)el.setAttribute('aria-pressed',String(el.textContent===entry[0]));
 $('text').placeholder=entry[2];$('text').maxLength=240-entry[1].length;
 $('submit').replaceChildren(entry[3],icon('arrow'));
 $('hint').textContent=Speech?(entry===modes[0]?'Speak or type a command':entry===modes[1]?'First match on laptop':'Results on laptop'):'Type or use keyboard dictation';
 preview();
}
for(const entry of modes)$('modes').append(button(entry[0],'',()=>selectMode(entry)));
selectMode(selected);
show('voiceBar',!!Speech);
$('mic').onclick=()=>{
 if(speech){abortSpeech();tell('response','');return}
 if(!Speech||busy)return;
 const rec=speech=new Speech();
 rec.lang=$('language').value;rec.interimResults=true;rec.continuous=false;
 const auto=$('auto').checked;
 let heard=false;
 rec.onresult=e=>{
   if(speech!==rec)return;
   const result=e.results[e.resultIndex],words=result[0].transcript.trim();
   if(!words)return;
   $('text').value=words;preview();
   if(!result.isFinal||heard)return;
   heard=true;
   abortSpeech();
   tell('response','');
   if(auto)submitInput();
 };
 rec.onerror=e=>{
   if(rec!==speech)return;
   heard=true;abortSpeech();
   tell('response',e.error==='not-allowed'?'Allow microphone access, or use keyboard dictation.':'Couldn’t hear a phrase. Try again or use keyboard dictation.',true);
 };
 rec.onend=()=>{
   if(rec!==speech)return;
   abortSpeech();
   if(!heard)tell('response','No final transcript. Try again or type instead.',true);
 };
 try{
   rec.start();$('micLabel').textContent='Cancel';$('mic').setAttribute('aria-pressed','true');
   tell('response',auto?'Listening… A recognized command will run immediately.':'Listening… Speak one phrase, then pause.');
 }catch{abortSpeech();tell('response','Voice unavailable. Use keyboard dictation or type instead.',true)}
};
$('text').oninput=()=>{abortSpeech();preview()};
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
$('send').onsubmit=e=>{e.preventDefault();submitInput()};
$('text').onkeydown=e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submitInput()}};
$('guide').onclick=()=>$('help').showModal();
$('close').onclick=()=>$('help').close();
for(const [label,ic] of [['Play ocean waves','play'],['Volume 10%','volume'],['Battery','battery']]){
 $('examples').append(button(label,ic,()=>{selectMode(modes[0]);$('text').value=label;preview();$('text').focus()}));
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
 show('dashboard');show('pair');show('stop');
}else{
 document.body.classList.add('phone');$('title').textContent='Remote control';$('commandTitle').textContent='Send a command';
 show('welcome');
 try{session=JSON.parse(sessionStorage.getItem('relay'));if(net&&(session?.room!==net.room||session?.pub!==net.pinned)){session=null;save()}if(session){if(session.code)waiting();else show('join',false)}}catch{reset()}
 if(net){
   $('foot').textContent='Internet mode · Keep this tab open. Sessions expire after 30 minutes without a phone command.';
   if(net.invalid){show('join',false);$('instructions').textContent=net.hint}
 }
}
refresh();
setInterval(()=>{if(!document.hidden)refresh()},admin?1600:net?2600:1400);
document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh();else abortSpeech()});
