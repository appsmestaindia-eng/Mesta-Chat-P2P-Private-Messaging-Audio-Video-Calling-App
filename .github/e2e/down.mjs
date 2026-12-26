import fs from 'node:fs';import {execSync} from 'node:child_process';import {chromium} from 'playwright';
const {a,b,main,group,ours}=JSON.parse(fs.readFileSync('seed.json'));const P='com.mestachat.mestatech';const D='.github/shots';fs.mkdirSync(D,{recursive:true});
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
const btn=(t)=>`(()=>{const el=[...document.querySelectorAll('button,a')].find(e=>(e.getAttribute('aria-label')||e.innerText).trim()===${JSON.stringify(t)}&&!e.disabled);if(!el)return false;el.click();return true})()`;
const has=(t)=>`!![...document.querySelectorAll('button')].find(e=>(e.getAttribute('aria-label')||e.innerText).trim()===${JSON.stringify(t)})`;
const go=(p)=>js(`history.pushState(null,'',${JSON.stringify(p)});dispatchEvent(new PopStateEvent('popstate'));1`);
const ui=()=>{adb('shell uiautomator dump /sdcard/u.xml');return adb('exec-out cat /sdcard/u.xml')};
const br=await chromium.launchPersistentContext('/tmp/bprofile',{args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'],permissions:['microphone','camera']});
let B=await br.newPage();const ws2=[];const T0=Date.now();B.on('websocket',s=>{ws2.push([Date.now()-T0,'OPEN']);s.on('close',()=>ws2.push([Date.now()-T0,'CLOSE']));for(const d of ['framesent','framereceived'])s.on(d,f=>{const t=String(f.payload);if(t.includes('incoming-calls'))ws2.push([Date.now()-T0,d.slice(5,9),t.replace(/eyJ[\w.-]+/g,'JWT').slice(0,330)])})});
// ---- 4 the same username and password on the website and in the app
await B.goto('http://localhost:4173/login');await B.evaluate(`localStorage.setItem('mesta:onboarded:${b.user.id}','1')`);
const webLogin=async(p,u)=>{await p.fill('#username',u);await p.fill('#password','Test-pass-123');await p.click('button[type=submit]');await p.waitForURL('**/app**',{timeout:40000})};
await webLogin(B,'bala');ok('4 website: username and password sign in',true);
const w=await (await br.browser?.()?.newContext?.()??await chromium.launch().then(x=>x.newContext())).newPage();await w.goto('http://localhost:4173/login');await w.evaluate(`localStorage.setItem('mesta:onboarded:${a.user.id}','1')`);
let r1=true;try{await webLogin(w,'asha')}catch{r1=false}
await B.goto('http://localhost:4173/app/chats/'+main);await w.goto('http://localhost:4173/app/chats/'+main);await w.waitForSelector('textarea[placeholder^="Write"]',{timeout:40000});await w.waitForTimeout(12000);await w.locator('textarea[placeholder^="Write"]').fill('written on the website');await w.keyboard.press('Enter');
ok('4 website to website message',await until(async()=>(await B.evaluate(texts)).includes('written on the website'),40000)>=0);await w.waitForTimeout(3000);const webUser=await w.evaluate(`JSON.parse(localStorage.getItem('sb-localhost-auth-token')||'null')?.user?.id`);await w.context().close();
adb('shell settings put system notification_cooldown_enabled 0');adb(`install -r -g ${process.env.APK}`);adb('reverse tcp:54321 tcp:54321');adb(`shell am start -n ${P}/.MainActivity`);
await attach();await sleep(3000);tapText('not now');await sleep(1000);await js(`localStorage.setItem('mesta:onboarded:${a.user.id}','1');localStorage.setItem('sb-oldproject-auth-token',JSON.stringify({user:{id:'00000000-0000-0000-0000-000000000000'}}));location.href='/login'`);await sleep(4000);await attach();
await until(()=>js(`!!document.getElementById('password')`),30000);await sleep(1500);for(let k=0;k<4;k++){for(const [id,v] of [['username','asha'],['password','Test-pass-123']]){if(await js(`document.getElementById('${id}').value`)===v)continue;await js(`document.getElementById('${id}').focus();document.getElementById('${id}').select()`);await cdp('Input.insertText',{text:v})}await sleep(500);if(await js(`document.getElementById('username').value==='asha'&&document.getElementById('password').value.length===13`))break;await sleep(1500)}
await js(`document.querySelector('button[type=submit]')?.click()`);const inn=await until(async()=>(await js('location.pathname'))==='/app',40000);
const appUser=await js(`JSON.parse(localStorage.getItem('sb-localhost-auth-token')||'null')?.user?.id`);
ok('4 the same credentials open the same account on website and app',r1&&inn>=0&&webUser===a.user.id&&appUser===webUser,`website ${r1}, app ${inn} ms`);if(inn<0){shot('login');say(await js('document.body.innerText.slice(0,300)'))}

await until(async()=>(await js(`!!document.querySelector('a[href="/app/chats/${main}"]')`)),20000);await js(tapChat(main).replace("const f=()=>document.querySelector('[data-message-id]')?","const f=()=>document.querySelector('textarea')?"));
{const t=await until(async()=>(await js(texts)||[]).includes('written on the website'),60000);ok('4 the app shows what this account wrote on the website',t>=0,t+' ms after opening, texts '+JSON.stringify(await js(texts)))}
await B.locator('textarea[placeholder^="Write"]').fill('from the website');await B.keyboard.press('Enter');
ok('4 a message from the website arrives in the app',await until(async()=>(await js(texts)||[]).includes('from the website'),30000)>=0);
const all=()=>B.evaluate(texts);const media=()=>B.evaluate(`[...document.querySelectorAll('[data-message-id]')].slice(-1).map(e=>({img:[...e.querySelectorAll('img')].some(i=>i.naturalWidth>100),text:e.innerText.replace(/\\n/g,' / ')}))[0]`);
const count=()=>+PSQL('select count(*) from public.messages');
const sendTo=async(n)=>{if(await until(async()=>(await js(`location.pathname`))==='/app/share',15000)<0)return 'no share screen '+await js('location.pathname');
 if(await until(async()=>await js(`(()=>{const e=[...document.querySelectorAll('button[aria-pressed]')].find(e=>/Bala/.test(e.innerText));if(!e)return false;if(e.getAttribute('aria-pressed')!=='true')e.click();return true})()`),15000)<0)return 'no contact';
 await sleep(1200);shot('share_'+n);const page=await js('document.body.innerText.replace(/\\n+/g," / ").slice(0,260)');const c=count();if(await until(()=>js(btn('Send')),5000)<0)return 'send disabled: '+page;
 if(await until(async()=>count()>c,30000)<0)return 'not sent: '+page;await sleep(4500);return 'sent'};
// ---- downloads
import crypto from 'node:crypto';
const F='.github/e2e/files/';const sha=(b)=>crypto.createHash('sha256').update(b).digest('hex');
const pull=(p)=>{try{return execSync(`adb exec-out "cat '${p}'"`,{maxBuffer:9e7})}catch{return Buffer.alloc(0)}};const list=(d)=>adb(`shell "ls '/sdcard/${d}/Mesta Chat' 2>/dev/null"`).split('\n').map(x=>x.trim()).filter(x=>x&&!x.startsWith('.'));
await B.goto('http://localhost:4173/app/chats/'+main);await B.waitForSelector('textarea',{timeout:40000});await sleep(5000);await go('/app/chats/'+main);await sleep(3000);
const names=['holiday.jpg','beach clip.mp4','song.mp3','invoice 12.pdf'];
await B.locator('input[type=file][multiple]').first().setInputFiles(names.map(n=>F+n));ok('12 files sent',await until(()=>B.evaluate(`document.body.innerText.includes('4 files sent')`),60000)>=0);await sleep(5000);
await js(`window.__p=[];new MutationObserver(()=>{for(const m of document.body.innerText.matchAll(/(Saving|Downloading) \\d+%|Decrypting…/g))if(__p[__p.length-1]!==m[0])__p.push(m[0])}).observe(document.body,{childList:true,subtree:true,characterData:true});1`);
const tap=(t,n=0)=>js(`(()=>{const e=[...document.querySelectorAll('button')].filter(e=>e.innerText.trim().split('\\n')[0]===${JSON.stringify(t)});const x=e[e.length-1-${n}];if(!x)return false;x.scrollIntoView({block:'center'});x.click();return true})()`);
const toastText=()=>js(`[...document.querySelectorAll('[data-sonner-toast]')].map(e=>e.innerText).join('|')`);
const done=()=>/Download complete/.test(adb('shell dumpsys notification --noredact'));
const check=async(what,name,dir,pressIt)=>{adb('shell service call notification 1');await js('window.__p=[];1');const pressed=await pressIt();const t=await until(async()=>/Saved to/.test(await toastText()||''),30000);const say1=await toastText();shot('saved_'+what);await sleep(1200);const f=list(dir);const b=pull(`/sdcard/${dir}/Mesta Chat/${name}`);ok(`12 ${what}: saved, complete, and announced`,pressed&&t>=0&&say1.includes(`Saved to ${dir}/Mesta Chat`)&&sha(b)===sha(fs.readFileSync(F+name))&&done(),JSON.stringify({f,bytes:b.length,toast:say1,steps:await js('__p')}));await sleep(4500)};
ok('12 photo opens',await tap('Tap to load photo')&&await until(()=>js(has('Download')),20000)>=0);await sleep(1500);await check('photo','holiday.jpg','Pictures',()=>js(btn('Download')));
await tap('Close');await js(`document.querySelector('[role=dialog] button[aria-label="Close"]')?.click()`);await sleep(1000);
await js('window.__p=[];1');await tap('Tap to load video');ok('12 video loads, with a download button',await until(()=>js(`!!document.querySelector('video')`),30000)>=0,JSON.stringify(await js('__p')));await sleep(1500);shot('video');await check('video','beach clip.mp4','Movies',()=>tap('Download'));
await tap('Tap to load voice message');ok('12 audio loads, with a download button',await until(()=>js(`!!document.querySelector('audio')`),30000)>=0);await sleep(1500);shot('audio');await check('audio','song.mp3','Music',()=>tap('Download'));
await js(`(()=>{const e=[...document.querySelectorAll('button')].filter(e=>e.innerText.includes('invoice 12.pdf'));e[e.length-1]?.click()})()`);await sleep(5000);await check('document','invoice 12.pdf','Download',()=>js(`(()=>{const e=[...document.querySelectorAll('button')].filter(e=>e.innerText.trim()==='invoice 12.pdf');e[e.length-1]?.click();return e.length>0})()`));
{await tap('Download');await sleep(4000);ok('12 the same file twice: both are kept',list('Music').length===2,list('Music').join(' | '))}
{adb('shell cmd statusbar expand-notifications');await sleep(1800);shot('shade');const x=ui();const m=/text="Download complete"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(x);if(m)adb(`shell input tap ${(+m[1]+ +m[3])>>1} ${(+m[2]+ +m[4])>>1}`);await sleep(4000);shot('opened');ok('12 a tap on the notification opens the file',!!m&&!inApp(),top().slice(0,140));adb(`shell am start -n ${P}/.MainActivity`);await sleep(2500)}
{const r=await js(`(()=>{const b=MestaNative;const t=b.beginDownload('half.jpg','image/jpeg',100);b.appendDownloadChunk(t,btoa('abc'));const a=b.finishDownload(t);const t2=b.beginDownload('stopped.jpg','image/jpeg',100);b.appendDownloadChunk(t2,btoa('abc'));b.abortDownload(t2);const t3=b.beginDownload('../../evil/नमस्ते.webm','audio/webm;codecs=opus',3);b.appendDownloadChunk(t3,btoa('abc'));return JSON.stringify([a,b.appendDownloadChunk('x',''),b.finishDownload(t3)])})()`);await sleep(1500);ok('12 an unfinished file leaves nothing behind',/error:/.test(r)&&!list('Pictures').some(f=>/half|stopped/.test(f)),r+' '+list('Pictures').join(' | ')+' || '+list('Music').join(' | ')+' || '+list('Download').join(' | '))}
say('crashes',(adb('logcat -d').match(/FATAL EXCEPTION/g)||[]).length);process.exit(0);
