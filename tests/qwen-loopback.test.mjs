import test from 'node:test';
import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import {once} from 'node:events';
import {observeLocalQwen,localQwenTransport} from '../server/qwen-loopback.mjs';
const base={enabled:true,meta:{workflow:'lead_research',estimatedCostUSD:0,sideEffects:false},caseId:'pricing'};
async function withServer(handler,fn){const s=createServer(handler);s.listen(0,'127.0.0.1');await once(s,'listening');try{await fn(s.address().port);}finally{s.closeAllConnections();await new Promise(r=>s.close(r));}}
const reply=(res,content='{"category":"pricing"}',model='qwen4-35b-a3b')=>res.end(JSON.stringify({model,choices:[{finish_reason:'stop',message:{content}}]}));
test('real loopback HTTP roundtrip, disabled and denied never call',async()=>{let calls=0;await withServer(async(req,res)=>{calls++;assert.equal(req.url,'/v1/chat/completions');let body='';for await(const c of req)body+=c;assert.equal(JSON.parse(body).model,'qwen4-35b-a3b');reply(res);},async port=>{assert.equal((await observeLocalQwen({...base,enabled:false,port})).reason,'disabled');assert.equal((await observeLocalQwen({...base,meta:{...base.meta,sideEffects:true},port})).reason,'host_policy');assert.equal(calls,0);assert.deepEqual(await observeLocalQwen({...base,port}),{mode:'shadow',accepted:true,category:'pricing',execute:false});assert.equal(calls,1);});});
test('redirect forbidden; mismatched identity and oversized output fail closed',async()=>{for(const handler of [(q,r)=>{r.writeHead(302,{Location:'http://example.com/'});r.end();},(q,r)=>reply(r,undefined,'different'),(q,r)=>r.end('x'.repeat(33000))])await withServer(handler,async port=>assert.equal((await observeLocalQwen({...base,port})).reason,'provider_unavailable'));});
test('invalid port and alternative model rejected',()=>{assert.throws(()=>localQwenTransport({port:'https://example.com'}));assert.throws(()=>localQwenTransport({model:'other'}));});
