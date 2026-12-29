using System;
using System.IO;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Windows.Forms;
using System.Collections.Generic;
[ComImport,Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Devices {}
[ComImport,Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Enumerator { void Skip(); void Default(int flow,int role,out Device d); }
[ComImport,Guid("D666063F-1587-4E43-81F1-B948E807363F"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Device { void Activate(ref Guid id,int ctx,IntPtr p,[MarshalAs(UnmanagedType.IUnknown)]out object o); }
[ComImport,Guid("5CDF2C82-841E-4546-9722-0CF74078229A"),InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
interface Volume {
 void A();void B();void C();void D();void Set(float level,ref Guid g);void F();void Get(out float level);
 void H();void I();void J();void K();void Mute([MarshalAs(UnmanagedType.Bool)]bool muted,ref Guid g);
 void Muted([MarshalAs(UnmanagedType.Bool)]out bool muted);
}
public static class RelayWindows {
 public static Func<string,bool> Media;
 [DllImport("user32.dll")] static extern void keybd_event(byte key,byte scan,uint flags,UIntPtr info);
 [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd,out uint id);
 static void Tap(byte key){keybd_event(key,0,1,UIntPtr.Zero);keybd_event(key,0,3,UIntPtr.Zero);}
 static void Open(string target) { Process.Start(new ProcessStartInfo(target){ UseShellExecute=true }); }
 static string Browser(string relative){
   foreach (string path in new[]{Environment.GetEnvironmentVariable("ProgramW6432"),Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86),Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData)}){
     if(!String.IsNullOrEmpty(path) && File.Exists(Path.Combine(path,relative))) return Path.Combine(path,relative);
   }
   throw new Exception("App unavailable");
 }
 static void Execute(string action) {
   string sys=Environment.SystemDirectory;
   switch(action) {
    case "chrome":Open(Browser(@"Google\Chrome\Application\chrome.exe"));break;
    case "edge":Open(Browser(@"Microsoft\Edge\Application\msedge.exe"));break;
    case "calculator":Open(Path.Combine(sys,"calc.exe"));break;
    case "notepad":Open(Path.Combine(sys,"notepad.exe"));break;
    case "taskmanager":Open(Path.Combine(sys,"Taskmgr.exe"));break;
    case "paint":Open(Path.Combine(sys,"mspaint.exe"));break;
    case "settings":Open("ms-settings:");break;
    case "explorer":Open(Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Windows),"explorer.exe"));break;
    case "downloads":Open("shell:Downloads");break;
    case "documents":Open(Environment.GetFolderPath(Environment.SpecialFolder.MyDocuments));break;
    case "pictures":Open(Environment.GetFolderPath(Environment.SpecialFolder.MyPictures));break;
    case "music":Open(Environment.GetFolderPath(Environment.SpecialFolder.MyMusic));break;
    case "youtube":Open("https://www.youtube.com/");break;
    case "gmail":Open("https://mail.google.com/");break;
    case "google":Open("https://www.google.com/");break;
    case "github":Open("https://github.com/");break;
    case "calendar":Open("https://calendar.google.com/");break;
    case "maps":Open("https://maps.google.com/");break;
    case "whatsapp":Open("https://web.whatsapp.com/");break;
    case "play": case "resume": case "pause":
      if(Media==null || !Media(action))throw new Exception("No media session");break;
    case "toggle":Tap(0xB3);break;
    case "stop":Tap(0xB2);break;
    case "next":Tap(0xB0);break;
    case "previous":Tap(0xB1);break;
    case "desktop":keybd_event(0x5B,0,1,UIntPtr.Zero);try{Tap(0x44);}finally{keybd_event(0x5B,0,3,UIntPtr.Zero);}break;
    case "slideNext":case "slideBack":
      uint id; GetWindowThreadProcessId(GetForegroundWindow(),out id);
      string name=Process.GetProcessById((int)id).ProcessName.ToLowerInvariant();
      if(!new[]{"powerpnt","soffice.bin","chrome","msedge","firefox","acrord32","acrobat"}.ContainsName(name)) throw new Exception("Focus slides");
      Tap((byte)(action=="slideNext"?0x22:0x21));break;
    case "status":case "volume":case "up":case "down":case "mute":case "unmute":break;
    default:throw new Exception("Unsupported action");
   }
 }
 static bool ContainsName(this string[] list,string value){return Array.IndexOf(list,value)>=0;}
 static string Audio(string action,int n){
   object e=new Devices(),o=null;Device d=null;
   try{
    ((Enumerator)e).Default(0,1,out d);
    Guid id=typeof(Volume).GUID,g=Guid.Empty;
    d.Activate(ref id,23,IntPtr.Zero,out o);
    Volume v=(Volume)o;
    float level;bool muted;v.Get(out level);
    if(action=="volume"||action=="up"||action=="down"){
     int target=action=="volume"?n:(int)Math.Round(level*100)+(action=="up"?n:-n);
     target=Math.Max(0,Math.Min(100,target));
     v.Set(target/100f,ref g);
     if(target>0)v.Mute(false,ref g);
    }
    if(action=="mute"||action=="unmute")v.Mute(action=="mute",ref g);
    v.Get(out level);v.Muted(out muted);
    return Math.Round(level*100)+" "+(muted?"1":"0");
   } finally {
    if(o!=null)Marshal.ReleaseComObject(o);
    if(d!=null)Marshal.ReleaseComObject(d);
    Marshal.ReleaseComObject(e);
   }
 }
 public static void Run(){
   string line;
   while((line=Console.ReadLine())!=null){
    try{
     string[] parts=line.Split(' '); string a=parts[0];
     int n=parts.Length==2?Int32.Parse(parts[1]):0;
     Execute(a);
     string audio;
     try{audio=Audio(a,n);}catch{if(Array.IndexOf(new[]{"volume","up","down","mute","unmute"},a)>=0)throw;audio="-1 0";}
     PowerStatus p=SystemInformation.PowerStatus;
     int b=p.BatteryLifePercent>1?-1:(int)Math.Round(p.BatteryLifePercent*100);
     Console.WriteLine("OK "+audio+" "+b+" "+(p.PowerLineStatus==PowerLineStatus.Online?1:0));
    } catch {Console.WriteLine("ERR");}
   }
 }
}
