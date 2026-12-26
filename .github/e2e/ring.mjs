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
// ---- ringing tone and time limit
const last=()=>PSQL("select id from public.calls order by started_at desc limit 1");const status=(id)=>PSQL(`select status from public.calls where id='${id}'`);
const HOOK=`(()=>{if(window.__ear)return;window.__ear=[];const c=AudioNode.prototype.connect;AudioNode.prototype.connect=function(d,...r){if(d===this.context.destination){const a=this.context.createAnalyser();a.fftSize=2048;c.call(this,a);const b=new Float32Array(2048);const x=this.context;const t=setInterval(()=>{a.getFloatTimeDomainData(b);window.__ear.push([Math.round(performance.now()),Math.round(1000*Math.max(...b.map(Math.abs))),x.state])},50)}return c.call(this,d,...r)}})();1`;
const loud=async(ms)=>{await js('window.__ear=[];1');await sleep(ms);const e=await js('window.__ear')||[];const on=e.filter(v=>v[1]>50);let bursts=0;for(let i=1;i<e.length;i++)if(e[i][1]>50&&e[i-1][1]<=50)bursts++;return {samples:e.length,on:on.length,bursts,peak:Math.max(0,...e.map(v=>v[1]))/1000,state:e[0]?.[2]}};
await js(HOOK);
const dial=async()=>{await go('/app/chats/'+main);await until(()=>js(has('Start voice call')),10000);await sleep(800);const before=last();await js(btn('Start voice call'));await until(async()=>last()!==before,8000);return [last(),Date.now()]};
const idle=async()=>{await sleep(3000);PSQL("update public.calls set status='ended',ended_at=now() where status in ('active','ringing')");await sleep(3500)};
await B.goto('http://localhost:4173/app');await sleep(3000);
{const [id,t0]=await dial();const inB=await until(()=>B.locator('button[aria-label="Accept"]').isVisible(),10000);await sleep(2500);const s=await loud(9000);shot('calling');say('audio players',(adb('shell dumpsys audio').match(/AudioPlaybackConfiguration[^\n]*started[^\n]*/g)||[]).join(' ').slice(0,300));
 ok('8 the caller hears the tring tring',s.bursts>=5&&s.bursts<=7&&s.peak>0.3,JSON.stringify(s));
 const g=await until(async()=>!(await js(has('End call'))),60000);const took=Math.round((Date.now()-t0)/1000);ok('8 nobody answers: the call ends by itself after 45 s',g>=0&&took>=43&&took<=50&&status(id)==='missed',`${took} s, ${status(id)}`);
 ok('8 the other side stops ringing too',inB>=0&&await until(async()=>!(await B.locator('button[aria-label="Accept"]').isVisible()),6000)>=0);await sleep(2500);const q=await loud(4000);ok('8 the tone stops',q.on===0,JSON.stringify(q));shot('after')}
{const [id,t0]=await dial();await until(()=>B.locator('button[aria-label="Accept"]').isVisible(),10000);await sleep(Math.max(0,36000-(Date.now()-t0)));await B.locator('button[aria-label="Accept"]').click();const d=await until(async()=>status(id)==='active',10000);await sleep(2500);const q=await loud(4000);ok('8 answered late: the tone stops',d>=0&&q.on===0,JSON.stringify(q));
 await sleep(Math.max(0,62000-(Date.now()-t0)));ok('8 answered late: the call goes on',status(id)==='active'&&await js(has('End call'))&&await B.locator('button[aria-label="End call"]').isVisible(),status(id));await js(btn('End call'));await idle()}
{const [id,t0]=await dial();await sleep(4000);adb('shell input keyevent HOME');const g=await until(async()=>status(id)==='missed',60000);ok('8 app in the background: the call ends as well',g>=0,`${Math.round((Date.now()-t0)/1000)} s, ${status(id)}`);adb(`shell am start -n ${P}/.MainActivity`);await sleep(2000);await idle()}
{const [id,t0]=await dial();await sleep(3000);adb('shell svc wifi disable');adb('shell svc data disable');adb('reverse --remove tcp:54321');const g=await until(async()=>!(await js(has('End call'))),60000);ok('8 no network: the caller is not left hanging',g>=0,`${Math.round((Date.now()-t0)/1000)} s`);adb('shell svc wifi enable');adb('shell svc data enable');adb('reverse tcp:54321 tcp:54321');const m=await until(async()=>status(id)==='missed',35000);ok('8 the server hears about it afterwards',m>=0,status(id));await idle()}
{await B.goto('http://localhost:4173/app/chats/'+main);await sleep(4000);await B.locator('button[aria-label="Start voice call"]').click();const r=await until(()=>js(has('Accept')),12000);const t0=Date.now();const id=last();const old=B;const c=await br.newCDPSession(old);c.send('Page.crash').catch(()=>{});await sleep(400);old.close().catch(()=>{});const g=await until(async()=>!(await js(has('Accept'))),70000);ok('8 the caller died: the ringing phone stops by itself',r>=0&&g>=0&&status(id)==='missed',`${Math.round((Date.now()-t0)/1000)} s, ${status(id)}`);
 await sleep(2000);const [n]=await dial();await sleep(1500);ok('8 a new call can be made afterwards',n!==id&&status(n)==='ringing',status(n));await js(btn('End call'));await sleep(3000);ok('8 hanging up still works',status(n)==='ended',status(n))}
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length);process.exit(0);
