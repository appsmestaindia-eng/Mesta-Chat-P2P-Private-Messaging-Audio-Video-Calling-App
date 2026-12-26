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
adb(`install -r -g ${process.env.APK}`);adb(`shell am start -n ${P}/.MainActivity`);await sleep(9000);adb('shell input keyevent HOME');await sleep(1000);
const call=(id)=>adb(`shell am broadcast -n ${P}/.TestPush --es type call --es category audio_calls --es callId ${id} --es chatId c1 --es title Bala --es callerName Bala --es body "'Incoming voice call'" --es callType audio`);
adb(`shell am broadcast -n ${P}/.TestPush --es type message --es chatId c1 --es messageId m1 --es senderName Bala --es title Bala --es messagePreview "'hello there'" --es body hello --es url /app`);await sleep(1500);shot('headsup');let u=ui();
adb('shell service call statusbar 1');await sleep(2500);u+=ui();if(!/mark as read/i.test(u)){adb('shell input swipe 540 700 540 1300 300');await sleep(1200);u+=ui()}shot('shade');
ok('5 Android 8.1: Reply, Mark as read and Mute are shown',/"reply"/i.test(u)&&/"mark as read"/i.test(u)&&/"mute"/i.test(u));const mt=tapText('mute');await sleep(3500);shot('muted');say('tapped',mt);{const d=adb('shell dumpsys notification');const live=d.slice(d.indexOf('Notification List'),d.indexOf('mSoundNotificationKey'));ok('5 Android 8.1: Mute closes the notification',!!mt&&live.length>20&&!live.includes('chat:c1'),live.slice(0,200).replace(/\n/g,' '))};adb('shell service call statusbar 2');
for(const i of [1,2,3])adb(`shell am broadcast -n ${P}/.TestPush --es type missed_call --es callId z${i} --es chatId c1 --es callerName Bala --es callType audio`);await sleep(1500);adb('shell service call statusbar 1');await sleep(2000);ok('9 Android 8.1: 3 missed calls',/You got 3 missed voice calls from Bala/.test(ui()));shot('missed');adb('shell service call statusbar 2');await sleep(800);adb('shell locksettings set-pin 1234');adb('shell input keyevent SLEEP');await sleep(3500);call('k1');await sleep(5000);shot('ring');u=ui();ok('6 Android 8.1: logo on the call screen over the lock',/IncomingCallActivity/.test(top())&&/content-desc="Mesta Chat"/.test(u),top());
const t=tapText('accept');await sleep(3000);shot('unlock');say('after accept',top(),(ui().match(/text="[^"]+"/g)||[]).join(' ').slice(0,300));const before=/MainActivity/.test(top());adb('shell input text 1234');await sleep(500);adb('shell input keyevent ENTER');await sleep(5000);shot('after');
ok('7 Android 8.1: Accept asks for the PIN, then the app opens',!!t&&!before&&/MainActivity/.test(top()),top());
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length,(log.match(/FATAL EXCEPTION[\s\S]{0,700}/)||[''])[0]);process.exit(0);
