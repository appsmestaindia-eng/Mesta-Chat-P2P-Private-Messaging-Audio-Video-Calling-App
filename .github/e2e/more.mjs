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
let on;
if(/isn.t responding/.test(ui())){tapText('wait');await sleep(4000)}
on=await group1('leave');await js(btn('Leave'));good('group video: I leave',on,await free(),4000);await clear();
on=await group1('endall');await js(btn('End for all'));good('group video: I end it for all',on,await free(),4000);await clear();
on=await group1('other');await B.getByRole('button',{name:'Leave',exact:true}).click({timeout:8000}).catch(()=>{});good('group video: the last other person leaves',on,await free(),15000);await clear();
on=await group1('server');PSQL("update public.group_calls set status='ended',ended_at=now() where status<>'ended'");good('group video: the call is ended elsewhere',on,await free(),10000);ok('3 group video: the call screen is gone too',!(await ghas('Leave')));await clear();
on=await group1('net');net(false);good('group video: network drops, nobody taps anything',on,await free(),25000);await js(btn('Leave'));net(true);await sleep(6000);await clear();
on=await group1('crash');await kill();good('group video: the other device dies',on,await free(30000),30000);await js(btn('Leave'));await clear();await freshB();
on=await group1('audio','voice');await js(btn('Leave'));good('group voice: I leave',on,await free(),4000);await clear();
// one to one
await B.goto('http://localhost:4173/app/chats/'+main);await sleep(3000);
on=await call('net');say('virtual display',vd(),'notification',note());net(false);good('one to one: network drops, nobody taps anything',on,await free(),25000);shot('after_net');
say('call after the drop, still open:',await ghas('End call'));net(true);await sleep(9000);await js(btn('End call'));await clear();await B.reload();await sleep(4000);
on=await call('crash');await kill();good('one to one: the other device dies',on,await free(30000),30000);await js(btn('End call'));await clear();await freshB();
const vcall=async(n)=>{const r=has;await go('/app/chats/'+main);await until(()=>ghas('Start video call'),10000);await sleep(800);await js(btn('Start video call'));try{await B.locator('button[aria-label="Accept"]').click({timeout:25000})}catch{return false}if(await until(()=>ghas('Share screen'),30000)<0)return false;await sleep(2500);await js(btn('Share screen'));await allow();const o=await until(()=>ghas('Stop sharing screen'),8000)>=0;await sleep(3000);await B.screenshot({path:`${D}/web_v${n}.png`});return o&&svc()&&vd()};
on=await vcall('me');await js(btn('End call'));good('video call: I hang up',on,await free(),4000);await clear();
on=await vcall('other');await B.locator('button[aria-label="End call"]').click({timeout:8000}).catch(()=>{});good('video call: the other person hangs up',on,await free(),6000);await clear();
// the page freezes completely while another app is in front
on=await call('home');adb('shell input keyevent HOME');await sleep(6000);ok('3 sharing continues while another app is in front',on&&svc());await B.locator('button[aria-label="End call"]').click({timeout:8000}).catch(()=>{});good('one to one: the other hangs up while another app is in front',on,await free(),12000);adb(`shell am start -n ${P}/.MainActivity`);await sleep(2500);await clear();
on=await call('crashapp');adb('shell am crash '+P);await sleep(1500);good('the app itself crashes during a call',on,await free(),6000);await sleep(1500);tapText('close app','ok');adb(`shell am start -n ${P}/.MainActivity`);await sleep(3000);await attach();await sleep(4000);await clear();
// ---- 1 files and messages out of a chat
execSync('convert -size 900x700 plasma:orange-blue /tmp/photo.jpg; printf "%%PDF-1.4 test" > /tmp/bill.pdf',{shell:'/bin/bash'});
await go('/app/chats/'+main);await sleep(2500);
for(const f of ['photo.jpg','bill.pdf'])adb(`push /tmp/${f} /sdcard/Download/${f}`);adb('shell content call --uri content://media --method scan_volume --arg external_primary');await sleep(3000);
const rows=adb('shell content query --uri content://media/external/file --projection _id:_display_name');
const inn1=async(f,t)=>{const id=(new RegExp(`_id=(\\d+), _display_name=${f}`).exec(rows)||[])[1];const uri=`content://media/external/file/${id}`;adb(`shell "am start -a android.intent.action.SEND -d ${uri} -t '${t}' --eu android.intent.extra.STREAM ${uri} --grant-read-uri-permission -n ${P}/.MainActivity"`);return sendTo('in_'+f)};
const menuShare=async()=>{await go('/app/chats/'+main);await until(()=>js(`document.querySelectorAll('[data-message-id]').length>0`),15000);await sleep(2500);
 await js(`(()=>{const e=[...document.querySelectorAll('[data-message-id]')].pop();const b=[...e.querySelectorAll('button')].find(x=>x.getAttribute('aria-label')==='Message actions');b.dispatchEvent(new PointerEvent('pointerdown',{bubbles:true,button:0,pointerType:'mouse'}))})()`);await sleep(900);
 return js(`(()=>{const m=[...document.querySelectorAll('[role=menuitem]')].find(x=>x.innerText.trim()==='Share');if(!m)return false;m.click();return true})()`)};
const sheet=()=>/chooser|ResolverActivity|intentresolver/i.test(top());
const lastFile=()=>adb(`shell run-as ${P} ls -l cache/shared-out`).trim();
for(const [f,t] of [['photo.jpg','image/jpeg'],['bill.pdf','application/pdf']]){const x=await inn1(f,t);await go('/app/chats/'+main);await until(()=>js(`/Tap to load photo|bill.pdf|13 B/.test([...document.querySelectorAll('[data-message-id]')].pop()?.innerText||'')`),20000);await sleep(1000);say('rows',PSQL("select conversation_id::text||' '||msg_type||' '||coalesce(media_meta->>'name','')||' '||created_at from public.messages order by created_at desc limit 5").replace(/\n/g,' | '),'chat',main,'at',await js('location.pathname'),'device clock',adb('shell date').trim(),'ids',await js(`[...document.querySelectorAll('[data-message-id]')].map(e=>e.dataset.messageId.slice(0,8)+':'+e.innerText.slice(0,18).replace(/\\n/g,'/')).join(' | ')`));const m=await menuShare();const s=await until(async()=>sheet(),12000);await sleep(2500);shot('out_'+f);say('last message',await js(`[...document.querySelectorAll('[data-message-id]')].pop()?.innerText`));
 const names=[...new Set([...ui().matchAll(/text="([^"]{2,60})"/g)].map(q=>q[1]))];ok('1 '+f+' in a chat: Share opens the sheet with the file',x==='sent'&&m&&s>=0&&!/No such/.test(lastFile()),lastFile().replace(/\s+/g,' ')+' '+JSON.stringify(names).slice(0,200));
 const before=PSQL("select count(*) from public.messages where media_path is not null");const p=tapText('mesta chat');if(p){await sleep(4000);const y=await sendTo('out_'+f);ok('1 '+f+' arrives as a file in the app picked in the sheet',y==='sent'&&+PSQL("select count(*) from public.messages where media_path is not null")>+before,y)}else{say('own app not on the first row',f);adb('shell input keyevent BACK');await sleep(1200)}}
await B.goto('http://localhost:4173/app/chats/'+main);await B.locator('textarea[placeholder^="Write"]').fill('only these words');await B.keyboard.press('Enter');await until(async()=>(await js(texts)||[]).includes('only these words'),20000);
{const m=await menuShare();const s=await until(async()=>sheet(),10000);await sleep(2500);shot('out_text');const u=ui();ok('1 a text message: Share opens the sheet with the words',m&&s>=0&&/only these words/.test(u)&&!/app\/chat\//.test(u),'');adb('shell input keyevent BACK');await sleep(1200)}
// ---- a message that comes while the chat is closed for more than a minute
await go('/app/chats/'+main);await sleep(3000);await go('/app/settings');await sleep(66000);await B.locator('textarea[placeholder^="Write"]').fill('sent while closed');await B.keyboard.press('Enter');await sleep(4000);await go('/app');await sleep(6000);
await go('/app/chats/'+main);ok('chat: a message that came while the chat was closed is shown',await until(async()=>(await js(texts)||[]).includes('sent while closed'),10000)>=0,JSON.stringify(await js(texts)));
// ---- 2 links to a certain screen
adb(`shell pm set-app-links --package ${P} 1 chat.mesta.in`);
const tap=async(u,cold)=>{if(cold){adb('shell am force-stop '+P);await sleep(1200)}else{adb('shell input keyevent HOME');await sleep(900)}const o=adb(`shell "am start -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d '${u}'"`);await sleep(cold?5000:2500);if(!inApp())return 'not the app: '+top()+o.slice(-120);if(cold)await attach();await sleep(1500);return js('location.pathname')};
const L='https://chat.mesta.in';const link=async(n,u,want,cold)=>{const g=await tap(L+u,cold);ok(`2 ${n} (${cold?'app closed':'app open'})`,want.test(g),u+' -> '+g)};
await go('/app/settings');await link('home page keeps the open screen','/',/^\/app\/settings$/,false);await link('address without a slash','',/^\/app/,false);
await link('home page','/',/^\/app$/,true);await link('/app','/app',/^\/app$/,true);await link('/app','/app',/^\/app$/,false);
await link('one chat','/app/chats/'+main,new RegExp('^/app/chats?/'+main),true);await link('one chat, short link','/chat/'+ours,new RegExp('^/app/chats?/'+ours),false);await link('shared message link','/app/chat/'+main+'?m=x',new RegExp('^/app/chats?/'+main),false);
await link('calls','/app/calls',/^\/app\/calls$/,true);await link('settings','/app/settings',/^\/app\/settings$/,false);await link('group invite','/join/ABC123',/^\/join\/ABC123|^\/app/,false);await link('friend invite','/invite/ABC123',/^\/app$/,false);
{adb('shell input keyevent HOME');const r=adb(`shell cmd package query-activities --brief -a android.intent.action.VIEW -c android.intent.category.BROWSABLE -d ${L}/policies`);ok('2 the policy page stays in the browser',!r.includes(P))}
// a link must not disturb a running call
on=await call('link');const v=await tap(L+'/',false);ok('2 the home page link does not end a running call',on&&svc()&&await ghas('End call'),v);await js(btn('End call'));good('one to one: hang up after a link',on,await free(),4000);
const log=adb('logcat -d');say('crashes',(log.match(/FATAL EXCEPTION/g)||[]).length,(log.match(/FATAL EXCEPTION[\s\S]{0,700}/)||[''])[0]);
process.exit(0);
