'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
const videoId=/^[A-Za-z0-9_-]{11}$/;

// Read only the normal video results. Ignore sponsored placements, playlists,
// sidebars and suggested channels. Never evaluate JavaScript from the page.
function firstVideo(html){
  const start=html.match(/\bvar ytInitialData\s*=\s*/);
  if(!start)return;
  const offset=start.index+start[0].length,end=html.indexOf('</script>',offset);
  if(end<0)return;
  const data=JSON.parse(html.slice(offset,end).trim().replace(/;$/,''));
  const sections=data.contents?.twoColumnSearchResultsRenderer?.primaryContents?.sectionListRenderer?.contents;
  for(const section of sections||[]){
    for(const {videoRenderer:video} of section.itemSectionRenderer?.contents||[]){
      if(!video||!videoId.test(video.videoId)||video.upcomingEventData||video.isPlayable===false)continue;
      const title=video.title?.runs?.map(run=>run.text).join('')||video.title?.simpleText||'';
      return {id:video.videoId,title:title.replace(/[\p{Cc}\p{Cf}]/gu,' ').trim().slice(0,96)};
    }
  }
}

async function lookup(url,request){
  // Bounded, unauthenticated metadata lookup. Consent pages, network errors
  // and changes to YouTube's result layout fall back to a normal search.
  const response=await request(url,{redirect:'error',credentials:'omit',signal:AbortSignal.timeout(6500)});
  if(!response.ok||!response.headers.get('content-type')?.startsWith('text/html')){
    await response.body?.cancel();
    return;
  }
  const chunks=[];
  let bytes=0;
  for await(const chunk of response.body){
    bytes+=chunk.length;
    if(bytes>4*1024*1024)return;
    chunks.push(chunk);
  }
  return firstVideo(Buffer.concat(chunks).toString('utf8'));
}

async function destination({action,query,videoId:id},request=fetch){
  if(typeof query!=='string'||!query.trim()||query.length>240)throw Error('Enter a search or video title.');
  const params=new URLSearchParams();
  if(action==='googleSearch'){
    params.set('q',query);
    return {url:'https://www.google.com/search?'+params,result:'Opened Google results for “'+query+'”'};
  }
  if(action!=='youtubeSearch'&&action!=='youtubePlay')throw Error('Unsupported browser action.');
  params.set('search_query',query);
  const url='https://www.youtube.com/results?'+params;
  if(action==='youtubeSearch')return {url,result:'Opened YouTube results for “'+query+'”'};

  let title;
  if(id===undefined){
    let video;
    try{video=await lookup(url,request)}catch{}
    if(!video)return {url,result:'No automatic match. Opened YouTube results for “'+query+'” instead.'};
    ({id,title}=video);
  }
  if(typeof id!=='string'||!videoId.test(id))throw Error('Invalid YouTube video.');
  return {url:'https://www.youtube.com/watch?v='+id+'&autoplay=1',
    result:'Opened on YouTube · '+(title||id)};
}

function openBrowser(url){
  return new Promise((resolve,reject)=>{
    // Use the Windows URL association with one fixed-origin URL argument.
    // No cmd.exe, PowerShell interpolation or remote command lines.
    const child=spawn(path.join(process.env.SystemRoot,'explorer.exe'),[url],{windowsHide:true,stdio:'ignore',shell:false});
    child.once('error',()=>reject(Error('Windows could not open the default browser.')));
    child.once('spawn',()=>{child.unref();resolve()});
  });
}

async function browse(item,assertSession,open=openBrowser,request=fetch){
  const {url,result}=await destination(item,request);
  // Lookup can take several seconds. A disconnect cancels pending launches.
  assertSession();
  await open(url);
  return result;
}
module.exports={browse,destination};
