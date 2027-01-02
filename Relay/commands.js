'use strict';
(function(){
const apps = {
  chrome: 'Google Chrome', edge: 'Microsoft Edge', calculator: 'Calculator',
  notepad: 'Notepad', explorer: 'File Explorer', downloads: 'Downloads', documents: 'Documents',
  pictures: 'Pictures', music: 'Music folder', settings: 'Settings', paint: 'Paint',
  taskmanager: 'Task Manager', youtube: 'YouTube', gmail: 'Gmail', google: 'Google',
  github: 'GitHub', calendar: 'Google Calendar', whatsapp: 'WhatsApp Web', maps: 'Google Maps'
};
const aliases = {'google chrome':'chrome','microsoft edge':'edge','file explorer':'explorer',
  'files':'explorer','my computer':'explorer','this pc':'explorer','calc':'calculator',
  'notes':'notepad','windows settings':'settings','task manager':'taskmanager',
  'music folder':'music','google maps':'maps','google calendar':'calendar','whatsapp web':'whatsapp',
  'you tube':'youtube','yt':'youtube','git hub':'github','download folder':'downloads','photos':'pictures',
  'यूट्यूब':'youtube','क्रोम':'chrome','गूगल':'google','कैलकुलेटर':'calculator','नोटपैड':'notepad'};
const actions = {
  play:'Play media', resume:'Play media', pause:'Pause media', stop:'Stop media', next:'Next track', previous:'Previous track',
  toggle:'Play / pause', mute:'Mute', unmute:'Unmute', desktop:'Show / hide desktop',
  slideNext:'Next slide', slideBack:'Previous slide', status:'Laptop status'
};
const numbers = 'zero one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen seventeen eighteen nineteen'.split(' ');
const tens = ['','','twenty','thirty','forty','fifty','sixty','seventy','eighty','ninety'];
function number(s) {
  if (/^\d{1,3}$/.test(s)) return +s;
  if (s==='one hundred'||s==='hundred'||s==='सौ'||s==='sau') return 100;
  if (s==='दस'||s==='das') return 10;
  if (numbers.includes(s)) return numbers.indexOf(s);
  const [t,u,e]=s.split(' '),i=tens.indexOf(t),j=numbers.indexOf(u);
  return i>=2 && !e && (!u || j>0 && j<10) ? i*10+(u?j:0) : NaN;
}
function parseOne(raw) {
  const s=raw.trim().replace(/^(?:can you |could you |please |hey relay |relay )+/,'')
    .replace(/(?: please| for me| now)$/,'').trim();
  let name=s.replace(/^(open|launch|start|show|run|kholo|खोलो) (?:the )?/,'')
    .replace(/ (?:app|website)? ?(?:kholo|khol do|open karo|खोलो|खोल दो)$/,'')
    .replace(/ (?:app|website)$/,'').trim();
  let app=Object.hasOwn(aliases,name)?aliases[name]:name;
  if(Object.hasOwn(apps,app)) return {action:app,label:'Open '+apps[app]};
  let v=s.replace(/^(?:set |make |turn |change |adjust |increase |decrease |put )?(?:the |my |laptop |system )*/,'')
    .replace(/^(?:sound|vol|वॉल्यूम|आवाज|आवाज़)(?= |$)/,'volume').replace(/(?: percent| प्रतिशत| pe| par| karo| कर दो| करो)+$/g,'').replace(/%$/,'').trim();
  if(/^(?:volume )?(?:up|louder|badhao|बढ़ाओ)$/.test(v)||/^(?:raise|increase) (?:the )?volume$/.test(s)) return {action:'up',value:5,label:'Volume +5'};
  if(/^(?:volume )?(?:down|quieter|kam|घटाओ)$/.test(v)||/^(?:lower|decrease|reduce) (?:the )?volume$/.test(s)) return {action:'down',value:5,label:'Volume −5'};
  const vol=v.match(/^volume (?:to |at |on |ko |को |= )?(.+)$/)||v.match(/^(.+) volume$/);
  if(vol && v!=='volume level' && !/^sound (on|off)$/.test(s)){
    const n=number(vol[1]);
    if(Number.isInteger(n)&&n>=0&&n<=100) return {action:'volume',value:n,label:'Volume '+n+'%'};
    throw Error('Choose a volume from 0 to 100.');
  }
  const rules=[
    ['unmute',/^(?:unmute(?: (?:audio|sound|volume|laptop))?|sound on|unmute karo)$/],
    ['mute',/^(?:mute(?: (?:audio|sound|volume|laptop))?|sound off|mute karo|म्यूट करो)$/],
    ['toggle',/^(?:play pause|toggle playback|play or pause)$/],
    ['play',/^(?:play|resume)(?: music| audio| video| media| song| playback)?$|^(?:play karo|चलाओ)$/],
    ['pause',/^(?:pause|pause music|pause audio|pause video|pause media|pause playback|pause karo|रुको)$/],
    ['stop',/^stop(?: music| audio| video| media| playback)?$/],
    ['next',/^(?:skip|next|skip to next|agla|अगला)(?: song| track| video| gana| गाना)?$/],
    ['previous',/^(?:previous|prev|last|pichla)(?: song| track| video| gana)?$/],
    ['desktop',/^(?:(?:show|hide|toggle) desktop|minimize all)$/],
    ['slideNext',/^(?:next slide|slide forward|page down)$/],
    ['slideBack',/^(?:previous slide|last slide|slide back|page up)$/],
    ['status',/^(?:(?:check|what is|show) )?(?:my |the |laptop )?(?:battery|battery level|battery status|status|volume|volume level)$/]
  ];
  for(const [action,re] of rules) if(re.test(s)) return {action,label:actions[action]};
  throw Error('Unrecognized instruction. Try “open Chrome and set volume to 10”.');
}
function controls(input){
  const text=input.toLowerCase().replace(/[०-९]/g,d=>String(d.charCodeAt(0)-2406))
    .replace(/[.!?।]+$/g,'').replace(/[-]/g,(m,i,s)=>/[a-z]/.test(s[i-1])&&/[a-z]/.test(s[i+1])?' ':m)
    .replace(/\s+/g,' ').trim().replace(/^(play|resume|open [^,]+?) (?:at |with )(?:volume )?(\d{1,3})%?(?: volume| percent)?$/,'volume $2 and $1');
  const parts=text.split(/\s*[,;&]+\s*(?:(?:and|then) )?|\s+(?:and then|and|then|aur|phir|और|फिर)\s+/).filter(Boolean);
  if(!parts.length||parts.length>5) throw Error('Send between one and five actions.');
  return parts.map(parseOne);
}
function youtubeLink(text){
  const bare=/^(?:(?:www|m|music)\.)?(?:youtube\.com|youtu\.be)\//i.test(text);
  if(!bare&&!/^[a-z][\w+.-]*:\S/i.test(text))return null;
  let url;
  try{url=new URL(bare?'https://'+text:text)}catch{}
  let id;
  if(url&&/^https?:$/.test(url.protocol)&&!url.port&&!url.username&&!url.password&&!/\s|\\/.test(text)){
    if(/^(?:www\.)?youtu\.be$/.test(url.hostname))id=url.pathname.slice(1);
    if(/^(?:(?:www|m|music)\.)?youtube\.com$/.test(url.hostname)){
      id=url.pathname==='/watch'?url.searchParams.get('v'):url.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)\/?$/)?.[1];
    }
  }
  if(!id||!/^[-_\w]{11}$/.test(id))throw Error('Paste a YouTube video link or type a title.');
  // Never dispatch a user-supplied URL. Drop tracking and playlist parameters.
  return {action:'youtubePlay',videoId:id,query:'https://www.youtube.com/watch?v='+id,label:'Play YouTube video · '+id};
}
function webCommand(input){
  const s=input.replace(/^(?:can you |could you |please |hey relay |relay )+/i,'');
  if(/^(?:(?:search|find) (?:on )?(?:you ?tube|yt|google)(?: for)?|(?:you ?tube|yt|google) search(?: for)?|(?:search|find) for|play (?:on )?(?:you ?tube|yt))$/i.test(s)){
    throw Error('Add a search term or video title.');
  }
  const play=query=>youtubeLink(query)||{action:'youtubePlay',query,label:'Play on YouTube · '+query};
  const search=(engine,query)=>/^google$/i.test(engine)
    ?{action:'googleSearch',query,label:'Search Google · '+query}
    :{action:'youtubeSearch',query,label:'Search YouTube · '+query};
  let m=s.match(/^(?:search|find) (?:on )?(you ?tube|yt|google) (?:for )?(.+)$/i)
    ||s.match(/^(you ?tube|yt|google) search (?:for )?(.+)$/i);
  if(m)return search(m[1],m[2]);
  m=s.match(/^(?:search|find) (?:for )?(.+) (?:on|in) (you ?tube|yt|google)$/i);
  if(m)return search(m[2],m[1]);
  m=s.match(/^(?:(?:search|find) (?:the web )?(?:for )?|google )(.+)$/i);
  if(m)return search('google',m[1]);
  m=s.match(/^play (?:on )?(?:you ?tube|yt) (.+)$/i)
    ||s.match(/^play (.+) (?:on|in) (?:you ?tube|yt)(?: please| for me)?$/i)
    ||s.match(/^(?:you ?tube|यूट्यूब) (?:pe|par|पर) (.+) (?:chalao|चलाओ|play karo)$/i)
    ||s.match(/^play (.+)$/i);
  if(m)return play(m[1]);
  return youtubeLink(s.replace(/^open /i,''));
}
function parse(input){
  if(typeof input!=='string'||!input.trim()||input.length>240)throw Error('Enter a command up to 240 characters.');
  // Keep existing media controls such as "play music" and "play and mute".
  try{return controls(input)}catch(controlError){
    // Treat everything after a search or title as data, including "and", "&"
    // and commas. Keep case, punctuation and hyphens intact for video IDs.
    const text=input.trim().replace(/\s+/g,' ').replace(/[.!?।]+$/g,'');
    const single=webCommand(text);
    if(single)return [single];
    const separator=/\s*[,;&]+\s*(?:(?:and|then) )?| (?:and then|and|then|aur|phir|और|फिर) /ig;
    for(const match of text.matchAll(separator)){
      const web=webCommand(text.slice(match.index+match[0].length));
      if(!web)continue;
      const steps=controls(text.slice(0,match.index));
      if(steps.length>=5)throw Error('Send between one and five actions.');
      return [...steps,web];
    }
    throw controlError;
  }
}
if(typeof module==='object')module.exports={parse,apps};
else window.relayParse=parse;
})();
