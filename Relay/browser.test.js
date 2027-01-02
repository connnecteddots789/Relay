'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parse}=require('./commands');
const {destination,browse}=require('./browser');

const id='Az_B-45eT7g';
const watch='https://www.youtube.com/watch?v='+id;
const matches={contents:{twoColumnSearchResultsRenderer:{primaryContents:{sectionListRenderer:{contents:[
  {itemSectionRenderer:{contents:[
    {adSlotRenderer:{videoRenderer:{videoId:'ignored1234'}}},
    {videoRenderer:{videoId:'unsafe&url='}},
    {videoRenderer:{videoId:'upcoming123',upcomingEventData:{}}},
    {videoRenderer:{videoId:id,title:{runs:[{text:'NASA '},{text:'Webb'}]}}},
    {videoRenderer:{videoId:'another1234'}}
  ]}}
]}}}}};
const page=body=>new Response(body,{headers:{'content-type':'text/html; charset=utf-8'}});
const fixture=()=>page('<script>var ytInitialData = '+JSON.stringify(matches)+';</script>');

test('Title playback is distinct from media controls and supports voice phrases',()=>{
  for(const phrase of ['Play NASA Webb on YouTube','play NASA Webb','Hey Relay play NASA Webb on You Tube.',
    'play on YouTube NASA Webb','YouTube pe NASA Webb chalao','यूट्यूब पर NASA Webb चलाओ']){
    const [item]=parse(phrase);
    assert.equal(item.action,'youtubePlay');
    assert.equal(item.query,'NASA Webb');
  }
  assert.equal(parse('play music')[0].action,'play');
  assert.equal(parse('play on YouTube music')[0].query,'music');
  assert.equal(parse('play pause')[0].action,'toggle');
  assert.equal(parse('Google Maps')[0].action,'maps');
  assert.deepEqual(parse('play at volume 30').map(a=>a.action),['volume','play']);
  assert.deepEqual(parse('set volume to 25 and play NASA on YouTube').map(a=>a.action),['volume','youtubePlay']);
  assert.throws(()=>parse('mute and mute and mute and mute and mute and play NASA'));
  for(const input of ['play on YouTube','search Google for','search YouTube'])assert.throws(()=>parse(input));
});

test('A search consumes the rest of the instruction and encodes a single query parameter',async()=>{
  const query='C++ and C#, & mute; open Chrome &url=https://other.example/ हिंदी';
  for(const [prefix,action,base,key] of [
    ['Search YouTube for','youtubeSearch','https://www.youtube.com/results','search_query'],
    ['search Google for','googleSearch','https://www.google.com/search','q'],
    ['Google','googleSearch','https://www.google.com/search','q'],
    ['Search the web for','googleSearch','https://www.google.com/search','q']
  ]){
    const actions=parse(prefix+' '+query);
    assert.equal(actions.length,1);
    assert.equal(actions[0].action,action);
    const target=new URL((await destination(actions[0])).url);
    assert.equal(target.origin+target.pathname,base);
    assert.deepEqual([...target.searchParams],[[key,query]]);
  }
  assert.equal(parse('play on YouTube '+query)[0].query,query);
  assert.equal(parse('search for Sun and Moon on YouTube')[0].query,'Sun and Moon');
});

test('Shared video links keep the exact ID and discard every other parameter',async()=>{
  for(const link of [watch+'&t=12&list=test','youtu.be/'+id+'?si=tag','play https://m.youtube.com/shorts/'+id,
    'open https://youtube.com/live/'+id,'play on YouTube https://youtu.be/'+id]){
    const [item]=parse(link);
    assert.equal(item.videoId,id);
    assert.equal(item.query,watch);
    const target=await destination(item,()=>assert.fail('Links need no lookup'));
    assert.equal(target.url,watch+'&autoplay=1');
  }
  for(const link of ['https://youtube.com.evil.example/watch?v='+id,'https://youtu.be/'+id+'/other',
    'https://other.example@youtube.com/watch?v='+id,'https://youtube.com/redirect?q=test','file:///calc.exe',
    'javascript:alert(1)','https://youtu.be/short','https://youtu.be:8000/'+id]){
    assert.throws(()=>parse('play '+link));
  }
  await assert.rejects(destination({action:'youtubePlay',query:'x',videoId:id+'&extra'}));
});

test('Auto-play takes the first ordinary match and requests playback on the canonical watch page',async()=>{
  const opened=[];
  const result=await browse(parse('play NASA Webb')[0],()=>{},url=>opened.push(url),(url,options)=>{
    assert.equal(url,'https://www.youtube.com/results?search_query=NASA+Webb');
    assert.equal(options.redirect,'error');
    assert.equal(options.credentials,'omit');
    return fixture();
  });
  assert.deepEqual(opened,[watch+'&autoplay=1']);
  assert.match(result,/NASA Webb/);
});

test('No usable results opens search only and reports the fallback',async()=>{
  for(const fetcher of [()=>{throw Error('offline')},()=>page('<html></html>'),()=>new Response(null,{status:403}),
    ()=>page('<script>var ytInitialData = invalid;</script>'),()=>page('x'.repeat(4194305))]){
    const result=await destination(parse('play NASA Webb')[0],fetcher);
    assert.equal(result.url,'https://www.youtube.com/results?search_query=NASA+Webb');
    assert.match(result.result,/No automatic match/);
  }
});

test('Revoking a session during a lookup cancels browser dispatch',async()=>{
  let valid=true;
  await assert.rejects(browse(parse('play NASA Webb')[0],
    ()=>{if(!valid)throw Error('Session ended.')},
    ()=>assert.fail('No launch after revocation'),
    ()=>{valid=false;return fixture()}),/Session ended/);
});
