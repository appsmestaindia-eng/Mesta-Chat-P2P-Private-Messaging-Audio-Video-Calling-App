import fs from 'node:fs';import {chromium} from 'playwright';
const {a,b,main}=JSON.parse(fs.readFileSync('seed.json'));const br=await chromium.launch();
const open=async(s)=>{const c=await br.newContext({viewport:{width:412,height:850}});const p=await c.newPage();await p.goto('http://localhost:4173/login');await p.evaluate(([s])=>{localStorage.setItem('sb-localhost-auth-token',JSON.stringify(s));localStorage.setItem('mesta:onboarded:'+s.user.id,'1')},[s]);await p.goto('http://localhost:4173/app/chats/'+main);await p.waitForSelector('textarea[placeholder^="Write"]',{timeout:40000});return p};
const A=await open(a),B=await open(b);const texts=()=>[...document.querySelectorAll('[data-message-id]')].map(e=>e.innerText.split('\n')[0]);
for(let i=1;i<=50;i++){await A.fill('textarea[placeholder^="Write"]','line '+i);await A.keyboard.press('Enter');await A.waitForTimeout(40)}await B.waitForTimeout(4000);
const want=Array.from({length:50},(_,i)=>'line '+(i+1));const eq=(l)=>JSON.stringify(l.filter(t=>t.startsWith('line')))===JSON.stringify(want);
console.log(eq(await A.evaluate(texts))&&eq(await B.evaluate(texts))?'PASS':'FAIL','two: 50 fast messages, once and in order on both sides');
// stored without a broadcast, exactly like a reply from a notification
await B.reload();await B.waitForSelector('[data-message-id]');await B.waitForTimeout(5000);
const r=await A.evaluate(async([main,s])=>{const w=document.createElement('iframe');window.MestaNative=undefined;const q=[JSON.stringify({conversationId:main,text:'from the notification',clientMessageId:crypto.randomUUID()})];let done;const res=new Promise(r=>done=r);w.src='about:blank';document.body.append(w);w.contentWindow.MestaNative={};w.remove();
 return 'n/a'},[main,a]);
const c=await A.context().newPage();await c.addInitScript(([main])=>{const q=[JSON.stringify({conversationId:main,text:'from the notification',clientMessageId:crypto.randomUUID()})];window.MestaNative={takeAction:(k)=>k==='reply'?(q.shift()??null):null,replyResult:(i,t,ok)=>{window.__result=ok}}},[main]);
await c.goto('http://localhost:4173/reply.html');await c.waitForFunction('window.__result!==undefined',null,{timeout:20000});const t0=Date.now();
let got=-1;for(let i=0;i<60;i++){if((await B.evaluate(texts)).includes('from the notification')){got=Date.now()-t0;break}await B.waitForTimeout(100)}
console.log(got>=0?'PASS':'FAIL','two: a notification reply shows in the other open chat',got,'ms');await br.close();process.exit(0);
