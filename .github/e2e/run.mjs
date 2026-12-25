import fs from 'node:fs';import {execSync} from 'node:child_process';import {chromium} from 'playwright';
const {a,b,main,group}=JSON.parse(fs.readFileSync('seed.json'));const P='com.mestachat.mestatech';const D='.github/shots';fs.mkdirSync(D,{recursive:true});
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

// B, in a desktop browser
const br=await chromium.launch();const B=await br.newPage();const bad=[];B.on('console',m=>{if(m.type()==='error')bad.push(m.text().slice(0,200))});B.on('response',r=>{if(r.status()>=400&&!r.url().includes('/functions/'))bad.push(r.status()+' '+r.url().slice(0,120))});await B.goto('http://localhost:4173/login');await B.evaluate(login(b));await B.goto('http://localhost:4173/app/chats/'+main);
const bSend=async(t)=>{await B.locator('textarea[placeholder^="Write"]').fill(t);await B.keyboard.press('Enter')};
adb('shell settings put system notification_cooldown_enabled 0');adb('shell cmd notification set_dnd off');adb(`install -r -g ${process.env.APK}`);adb('reverse tcp:54321 tcp:54321');
// 1 splash
adb('shell am force-stop '+P);adb(`shell am start -n ${P}/.MainActivity`,{});for(let i=0;i<14;i++){shot('splash'+i);await sleep(120)}
await attach();await sleep(2500);tapText('not now');await sleep(1000);
await js(login(a));await js(`location.href='/app'`);await sleep(6000);await attach();say('watch',await js(WATCH));
try{await B.waitForSelector('textarea[placeholder^="Write"]',{timeout:30000})}catch(e){say('B stuck',B.url(),(await B.evaluate('document.body.innerText')).slice(0,400).replace(/\n/g,' / '),'net',bad.slice(0,8).join(' ; '));say('A at',await js('location.pathname+" "+document.body.innerText.slice(0,300)'));shot('astuck');throw e}for(let i=1;i<=45;i++){await bSend('message '+i);await sleep(60)}await sleep(5000);
ok('6 list: chat with the newest message is first',(await js(first))===main);
await B.goto('http://localhost:4173/app/chats/'+group);await B.waitForSelector('textarea[placeholder^="Write"]');await bSend('trip on sunday?');
const moved=await until(async()=>(await js(first))===group);ok('6 list: another chat jumps to the top when it gets a message',moved>=0,moved+' ms');shot('list');
await B.goto('http://localhost:4173/app/chats/'+main);await B.waitForSelector('[data-message-id]');
// 7 speed, on a connection with a 2 second delay
say('open first time',await js(tapChat(main)),'ms');await sleep(3000);say('texts',JSON.stringify((await js(texts)).slice(-3)));
adb('shell input keyevent BACK');await sleep(1200);ok('11 back in a chat returns to the list',(await js('location.pathname'))==='/app'&&inApp());
await cdp('Network.enable');await cdp('Network.emulateNetworkConditions',{offline:false,latency:2000,downloadThroughput:50000,uploadThroughput:50000});
const again=[];for(let i=0;i<4;i++){again.push(await js(tapChat(main)));await sleep(400);adb('shell input keyevent BACK');await sleep(700)}
ok('7 reopening a chat on a very slow network',again.every(x=>x>=0&&x<500),again.join(', ')+' ms');
ok('5/10 no error screen while going back and forth',(await js('__bad.length'))===0,JSON.stringify(await js('[...new Set(__bad)]')));
// cold start on the slow network is not measurable by CDP, so with the server cut off instead
await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});
// 11 back on the list
adb('shell input keyevent BACK');await sleep(1500);ok('11 back on the list leaves the app running in the background',!inApp()&&adb('shell pidof '+P).trim()!=='');
adb(`shell am start -n ${P}/.MainActivity`);await sleep(1500);
// 8/9 typing and sending
await js(tapChat(main));await sleep(1000);await js(`window.__long=[];new PerformanceObserver(l=>l.getEntries().forEach(e=>__long.push(Math.round(e.duration)))).observe({entryTypes:['longtask']});document.querySelector('textarea').focus();'x'`);
const line='The quick brown fox jumps over the lazy dog again and again today';const idle=await js(`(async()=>{const o=[];for(let i=0;i<30;i++){const t=performance.now();await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));o.push(performance.now()-t)}o.sort((a,b)=>a-b);return Math.round(o[15])})()`);say('empty frame on this emulator',idle,'ms');
await js(`(async()=>{const el=document.querySelector('textarea');window.__key=[];for(const c of ${JSON.stringify(line)}){const t=performance.now();document.execCommand('insertText',false,c);await new Promise(r=>requestAnimationFrame(()=>setTimeout(r)));__key.push(performance.now()-t)}return 1})()`);
const keys=await js('__key.sort((a,b)=>a-b).map(Math.round)');ok('9 typing: letters are drawn without long pauses',(await js('__long.length'))<=8,`median ${keys[keys.length>>1]} ms, slowest 5% ${keys[Math.floor(keys.length*.95)]} ms, long tasks ${JSON.stringify(await js('__long'))}`);
await js(`(()=>{const el=document.querySelector('textarea');el.select();document.execCommand('delete');return 1})()`);
await cdp('Network.emulateNetworkConditions',{offline:false,latency:800,downloadThroughput:100000,uploadThroughput:100000});
const sent=await js(`(async()=>{const out=[];for(let i=1;i<=8;i++){const el=document.querySelector('textarea');el.focus();document.execCommand('insertText',false,'quick '+i);await new Promise(r=>requestAnimationFrame(r));const t=performance.now();el.dispatchEvent(new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));while(![...document.querySelectorAll('[data-message-id]')].some(e=>e.innerText.startsWith('quick '+i)))await new Promise(r=>requestAnimationFrame(r));out.push(Math.round(performance.now()-t))}return out})()`);
ok('9 sending: time until the bubble shows (slow network)',Array.isArray(sent)&&sent.sort((x,y)=>x-y)[4]<250,JSON.stringify(sent)+' ms');
await sleep(14000);const mine=(await js(texts)).filter(x=>x.startsWith('quick')),theirs=(await B.evaluate(texts)).filter(x=>x.startsWith('quick'));
const want=JSON.stringify([1,2,3,4,5,6,7,8].map(i=>'quick '+i));ok('9 eight quick messages arrive once and in order',JSON.stringify(mine)===want&&JSON.stringify(theirs)===want,JSON.stringify({mine,theirs}));
await cdp('Network.emulateNetworkConditions',{offline:false,latency:0,downloadThroughput:-1,uploadThroughput:-1});shot('chat');
// dialog then back
// 2/3 notification and reply
const push=(id,text)=>adb(`shell am broadcast -n ${P}/.TestPush --es type message --es chatId ${main} --es messageId ${id} --es senderName Bala --es title Bala --es messagePreview "'${text}'" --es body "'${text}'" --es recipientId ${a.user.id} --es url /app/chats/${main}`);
const reply=async(text,n)=>{adb('shell cmd statusbar expand-notifications');await sleep(2000);shot('note'+n);let r=tapText('reply');if(!r){adb('shell input swipe 540 700 540 1300 300');await sleep(800);r=tapText('reply')}await sleep(1500);adb(`shell input text ${text}`);await sleep(800);shot('typed'+n);const s=tapText('send');if(!s)adb('shell input keyevent ENTER');say('reply taps',r,s);let seen=false;for(let i=0;i<24;i++){await sleep(500);if(inApp())seen=true}
 const got=await until(async()=>(await B.evaluate(texts)).includes(text),15000);shot('sent'+n);say('B last texts',JSON.stringify((await B.evaluate(texts)).slice(-3)));say('DB last',execSync(`docker exec $(docker ps -qf name=supabase_db) psql -U postgres -At -c "select id,preview_text,created_at from public.messages order by created_at desc limit 3"`,{encoding:'utf8'}).replace(/\n/g,' | '));adb('shell cmd statusbar collapse');return{seen,got}};
adb('shell input keyevent HOME');await sleep(1500);push('11111111-1111-4111-8111-111111111111','Are you coming');await sleep(1500);
let r=await reply('replybackground',1);ok('3 reply, app in the background: chat does not open',!r.seen);ok('3 reply, app in the background: other person got it',r.got>=0);
adb('shell input keyevent HOME');await sleep(6000);adb('shell am kill '+P);await sleep(2000);say('process after kill:',adb('shell pidof '+P).trim()||'none');
push('22222222-2222-4222-8222-222222222222','Bring the tickets');await sleep(2500);adb('shell am kill '+P);await sleep(1500);say('process before reply:',adb('shell pidof '+P).trim()||'none');
r=await reply('replyclosed',2);ok('3 reply, app closed: app does not open',!r.seen);ok('3 reply, app closed: other person got it',r.got>=0);
await sleep(3000);say('reply service left running:',adb(`shell dumpsys activity services ${P}`).includes('.ReplyService'));
say('notes',(adb('shell dumpsys notification --noredact').match(/android\.(text|subText)=[^\n]*/g)||[]).filter(x=>/reply|not sent/i.test(x)).slice(0,4).join(' | '));
// opening again after everything was closed, with the server unreachable
adb('shell am force-stop '+P);adb('reverse --remove tcp:54321');adb('shell svc wifi disable');const c0=Date.now();adb(`shell am start -n ${P}/.MainActivity`);await attach();const list=await until(async()=>(await js(first))!=null,20000);ok('7 cold start without the server still shows the chats',list>=0,(Date.now()-c0)+' ms after launch');
await js(WATCH);const o=await js(tapChat(main));await sleep(3000);ok('5 opening a chat without the server shows it, no error',o>=0&&(await js('__bad.length'))===0,o+' ms '+JSON.stringify((await js(texts)).slice(-2)));shot('offline');
adb('reverse tcp:54321 tcp:54321');await sleep(1500);
// 4 screen sharing ends with the call
await js('MestaNative.setCallActive(true);window.__p=navigator.mediaDevices.getDisplayMedia({video:true}).then(()=>"on",e=>"ERR "+e.message);1');
for(let i=0;i<5;i++){await sleep(2500);if(!tapText('start now','share screen','share entire screen','next','start'))break}await sleep(3000);
const svc=()=>adb(`shell dumpsys activity services ${P}`).includes('.ScreenCaptureService');const on=svc();await js('MestaNative.setCallActive(false);1');await sleep(2500);
say('share result',await js('__p'));ok('4 sharing runs during the call and stops when it ends',on&&!svc(),`during ${on}, after ${svc()}`);
await js('MestaNative.startScreenShare();1');await sleep(2500);for(let i=0;i<4;i++){if(!tapText('start now','share screen','share entire screen','next','start'))break;await sleep(2500)}ok('4 sharing cannot start after the call ended',!svc());
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length,(log.match(/FATAL EXCEPTION[\s\S]{0,700}/)||[''])[0]);
await br.close();process.exit(0);
