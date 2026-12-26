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

const vd=()=>adb('shell dumpsys display').includes('mesta-screen');const note=()=>/id=41\b/.test(adb('shell dumpsys notification --noredact').split('\n').filter(l=>l.includes(P)&&l.includes('NotificationRecord')).join('\n'));
const free=async(max=25000)=>{const t=await until(async()=>!svc(),max);await sleep(1500);return {t,projection:proj(),virtualDisplay:vd(),notification:note()}};
const good=(n,on,r,max)=>ok('3 '+n,on&&r.t>=0&&r.t<max&&!r.projection&&!r.virtualDisplay&&!r.notification,'sharing was on: '+on+' '+JSON.stringify(r));
const allow=async()=>{for(let i=0;i<6;i++){await sleep(2200);if(svc()&&!/systemui/.test(top()))break;tapText('start now','share screen','share entire screen','next','start')}};
const net=(on)=>{if(on){adb('shell svc wifi enable');adb('shell svc data enable');adb('reverse tcp:54321 tcp:54321')}else{adb('reverse --remove tcp:54321');adb('shell svc wifi disable');adb('shell svc data disable')}};
const freshB=async()=>{B=await br.newPage();await B.goto('http://localhost:4173/app');await B.waitForSelector('a[href^="/app/chats/"]',{timeout:40000});await B.goto('http://localhost:4173/app/chats/'+main);await sleep(4000)};
const kill=async()=>{const old=B;const c=await br.newCDPSession(old);c.send('Page.crash').catch(()=>{});await sleep(500);old.close().catch(()=>{})};
const ghas=(t)=>js(has(t));
const clear=async()=>{PSQL("update public.group_calls set status='ended',ended_at=now() where status<>'ended'");PSQL("update public.calls set status='ended',ended_at=now() where status in ('active','ringing')");await sleep(4500);await js(btn('Close'));await B.getByRole('button',{name:'Close',exact:true}).first().click({timeout:1500}).catch(()=>{});await sleep(800)};
const group1=async(n,kind='video')=>{await go('/app/chats/'+ours);await until(()=>ghas('Start group '+kind+' call'),15000);await sleep(1000);await js(btn('Start group '+kind+' call'));
 try{if(await until(()=>ghas('Leave'),15000)<0)throw new Error('phone did not start it');await B.goto('http://localhost:4173/app/chats/'+ours);await B.locator('button').filter({hasText:/^\s*Join\s*$/}).first().click({timeout:30000});await B.getByRole('button',{name:'Leave',exact:true}).waitFor({timeout:20000})}catch(e){shot('nogroup'+n);await B.screenshot({path:`${D}/web_nogroup${n}.png`});say('B',String(e).slice(0,300),(await B.evaluate('document.body.innerText')).slice(-400).replace(/\n/g,' / '));say('A',(await js('document.body.innerText.slice(-400)')));return false}
 if(await until(()=>ghas('Share your screen'),20000)<0){shot('nogroup'+n);return false}
 const linked=await until(()=>B.evaluate(`[...document.querySelectorAll('video')].some(v=>v.videoWidth>0)`),30000);await sleep(2500);await js(btn('Share your screen'));await allow();const on=await until(()=>ghas('Stop sharing your screen'),8000)>=0;await sleep(4000);
 say('group',n,'service',svc(),'virtual display',vd(),'projection',proj(),'notification',note(),'connected',linked,'website video',await B.evaluate(`[...document.querySelectorAll('video')].map(v=>v.videoWidth+'x'+v.videoHeight).join()`));await B.screenshot({path:`${D}/web_g${n}.png`});shot('g'+n);return on&&svc()&&vd()};

const enc=(v)=>`"'${v}'"`;
const push=(id,text)=>adb(`shell am broadcast -n ${P}/.TestPush --es type message --es chatId ${main} --es messageId ${id} --es senderName Bala --es title Bala --es messagePreview ${enc(text)} --es body ${enc(text)} --es recipientId ${a.user.id} --es url /app/chats/${main}`);
const posted=()=>adb('shell dumpsys notification --noredact').split('\n').some(l=>l.includes('NotificationRecord')&&l.includes(P)&&l.includes('chat:'+main));
const unread=()=>+PSQL(`select count(*) from public.messages m where m.conversation_id='${main}' and m.sender_id='${b.user.id}' and not exists(select 1 from public.message_receipts r where r.message_id=m.id and r.user_id='${a.user.id}' and r.read_at is not null)`);
const muted=()=>PSQL(`select coalesce(round(extract(epoch from muted_until-now())/3600,1)::text,'no') from public.conversation_members where conversation_id='${main}' and user_id='${a.user.id}'`);
const bsend=async(t)=>{await B.locator('textarea[placeholder^="Write"]').fill(t);await B.keyboard.press('Enter');await sleep(2500)};
const open=async(n)=>{adb('shell cmd statusbar expand-notifications');await sleep(2500);shot(n);let u=ui();if(!/mark as read/i.test(u)){adb('shell input swipe 540 700 540 1300 300');await sleep(1200);u=ui();shot(n)}return [...u.matchAll(/<node [^>]*?text="([^"]+)"/g)].map(m=>m[1])};
const shut=async()=>{adb('shell cmd statusbar collapse');await sleep(800)};
let c=0;
const round=async(name,kind)=>{
 await bsend('note '+(++c));push('n'+c,'note '+c);await sleep(3000);const before=unread();const texts1=await open(kind+c);const labels=['reply','mark as read','mute'].map(w=>texts1.some(x=>x.toLowerCase()===w));
 ok(`5 ${name}: Reply, Mark as read and Mute are shown`,labels.every(Boolean),JSON.stringify(texts1).slice(0,200));
 const t=tapText(kind);await sleep(500);const front=top();
 if(kind==='mark as read'){const d=await until(async()=>unread()===0,30000);ok(`5 ${name}: Mark as read reaches the server`,before>0&&!!t&&d>=0,`unread ${before} -> ${unread()} in ${d} ms`)}
 else{const d=await until(async()=>/^(7\.9|8\.0)$/.test(muted()),30000);ok(`5 ${name}: Mute reaches the server`,!!t&&d>=0,`${muted()} hours in ${d} ms`)}
 ok(`5 ${name}: the notification goes and the app stays closed`,!posted()&&!front.includes(P+'/.MainActivity'),front.slice(0,120));await shut();
 ok(`5 ${name}: nothing is left running`,await until(async()=>!adb(`shell dumpsys activity services ${P}`).includes('.ReplyService'),20000)>=0)};
await go('/app');adb('shell input keyevent HOME');await sleep(1500);
await round('app in the background','mark as read');
await round('app in the background','mute');
await bsend('while muted');push('m1','while muted');await sleep(2500);ok('5 a muted chat shows no notification',!posted());
PSQL(`update public.conversation_members set muted_until=null where user_id='${a.user.id}'`);
adb(`shell am start -n ${P}/.MainActivity`);await sleep(3000);await js('location.reload();1');await sleep(7000);adb('shell input keyevent HOME');await sleep(800);adb('shell am kill '+P);await sleep(2500);say('app closed',adb('shell pidof '+P).trim()||'yes');
await round('app closed','mark as read');
await sleep(1500);adb('shell am kill '+P);await sleep(1500);
await round('app closed','mute');
{push('m2','still muted');await sleep(2500);ok('5 app closed: the mute also holds on the phone',!posted())}
PSQL(`update public.conversation_members set muted_until=null where user_id='${a.user.id}'`);
adb(`shell am start -n ${P}/.MainActivity`);await sleep(4000);await attach();await js('location.reload();1');await sleep(7000);await attach();
{await go('/app/chats/'+main);await sleep(4000);ok('5 the chat still opens with all messages',(await js(texts)||[]).includes('note '+c),JSON.stringify(await js(texts)))}
// ---- call screen: logo, locked phone
const ring=()=>until(async()=>/IncomingCallActivity/.test(top()),20000);
const bcall=async()=>{await B.locator('button[aria-label="Start voice call"]').click({timeout:15000});await sleep(1500);const id=PSQL("select id from public.calls order by started_at desc limit 1");
 adb(`shell am broadcast -n ${P}/.TestPush --es type call --es category audio_calls --es callId ${id} --es chatId ${main} --es title Bala --es callerName Bala --es body ${enc('Incoming voice call')} --es callType audio --es recipientId ${a.user.id}`);return id};
const status=(id)=>PSQL(`select status from public.calls where id='${id}'`);
const endcall=async()=>{await B.locator('button[aria-label="End call"]').click({timeout:4000}).catch(()=>{});PSQL("update public.calls set status='ended',ended_at=now() where status in ('active','ringing')");await sleep(4500)};

const SIM=process.env.SIM==='1';const API=+adb('shell getprop ro.build.version.sdk').trim();
if(API>=34&&!SIM){
 say('full-screen permission as installed',adb(`shell cmd appops get ${P} USE_FULL_SCREEN_INTENT`).trim(),'canUse',(/fullScreenCalls":(\w+)/.exec(await js('MestaNative.pushStatus()'))||[])[1]);
 adb(`shell cmd appops set --uid ${P} USE_FULL_SCREEN_INTENT deny`);say('now canUse',(/fullScreenCalls":(\w+)/.exec(await js('MestaNative.pushStatus()'))||[])[1]);adb('shell locksettings set-pin 1234');adb('shell input keyevent HOME');await sleep(800);adb('shell input keyevent SLEEP');await sleep(3500);
 await B.goto('http://localhost:4173/app/chats/'+main);await sleep(4000);
 let id=await bcall();await sleep(5000);shot('denied_locked');const on=/mWakefulness=Awake/.test(adb('shell dumpsys power'));let u=ui();
 ok('A permission missing, phone locked: the screen lights up and shows the call with its buttons',on&&/Bala/.test(u)&&/(answer|accept)/i.test(u)&&/decline/i.test(u),`awake ${on} `+(u.match(/text="[^"]+"/g)||[]).join(' ').slice(0,300));
 adb('shell input swipe 540 1900 540 500 200');await sleep(1200);adb('shell input text 1234');adb('shell input keyevent ENTER');await sleep(3000);shot('denied_unlocked');u=ui();say('after unlock',top().slice(0,110),(u.match(/text="[^"]+"/g)||[]).join(' ').slice(0,300));
 await endcall();await until(async()=>false,1000);PSQL("select 1");adb(`shell am broadcast -n ${P}/.TestPush --es type call_ended --es callId ${id}`);await sleep(1500);
 adb(`shell am start -n ${P}/.MainActivity`);await sleep(6500);shot('asks');u=ui();ok('A the app asks for the permission on the next open',/Show incoming calls/.test(u));const al=tapText('allow');await sleep(2500);shot('setting');ok('A Allow opens the right setting',!!al&&/settings/i.test(top()),top().slice(0,140));
 adb('shell locksettings clear --old 1234');await sleep(500);adb('shell input keyevent HOME');await sleep(1000);
}
adb(`shell cmd appops set --uid ${P} USE_FULL_SCREEN_INTENT allow`);adb('shell locksettings set-pin 1234');
const lock=async()=>{adb('shell input keyevent HOME');await sleep(800);adb('shell input keyevent SLEEP');await sleep(3500)};
const locked=()=>/mDreamingLockscreen=true|isKeyguardShowing=true|mKeyguardShowing=true|KeyguardShowing=true|mShowingLockscreen=true|showing=true/.test(adb('shell dumpsys window')+adb('shell dumpsys activity activities'));
await B.goto('http://localhost:4173/app/chats/'+main);await sleep(4000);
for(const [n,closed] of [['app in the background',false],['app closed',true]]){
 if(closed){adb('shell input keyevent HOME');await sleep(800);adb('shell am kill '+P);await sleep(1500)}
 await lock();const wasLocked=locked();const id=await bcall();const r=await ring();await sleep(1500);const u=ui();shot('ring_'+(closed?'closed':'bg'));
 ok(`6 ${n}: logo and name on the call screen over the lock`,r>=0&&/content-desc="Mesta Chat"/.test(u)&&/Bala/.test(u),`locked ${wasLocked} `+top().slice(0,110));
 const t=tapText('accept');await sleep(2500);shot('unlock_'+(closed?'closed':'bg'));const asked=/pin|password|unlock/i.test(ui().replace(/Unlock your phone/g,''))||/Bouncer.*(true|visible)/i.test(adb('shell dumpsys window'));
 ok(`7 ${n}: Accept on a locked phone asks for the PIN, the call is not taken yet`,!!t&&asked&&status(id)==='ringing',`tapped ${t}, asked ${asked}, call ${status(id)}`);
 adb('shell input text 1234');await sleep(500);adb('shell input keyevent ENTER');
 const d=await until(async()=>status(id)==='active',30000);ok(`7 ${n}: the call is taken after the unlock`,d>=0,`${d} ms, ${status(id)}, `+top().slice(0,110));await sleep(2500);shot('taken_'+(closed?'closed':'bg'));await endcall();}
{await attach().catch(()=>{});await lock();const id=await bcall();await ring();await sleep(1000);tapText('accept');await sleep(2000);adb('shell input keyevent BACK');await sleep(2000);const again=/IncomingCallActivity/.test(top());shot('cancelled');ok('7 going back from the PIN keeps the call screen',again,top().slice(0,110));
 const t=tapText('decline');const d=await until(async()=>/declined|ended|missed/.test(status(id)),25000);ok('7 Decline works without unlocking',!!t&&d>=0,status(id)+' '+d+' ms');await endcall()}
adb('shell input keyevent WAKEUP');adb('shell locksettings clear --old 1234');await sleep(1000);adb('shell wm dismiss-keyguard');await sleep(1500);
{adb(`shell am start -n ${P}/.MainActivity`);await sleep(3000);adb('shell input keyevent HOME');await sleep(1500);const id=await bcall();const r=await until(async()=>/accept|answer/i.test(ui()),15000);shot('unlocked_ring');const t=tapText('accept','answer')||(adb('shell input tap 700 426'),'by place');const d=await until(async()=>status(id)==='active',20000);ok('7 an unlocked phone answers at once',!!t&&d>=0,`${d} ms`);await endcall()}
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length,(log.match(/FATAL EXCEPTION[\s\S]{0,700}/)||[''])[0]);
process.exit(0);
