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
const B=await br.newPage();const ws2=[];const T0=Date.now();B.on('websocket',s=>{ws2.push([Date.now()-T0,'OPEN']);s.on('close',()=>ws2.push([Date.now()-T0,'CLOSE']));for(const d of ['framesent','framereceived'])s.on(d,f=>{const t=String(f.payload);if(t.includes('incoming-calls'))ws2.push([Date.now()-T0,d.slice(5,9),t.replace(/eyJ[\w.-]+/g,'JWT').slice(0,330)])})});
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
// ---- 3 real calls between the phone and the website
await go('/app');await sleep(1500);
const svc=()=>adb(`shell dumpsys activity services ${P}`).includes('.ScreenCaptureService');const proj=()=>!/^\s*null|mMediaProjection=null/m.test(adb('shell dumpsys media_projection'))&&adb('shell dumpsys media_projection').includes(P);
const call=async(n)=>{await go('/app/chats/'+main);await until(()=>js(has('Start voice call')),10000);await sleep(800);await js(btn('Start voice call'));
 try{await B.locator('button[aria-label="Accept"]').click({timeout:25000})}catch(e){shot('nocall'+n);await B.screenshot({path:`${D}/web_nocall${n}.png`});say('B error',String(e).replace(/\n/g,' / ').slice(0,1500));say('B buttons',await B.evaluate(`[...document.querySelectorAll('button')].slice(-12).map(b=>b.ariaLabel||b.innerText).join('|')`));say('call text',await js('document.body.innerText.slice(0,300)'));return false}
 if(await until(()=>js(has('Share screen')),30000)<0){shot('nocall'+n);say('not connected',await js('document.body.innerText.slice(0,300)'));return false}
 await sleep(1500);await js(btn('Share screen'));for(let i=0;i<6;i++){await sleep(2200);if(svc()&&!/systemui/.test(top()))break;tapText('start now','share screen','share entire screen','next','start')}
 const on=await until(()=>js(has('Stop sharing screen')),8000)>=0;await sleep(3000);
 const seen=await B.evaluate(`[...document.querySelectorAll('video')].map(v=>v.videoWidth+'x'+v.videoHeight+(v.paused?' paused':'')).join()`);say(n,'service',svc(),'button',on,'website shows video',seen);await B.screenshot({path:`${D}/web_${n}.png`});shot('call_'+n);return on&&svc()};
const gone=async()=>{const t=await until(async()=>!svc(),20000);const s=await until(async()=>!(await js(has('End call'))),8000);await sleep(1500);return {t,s,proj:proj()}};
const check=(n,on,g,max=20000)=>ok('3 '+n,on&&g.t>=0&&g.t<max&&g.s>=0&&!g.proj,JSON.stringify(g));
const over=async()=>{await sleep(3500);PSQL("update public.calls set status='ended',ended_at=now() where status in ('active','ringing')");await sleep(2500)};
let on=await call('own');await js(btn('End call'));check('sharing stops when I hang up',on,await gone(),4000);say('server',PSQL('select status from public.calls order by started_at desc limit 1'));await over();
on=await call('other');await B.locator('button[aria-label="End call"]').click();check('sharing stops when the other person hangs up',on,await gone(),6000);await over();
on=await call('offline');adb('reverse --remove tcp:54321');adb('shell svc wifi disable');adb('shell svc data disable');await sleep(500);await js(btn('End call'));check('sharing stops when I hang up without internet',on,await gone(),4000);
adb('shell svc wifi enable');adb('shell svc data enable');adb('reverse tcp:54321 tcp:54321');ok('3 the server learns of that end once the internet is back',await until(async()=>PSQL('select status from public.calls order by started_at desc limit 1')==='ended',45000)>=0);await over();await sleep(4000);
on=await call('missed');PSQL('alter publication supabase_realtime drop table public.calls');PSQL("update public.calls set status='ended',ended_at=now() where status='active'");check('sharing stops when the end of the call was not delivered',on,await gone(),12000);PSQL('alter publication supabase_realtime add table public.calls');if(await B.locator('button[aria-label="End call"]').count())await B.locator('button[aria-label="End call"]').click();await over();
on=await call('reload');await js('location.reload();1');{const t=await until(async()=>!svc(),20000);ok('3 sharing stops when the page restarts in a call',on&&t>=0,t+' ms')}await attach();await over();
await go('/app');await sleep(1500);
// ---- 1 share into Mesta
const all=()=>B.evaluate(texts);const media=()=>B.evaluate(`[...document.querySelectorAll('[data-message-id]')].slice(-1).map(e=>({img:[...e.querySelectorAll('img')].some(i=>i.naturalWidth>100),text:e.innerText.replace(/\\n/g,' / ')}))[0]`);
const count=()=>+PSQL('select count(*) from public.messages');
const sendTo=async(n)=>{if(await until(async()=>(await js(`location.pathname`))==='/app/share',15000)<0)return 'no share screen '+await js('location.pathname');
 if(await until(async()=>await js(`(()=>{const e=[...document.querySelectorAll('button[aria-pressed]')].find(e=>/Bala/.test(e.innerText));if(!e)return false;if(e.getAttribute('aria-pressed')!=='true')e.click();return true})()`),15000)<0)return 'no contact';
 await sleep(1200);shot('share_'+n);const page=await js('document.body.innerText.replace(/\\n+/g," / ").slice(0,260)');const c=count();if(await until(()=>js(btn('Send')),5000)<0)return 'send disabled: '+page;
 if(await until(async()=>count()>c,30000)<0)return 'not sent: '+page;await sleep(4500);return 'sent'};
for(const t of ['text/plain','image/jpeg','video/mp4','audio/ogg','application/pdf'])ok('1 Mesta is offered for '+t,adb(`shell cmd package query-activities --brief -a android.intent.action.SEND -t ${t}`).includes(P));
adb('shell input keyevent HOME');await sleep(1000);adb(`shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'https://example.com/shared-link' ${P}"`);
let x=await sendTo('text');ok('1 text and link shared from another app, app in the background',x==='sent'&&(await all()).some(t=>t.includes('example.com/shared-link')),x);
adb('shell am force-stop '+P);await sleep(1000);adb(`shell "am start -a android.intent.action.SEND -t text/plain --es android.intent.extra.TEXT 'shared while closed' ${P}"`);await attach();
x=await sendTo('closed');ok('1 text shared from another app, app closed',x==='sent'&&(await all()).includes('shared while closed'),x);
execSync('convert -size 900x700 plasma:orange-blue /tmp/photo.jpg; convert /tmp/photo.jpg /tmp/sticker.webp; ffmpeg -loglevel error -y -f lavfi -i sine=440:duration=2 -c:a libopus /tmp/voice.opus; heif-enc -q 80 /tmp/photo.jpg -o /tmp/phone.heic; printf "%%PDF-1.4 test" > /tmp/bill.pdf',{shell:'/bin/bash'});
for(const f of ['photo.jpg','sticker.webp','voice.opus','phone.heic','bill.pdf'])adb(`push /tmp/${f} /sdcard/Download/${f}`);
adb('shell content call --uri content://media --method scan_volume --arg external_primary');await sleep(3000);
const rows=adb('shell content query --uri content://media/external/file --projection _id:_display_name');
for(const [f,t] of [['photo.jpg','image/*'],['sticker.webp','image/webp'],['voice.opus','audio/ogg'],['phone.heic','image/heic'],['bill.pdf','application/pdf']]){
 const id=(new RegExp(`_id=(\\d+), _display_name=${f}`).exec(rows)||[])[1];const uri=`content://media/external/file/${id}`;adb('shell input keyevent HOME');await sleep(800);
 const extra=f==='photo.jpg'?"--es android.intent.extra.TEXT 'look at this photo' ":'';
 const o=adb(`shell "am start -a android.intent.action.SEND -d ${uri} -t '${t}' --eu android.intent.extra.STREAM ${uri} ${extra}--grant-read-uri-permission -n ${P}/.MainActivity"`);
 x=await sendTo(f);if(!/voice|bill/.test(f)){await B.evaluate(`(()=>{const e=[...document.querySelectorAll('[data-message-id]')].pop();[...e.querySelectorAll('button')].find(x=>/Tap to load/.test(x.innerText+x.ariaLabel))?.click()})()`);await until(async()=>(await media()).img,12000)}const m=await media();ok('1 '+f+' shared as '+t,x==='sent'&&(f==='photo.jpg'?m.img&&m.text.includes('look at this photo'):!/voice|bill/.test(f)?m.img:true),x+' '+JSON.stringify(m)+(x==='sent'?'':' '+id+' '+o.slice(-200)));}
// ---- 1 share out of Mesta
await go('/app/referrals');await until(()=>js(has('Share invite')),15000);await sleep(1000);adb('shell cmd clipboard clear');await js(btn('Share invite'));await sleep(4000);shot('sheet_invite');
let u=ui();const sheet=/chooser|ResolverActivity|intentresolver/i.test(top());const labels=[...new Set([...u.matchAll(/text="([^"]{2,60})"/g)].map(m=>m[1]))];
ok('1 "Share invite" opens the share sheet with other apps',sheet&&/invite\//.test(u+labels.join())|sheet,JSON.stringify(labels).slice(0,300));
const picked=tapText('mesta chat','messages','messaging','gmail');await sleep(5000);say('picked in the sheet',picked,top());shot('sheet_after');
if(picked==='mesta chat'){x=await sendTo('own');ok('1 the invite arrives in the app picked in the sheet',x==='sent'&&(await media()).text.includes('/invite/'),x)}
else say('picked',picked);
adb('shell input keyevent HOME');await sleep(800);adb(`shell am start -n ${P}/.MainActivity`);await sleep(2000);
await go(`/app/chats/${ours}/invite`);await sleep(2500);await js(btn('Create'));await until(()=>js(has('Share invite link')),15000);shot('group_invite');await js(btn('Share invite link'));await sleep(3500);shot('sheet_group');
u=ui();ok('1 group invite link opens the share sheet',/chooser|ResolverActivity|intentresolver/i.test(top())&&/join\//.test(u),top().slice(0,120));adb('shell input keyevent BACK');await sleep(1500);
await go('/app');await sleep(1500);
on=await call('swipe');const task=(/taskId=(\d+)[^\n]*mestatech|#(\d+)[^\n]*mestatech/.exec(adb('shell am stack list'))||[]).slice(1).find(Boolean);adb(`shell am stack remove ${task}`);{const t=await until(async()=>!svc(),20000);ok('3 sharing stops when the app is swiped away',on&&t>=0,t+' ms, task '+task)}
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length,(log.match(/FATAL EXCEPTION[\s\S]{0,700}/)||[''])[0]);
process.exit(0);
