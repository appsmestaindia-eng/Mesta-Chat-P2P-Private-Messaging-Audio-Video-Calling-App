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
// ---- group calls: leaving must not end the call for the others
const seed3=JSON.parse(fs.readFileSync('seed.json'));const cid=PSQL("select id from public.profiles where username='friend0'");PSQL(`insert into public.conversation_members(conversation_id,user_id,role) values('${ours}','${cid}','member') on conflict do nothing`);
const br3=await chromium.launchPersistentContext('/tmp/cprofile',{args:['--use-fake-ui-for-media-stream','--use-fake-device-for-media-stream'],permissions:['microphone','camera']});const C=await br3.newPage();
await C.goto('http://localhost:4173/login');await C.evaluate(`localStorage.setItem('mesta:onboarded:${cid}','1')`);await C.fill('#username','friend0');await C.fill('#password','Test-pass-123');await C.click('button[type=submit]');await C.waitForURL('**/app**',{timeout:40000});
const row=()=>PSQL("select id||' '||status from public.group_calls order by started_at desc limit 1").split(' ');const seats=()=>PSQL(`select string_agg(p.username||':'||g.status,',' order by p.username) from public.group_call_participants g join public.profiles p on p.id=g.user_id where group_call_id='${row()[0]}'`);
const web=(p,t)=>p.evaluate(has(t));const press=(p,t)=>p.evaluate(btn(t));const ended=(p)=>p.evaluate(`/finished for everyone|Conversation Ended|ended the call/i.test(document.body.innerText)`);const appEnded=()=>js(`/finished for everyone|Conversation Ended|ended the call/i.test(document.body.innerText)`);
const join=async(p)=>{const t=await until(()=>p.evaluate(`!![...document.querySelectorAll('button')].find(e=>e.innerText.trim()==='Join')`),30000);await press(p,'Join');return t>=0&&await until(()=>web(p,'Leave'),20000)>=0};
const start=async(kind)=>{await go('/app/chats/'+ours);await until(()=>js(has('Start group '+kind+' call')),15000);await sleep(1000);await js(btn('Start group '+kind+' call'));return await until(()=>js(has('Leave')),20000)>=0};
const closeAll=async()=>{await js(btn('Close'));for(const p of [B,C])await press(p,'Close');await sleep(1500)};
const live=async(p)=>p===null?(await js(has('Leave')))&&!(await appEnded()):(await web(p,'Leave'))&&!(await ended(p));
for(const kind of ['voice','video']){const K='11 group '+kind+': ';
 const s=await start(kind);const jb=await join(B),jc=await join(C);await sleep(6000);shot('g3_'+kind);ok(K+'three people in the call',s&&jb&&jc,seats());
 await press(B,'Leave');await sleep(9000);ok(K+'one person leaves, the other two stay',row()[1]==='active'&&await live(null)&&await live(C),row()[1]+' '+seats());shot('g2_'+kind);
 const said=await B.evaluate(`document.body.innerText.includes('You left the call')`);await press(B,'Close');await sleep(5000);ok(K+'the one who left sees that, and is not rung again',said&&!(await web(B,'Join')),String(said));
 await press(C,'Leave');await sleep(9000);ok(K+'the second leaves too, the starter stays',row()[1]==='active'&&await live(null),row()[1]+' '+seats());shot('g1_'+kind);await press(C,'Close');
 const old=row()[0];await B.goto('http://localhost:4173/app/chats/'+ours);await until(()=>web(B,'Start group '+kind+' call'),20000);await sleep(1500);await press(B,'Start group '+kind+' call');const back=await until(()=>web(B,'Leave'),20000);await sleep(6000);const sees=await js(`document.body.innerText.includes('Bala')`);ok(K+'someone who left can come back into the same call',back>=0&&row()[0]===old&&row()[1]==='active'&&sees,seats());
 await js(btn('Leave'));await sleep(9000);ok(K+'the starter leaves, the other stays',row()[1]==='active'&&await live(B)&&await js(`document.body.innerText.includes('You left the call')`),row()[1]+' '+seats());
 await press(B,'Leave');ok(K+'the last person leaves: now it is over',await until(async()=>row()[1]==='ended',9000)>=0,row()[1]);await sleep(1500);await closeAll();
 await start(kind);await join(B);await join(C);await sleep(5000);await js(btn('End for all'));await sleep(7000);ok(K+'End for all ends it for everyone',row()[1]==='ended'&&!(await web(B,'Leave'))&&!(await web(C,'Leave'))&&await ended(B)&&await ended(C)&&!(await js(has('Leave'))),row()[1]);await closeAll()}
{await start('voice');await join(B);await join(C);await sleep(5000);const cd=await br3.newCDPSession(C);cd.send('Page.crash').catch(()=>{});await sleep(12000);ok('11 one phone dies: the others stay',row()[1]==='active'&&await live(null)&&await live(B),seats());
 const z=row()[0];await js(btn('Leave'));await press(B,'Leave');await sleep(3000);say('dead phone still counted',row()[1]);PSQL("update public.group_call_participants set last_seen_at=now()-interval '10 minutes'");PSQL("update public.group_calls set started_at=now()-interval '20 minutes' where status='active'");await closeAll();await start('voice');await sleep(3000);ok('11 a call left behind by a dead phone does not block a new one',row()[0]!==z&&row()[1]==='active'&&PSQL(`select status from public.group_calls where id='${z}'`)==='ended',seats());await js(btn('Leave'))}
say('crashes',(adb('logcat -d').match(/FATAL EXCEPTION/g)||[]).length);process.exit(0);
