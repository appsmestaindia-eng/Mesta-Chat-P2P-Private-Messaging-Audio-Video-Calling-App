import fs from 'node:fs';import {chromium} from 'playwright';
const {a,b,main}=JSON.parse(fs.readFileSync('seed.json'));const open=async(s,dir)=>{const c=await chromium.launchPersistentContext(dir,{viewport:{width:412,height:850}});const p=await c.newPage();await p.goto('http://localhost:4173/login');await p.evaluate(([s])=>{localStorage.setItem('sb-localhost-auth-token',JSON.stringify(s));localStorage.setItem('mesta:onboarded:'+s.user.id,'1')},[s]);await p.goto('http://localhost:4173/app');await p.waitForTimeout(5000);return p};
const A=await open(a,'/tmp/pa'),B=await open(b,'/tmp/pb');for(const p of [A,B]){await p.goto('http://localhost:4173/app/chats/'+main);await p.waitForSelector('textarea[placeholder^="Write"]',{timeout:40000});await p.waitForTimeout(3000)}const texts=()=>[...document.querySelectorAll('[data-message-id]')].map(e=>e.innerText.split('\n')[0]);
for(let i=1;i<=50;i++){await A.fill('textarea[placeholder^="Write"]','line '+i);await A.keyboard.press('Enter');await A.waitForTimeout(40)}await B.waitForTimeout(4000);
const want=Array.from({length:50},(_,i)=>'line '+(i+1));const eq=(l)=>JSON.stringify(l.filter(t=>t.startsWith('line')))===JSON.stringify(want);
console.log(eq(await A.evaluate(texts))&&eq(await B.evaluate(texts))?'PASS':'FAIL','two: 50 fast messages, once and in order on both sides');
// stored without a broadcast, exactly like a reply from a notification
await B.reload();await B.waitForSelector('[data-message-id]');await B.waitForTimeout(5000);
const frames=[];B.on('websocket',w=>w.on('framereceived',f=>{const t=String(f.payload);if(!/heartbeat|presence/.test(t))frames.push(t.slice(0,420))}));
await B.reload();await B.waitForSelector('[data-message-id]');await B.waitForTimeout(6000);frames.push('-----');
const c=await A.context().newPage();c.on('console',m=>console.log('LIVE worker',m.text().slice(0,200)));await c.addInitScript(([main])=>{const q=[JSON.stringify({conversationId:main,text:'from the notification',clientMessageId:crypto.randomUUID()})];window.MestaNative={takeAction:(k)=>k==='reply'?(q.shift()??null):null,replyResult:(i,t,ok)=>{window.__result=ok}}},[main]);
await c.goto('http://localhost:4173/reply.html');await c.waitForFunction('window.__result!==undefined',null,{timeout:20000});const t0=Date.now();
let got=-1;for(let i=0;i<60;i++){if((await B.evaluate(texts)).includes('from the notification')){got=Date.now()-t0;break}await B.waitForTimeout(100)}
console.log('LIVE result',await c.evaluate('window.__result'),'B last',JSON.stringify((await B.evaluate(texts)).slice(-3)));if(got<0)for(const f of frames.slice(frames.indexOf('-----')-14))console.log('LIVE frame',f);console.log(got>=0?'PASS':'FAIL','two: a notification reply shows in the other open chat',got,'ms');
// typing indicator and read ticks travel on the same live connection
await A.focus('textarea');await A.keyboard.type('hel');const typing=await B.waitForFunction('/typing/i.test(document.body.innerText)',null,{timeout:5000}).then(()=>true,()=>false);console.log(typing?'PASS':'FAIL','two: typing indicator');
await A.context().close();await B.context().close();process.exit(0);
