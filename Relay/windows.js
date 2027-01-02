'use strict';
const {spawn}=require('node:child_process');
const path=require('node:path');
const readline=require('node:readline');
const {browse}=require('./browser');
// This script is fixed. Only validated action IDs and integers travel over stdin.
const script=String.raw`
$ErrorActionPreference='Stop'
Add-Type -Path .\Windows.cs -ReferencedAssemblies System.Windows.Forms
[RelayWindows]::Media = {
 param([string]$action)
 try{
   Add-Type -AssemblyName System.Runtime.WindowsRuntime
   $manager=[Windows.Media.Control.GlobalSystemMediaTransportControlsSessionManager,Windows.Media.Control,ContentType=WindowsRuntime]
   $convert=[System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.IsGenericMethod -and $_.GetParameters().Length -eq 1 -and $_.GetParameters()[0].ParameterType.Name -like 'IAsyncOperation?1' } | Select-Object -First 1
   $task=$convert.MakeGenericMethod($manager).Invoke($null,@($manager::RequestAsync()))
   if(!$task.Wait(2500)){return $false}
   $session=$task.Result.GetCurrentSession()
   if(!$session){return $false}
   $op=if($action -eq 'pause'){$session.TryPauseAsync()}else{$session.TryPlayAsync()}
   $task=$convert.MakeGenericMethod([bool]).Invoke($null,@($op))
   return ($task.Wait(2500) -and $task.Result)
 } catch {return $false}
}
[RelayWindows]::Run()`;
module.exports=function windows(){
  const proc=spawn(path.join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe'),
   ['-NoLogo','-NoProfile','-NonInteractive','-Command',script],{cwd:__dirname,windowsHide:true,stdio:['pipe','pipe','inherit']});
  let active,dead=false;
  const fail=()=>{dead=true;if(active)active('ERR');};
  proc.once('error',fail); proc.once('exit',fail);proc.stdin.on('error',fail);
  readline.createInterface({input:proc.stdout}).on('line',line=>{if(active)active(line)});
  async function run(item,assertSession=()=>{}){
    const {action,value=0}=item;
    if(['youtubePlay','youtubeSearch','googleSearch'].includes(action)){
      const status=await run({action:'status'});
      assertSession();
      const actionResult=await browse(item,assertSession);
      return {...status,actionResult};
    }
    return new Promise((resolve,reject)=>{
      if(active||dead) return reject(Error('Windows helper unavailable. Restart Relay.'));
      const timer=setTimeout(()=>{fail();proc.kill()},12000);
      active=line=>{
        clearTimeout(timer);active=null;
        const [code,volume,muted,battery,charging]=line.split(' ');
        if(code!=='OK')return reject(Error(action.startsWith('slide')?'Bring your presentation or PDF to the front.':
          ['play','resume','pause'].includes(action)?'No controllable media session. Open a player first or use Play / pause.':'Windows could not complete this action.'));
        resolve({volume:+volume,muted:muted==='1',battery:+battery,charging:charging==='1'});
      };
      proc.stdin.write(action+' '+value+'\n');
    });
  }
  return {run,close:()=>proc.stdin.end()};
};
