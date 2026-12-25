// usage: node cdp.mjs <expression>   prints the awaited result
const list = await (await fetch('http://127.0.0.1:9222/json')).json();
const page = list.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
ws.send(JSON.stringify({ id: 1, method: 'Runtime.evaluate', params: { expression: process.argv[2], awaitPromise: true, returnByValue: true, userGesture: true } }));
const msg = await new Promise((ok) => { ws.onmessage = (e) => { const m = JSON.parse(e.data); if (m.id === 1) ok(m); }; setTimeout(() => ok({ timeout: 1 }), 20000); });
console.log(msg.result?.result?.value ?? JSON.stringify(msg.result?.exceptionDetails ?? msg)); ws.close(); process.exit(0);
