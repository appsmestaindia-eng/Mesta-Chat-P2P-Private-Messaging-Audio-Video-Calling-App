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
// ---- the whole way: website call -> database -> push-send -> (OneSignal stand-in) -> phone
import http from 'node:http';import crypto from 'node:crypto';
const enc=(v)=>`"'${String(v).replace(/'/g,'')}'"`;const got=[];let hold=false;const deliver=(d)=>adb(`shell am broadcast -n ${P}/.TestPush `+Object.entries(d).filter(([,v])=>v!=='').map(([k,v])=>`--es ${k} ${enc(v)}`).join(' '));
http.createServer((q,r)=>{let t='';q.on('data',c=>t+=c);q.on('end',()=>{const m=JSON.parse(t);r.setHeader('content-type','application/json');r.end('{"id":"x","recipients":1}');if(m.include_aliases.external_id[0]===a.user.id){got.push(m);if(!hold)deliver(m.data)}})}).listen(9999,'0.0.0.0');
const k=crypto.createECDH('prime256v1');k.generateKeys();const set=(n,v)=>PSQL(`insert into public.platform_settings(key,value) values('${n}',to_jsonb('${v}'::text)) on conflict(key) do update set value=excluded.value`);
set('vapid_public_key',k.getPublicKey('base64url'));set('vapid_private_key',k.getPrivateKey('base64url'));set('push_dispatch_secret','test-only');set('onesignal_app_id','00000000-0000-0000-0000-000000000001');set('onesignal_rest_api_key','test-only');
PSQL(`insert into public.notification_preferences(user_id) values('${a.user.id}') on conflict do nothing`);
const last=()=>PSQL("select id from public.calls order by started_at desc limit 1");const status=(id)=>PSQL(`select status from public.calls where id='${id}'`);
const bar=()=>{const d=adb('shell dumpsys notification --noredact');const o=[];for(const m of d.matchAll(/NotificationRecord\([^\n]*?tag=(\S+)[\s\S]*?(?=NotificationRecord\(|$)/g)){if(!m[0].includes('pkg='+P))continue;const x=(n)=>(new RegExp(n+'=\\w+ \\(([^\\n]*)\\)').exec(m[0])||[])[1];o.push({tag:m[1],title:x('android.title'),text:x('android.text')})}return o};
const missed=()=>bar().filter(n=>n.tag.startsWith('missed:'));const ringing=()=>bar().some(n=>n.tag.startsWith('call:'));
await B.goto('http://localhost:4173/app/chats/'+main);await sleep(4000);adb('shell input keyevent HOME');await sleep(1500);adb(`shell cmd appops set --uid ${P} USE_FULL_SCREEN_INTENT allow`);
const dial=async(kind='voice')=>{const n=got.length;await B.locator(`button[aria-label="Start ${kind} call"]`).click({timeout:15000});const t=await until(async()=>got.length>n,15000);return [last(),t]};
const hang=async()=>{await B.locator('button[aria-label="End call"]').click({timeout:4000}).catch(()=>{});await sleep(3500)};
const types=()=>got.map(m=>m.data.type).join();
{const [id,t]=await dial();const w=await until(async()=>ringing(),12000);say('rang after',w);const r=w>=0;await sleep(1500);await hang();const m=missed();ok('9 a cancelled call: it rings, then a missed call is shown',t>=0&&r&&!ringing()&&m.length===1&&m[0].title==='Missed voice call'&&m[0].text==='You got a missed voice call from Bala',`${status(id)} rang ${r} ${types()} ${JSON.stringify(m)}`)}
{const [id]=await dial();const t0=Date.now();await until(async()=>status(id)==='missed',60000);const s=Math.round((Date.now()-t0)/1000);await sleep(4000);const m=missed();ok('9 nobody answers for 45 s: the same alert counts 2',m.length===1&&m[0].title==='2 missed voice calls'&&m[0].text==='You got 2 missed voice calls from Bala',`${s} s ${JSON.stringify(m)}`)}
{await dial('video');await sleep(2500);await hang();const m=missed();ok('9 with a video call it counts 3',m.length===1&&m[0].title==='3 missed calls',JSON.stringify(m));adb('shell cmd statusbar expand-notifications');await sleep(1800);shot('missed3');adb('shell cmd statusbar collapse');await sleep(800)}
{const [id]=await dial();await sleep(2500);PSQL(`update public.calls set status='declined',ended_at=now() where id='${id}'`);await sleep(3500);ok('9 a declined call is not counted and stops ringing',missed()[0]?.title==='3 missed calls'&&!ringing(),types()+JSON.stringify(bar()));await hang()}
{const again=got.filter(m=>m.data.type==='missed_call').pop();deliver(again.data);await sleep(1500);ok('9 the same push twice is counted once',missed()[0]?.title==='3 missed calls',JSON.stringify(missed()));const ring=got.filter(m=>/incoming/.test(m.data.type)&&m.data.callId===again.data.callId).pop();if(ring)deliver(ring.data);await sleep(1500);ok('9 a ring that arrives after the end stays quiet',!!ring&&!ringing())}
{adb('shell cmd statusbar expand-notifications');await sleep(1800);const x=ui();const m=/text="3 missed calls"[^>]*?bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/.exec(x);if(m)adb(`shell input tap ${(+m[1]+ +m[3])>>1} ${(+m[2]+ +m[4])>>1}`);await sleep(4500);await attach().catch(()=>{});ok('9 a tap opens the call list and the alert goes',!!m&&(await js('location.pathname'))==='/app/calls'&&!missed().length,(await js('location.pathname'))+' '+JSON.stringify(missed()));shot('calls')}
{await go('/app');adb('shell input keyevent HOME');await sleep(1200);await dial();await sleep(2500);await hang();ok('9 afterwards it starts at 1 again',missed()[0]?.title==='Missed voice call',JSON.stringify(missed()));adb(`shell am start -n ${P}/.MainActivity`);await sleep(1500);await go('/app/calls');ok('9 looking at the call list clears it',await until(async()=>!missed().length,8000)>=0);await go('/app');adb('shell input keyevent HOME');await sleep(1000)}
{PSQL(`update public.notification_preferences set hide_content_on_lock_screen=true where user_id='${a.user.id}'`);await dial();await sleep(2500);await hang();ok('9 hidden content: no name',missed()[0]?.text==='You got a missed voice call',JSON.stringify(missed()));PSQL(`update public.notification_preferences set hide_content_on_lock_screen=false where user_id='${a.user.id}'`)}
{hold=true;adb('shell am kill '+P);await sleep(1000);await dial();await sleep(2000);await hang();const m=got[got.length-1];ok('9 phone offline: the missed call waits, the ring does not',m.data.type==='missed_call'&&m.ttl>86400&&got[got.length-2].ttl===45,`${m.ttl}`);deliver(m.data);await sleep(4000);ok('9 app closed: shown as well',missed().length===1,JSON.stringify(missed()))}
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length);process.exit(0);
