import fs from 'node:fs';import {execSync} from 'node:child_process';import {chromium} from 'playwright';
const P='com.mestachat.mestatech';const D='.github/shots';fs.mkdirSync(D,{recursive:true});
const sleep=(ms)=>new Promise(r=>setTimeout(r,ms));
const adb=(c,o={})=>{try{return execSync('adb '+c,{encoding:'utf8',stdio:['ignore','pipe','pipe'],maxBuffer:5e7,...o})}catch(e){return (e.stdout||'')+(e.stderr||'')}};
const shot=(n)=>{fs.writeFileSync(`${D}/${n}.png`,execSync('adb exec-out screencap -p',{maxBuffer:5e7}))};
const say=(...x)=>console.log('T',...x);const ok=(n,c,d='')=>console.log(c?'PASS':'FAIL',n,d);
const top=()=>(/(?:topResumedActivity|mResumedActivity)[^\n]*/.exec(adb('shell dumpsys activity activities'))||[''])[0];
const inApp=()=>top().includes(P+'/');
let ws,seq=0,wait=new Map();
async function attach(){for(let i=0;i<40;i++){const pid=adb(`shell pidof ${P}`).trim().split(' ')[0];if(pid){adb(`forward tcp:9222 localabstract:webview_devtools_remote_${pid}`);
 try{const l=await(await fetch('http://127.0.0.1:9222/json')).json();const p=l.find(t=>t.type==='page'&&!t.url.includes('reply.html')&&t.url.startsWith('https'));if(p){ws=new WebSocket(p.webSocketDebuggerUrl);await new Promise((r,n)=>{ws.onopen=r;ws.onerror=n});ws.onmessage=e=>{const m=JSON.parse(e.data);wait.get(m.id)?.(m);wait.delete(m.id)};return}}catch{}}await sleep(500)}throw new Error('no page')}
const cdp=(method,params={})=>new Promise((r)=>{const id=++seq;wait.set(id,r);ws.send(JSON.stringify({id,method,params}));setTimeout(()=>{if(wait.delete(id))r({timeout:true})},25000)});
const js=async(e)=>{const m=await cdp('Runtime.evaluate',{expression:e,awaitPromise:true,returnByValue:true,userGesture:true});return m.result?.exceptionDetails?'ERR '+JSON.stringify(m.result.exceptionDetails.exception?.description).slice(0,200):m.result?.result?.value};
const until=async(f,ms=15000)=>{const t=Date.now();while(Date.now()-t<ms){if(await f())return Date.now()-t;await sleep(100)}return -1};
const login=(s)=>`localStorage.setItem('sb-localhost-auth-token',${JSON.stringify(JSON.stringify(s))});localStorage.setItem('mesta:onboarded:${s.user.id}','1');'in'`;
// records any error screen or skeleton that appears, even for one frame
const WATCH=`(()=>{window.__bad=[];window.__skel=0;const look=()=>{const t=document.body.innerText;const m=/(Conversations? unavailable|no longer available|This chat is not available)/.exec(t);if(m)__bad.push(m[1]);};new MutationObserver(look).observe(document.body,{childList:true,subtree:true,characterData:true});return 'watching'})()`;
const first=`document.querySelector('ul li a[href^="/app/chats/"]')?.getAttribute('href')?.split('/').pop()`;
const tapChat=(id)=>`(()=>{const el=document.querySelector('a[href="/app/chats/${id}"]');const t=performance.now();el.click();return new Promise(r=>{const f=()=>document.querySelector('[data-message-id]')?r(Math.round(performance.now()-t)):requestAnimationFrame(f);f()})})()`;
const texts=`[...document.querySelectorAll('[data-message-id]')].map(e=>e.innerText.split('\\n')[0])`;
const tapText=(...want)=>{adb('shell uiautomator dump /sdcard/u.xml');const x=adb('exec-out cat /sdcard/u.xml');for(const w of want)for(const m of x.matchAll(/<node [^>]*?text="([^"]*)"[^>]*?content-desc="([^"]*)"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/g))if(m[1].toLowerCase()===w||m[2].toLowerCase()===w){adb(`shell input tap ${(+m[3]+ +m[5])>>1} ${(+m[4]+ +m[6])>>1}`);return w}return null};


const PSQL=(q)=>execSync(`docker exec $(docker ps -qf name=supabase_db) psql -U postgres -At -c "${q}"`,{encoding:'utf8'}).trim();
process.on('unhandledRejection',e=>{console.log('FAIL script',String(e.stack||e).slice(0,500));process.exit(1)});

const ui=()=>{adb('shell uiautomator dump /sdcard/u.xml');return adb('exec-out cat /sdcard/u.xml')};
adb(`install -r -g ${process.env.APK}`);adb(`shell pm revoke ${P} android.permission.WRITE_EXTERNAL_STORAGE`);adb(`shell am start -n ${P}/.MainActivity`);await sleep(9000);await attach();await sleep(2000);
const ls=(d)=>adb(`shell "ls -l '/sdcard/${d}/Mesta Chat' 2>/dev/null"`).trim();
say('allowed before',await js('MestaNative.downloadAllowed()'),'begin',await js(`MestaNative.beginDownload('a.jpg','image/jpeg',3)`));
await js(`window.__a=0;window.addEventListener('mesta:storage-answer',function(){window.__a++});MestaNative.askDownloadPermission();1`);await sleep(2500);shot('ask');const d1=tapText('deny');await sleep(1500);ok('12 Android 8.1: refusing is reported',!!d1&&await js('window.__a')===1&&!(await js('MestaNative.downloadAllowed()')));
await js(`MestaNative.askDownloadPermission();1`);await sleep(2500);const al=tapText('allow');await sleep(1500);ok('12 Android 8.1: asks for storage and gets it',!!al&&await js('window.__a')===2&&await js('MestaNative.downloadAllowed()'));
const put=(n,m)=>js(`(function(){var b=MestaNative,d='x'.repeat(300000),t=b.beginDownload('${n}','${m}',600000);b.appendDownloadChunk(t,btoa(d));b.appendDownloadChunk(t,btoa(d));return b.finishDownload(t)})()`);
for(const [n,m,d] of [['photo-1.jpg','image/jpeg','Pictures'],['clip.mp4','video/mp4','Movies'],['song.mp3','audio/mpeg','Music'],['bill.pdf','application/pdf','Download']]){const r=await put(n,m);await sleep(1500);ok('12 Android 8.1: '+n,r===d+'/Mesta Chat'&&/600000/.test(ls(d)),r+' '+ls(d))}
await put('photo-1.jpg','image/jpeg');await sleep(2000);ok('12 Android 8.1: same name twice',/photo-1 \(1\)\.jpg/.test(ls('Pictures')),ls('Pictures'));ok('12 Android 8.1: in the gallery',/Mesta Chat/.test(adb('shell content query --uri content://media/external/images/media --projection _data')));
adb('shell service call statusbar 1');await sleep(2000);shot('done');ok('12 Android 8.1: Download complete is shown',/Download complete/.test(adb('shell dumpsys notification --noredact')));say('crashes',(adb('logcat -d').match(/FATAL EXCEPTION/g)||[]).length);process.exit(0);
