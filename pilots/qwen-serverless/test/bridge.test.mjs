import test from 'node:test';
import assert from 'node:assert/strict';
import {createBridge} from '../bridge.mjs';
import netlify from '../netlify/functions/qwen.mjs';
const token='synthetic-test-secret-01234567890123456789', authorization='Bearer '+token;
const claim_token='00000000-0000-0000-0000-000000000001';
function make(rows=[]){let calls=[];return {calls,bridge:createBridge({token,query:async(...a)=>{calls.push(a);return rows;}})};}
const claim={op:'claim',task_key:'smoke'};
const finish={op:'finish',task_key:'smoke',claim_token,category:'pricing'};
test('disabled by default',async()=>assert.equal((await createBridge()({method:'GET',authorization})).status,503));
test('wrong credential never reaches SQL',async()=>{const f=make();assert.equal((await f.bridge({method:'GET',authorization:'Bearer no'})).status,401);assert.equal(f.calls.length,0);});
test('authenticated read-only status',async()=>{const f=make([{status:'done',count:1}]);const r=await f.bridge({method:'GET',authorization});assert.equal(r.status,200);assert.equal(r.data.execute,false);assert.equal(r.data.counts[0].count,1);assert.deepEqual(f.calls[0][1],[]);});
test('claim uses parameters and returns no action permission',async()=>{const f=make([{case_id:'pricing',task_key:'smoke',claim_token}]);const r=await f.bridge({method:'POST',authorization,body:claim});assert.equal(r.status,200);assert.equal(r.data.execute,false);assert.deepEqual(f.calls[0][1],['smoke']);});
test('duplicate claim is rejected',async()=>{const f=make();assert.equal((await f.bridge({method:'POST',authorization,body:claim})).status,409);});
test('wrong or expired lease is refused',async()=>{const f=make();assert.equal((await f.bridge({method:'POST',authorization,body:finish})).status,409);assert.deepEqual(f.calls[0][1],['smoke',claim_token,'pricing']);});
test('successful result is only a classification receipt',async()=>{const f=make([{status:'done',result_category:'pricing'}]);const r=await f.bridge({method:'POST',authorization,body:finish});assert.equal(r.status,200);assert.equal(r.data.production_enabled,false);assert.match(r.data.qualification,/not independently certified/);});
test('arbitrary prompts, commands, malformed keys and categories rejected',async()=>{const f=make();for(const body of [{...claim,prompt:'private'}, {...claim,op:'send_email'}, {...claim,task_key:"a';DROP TABLE"},{...finish,category:'execute'},{...finish,claim_token:'bad'},{...claim,url:'https://example.com'}])assert.equal((await f.bridge({method:'POST',authorization,body})).status,400);assert.equal(f.calls.length,0);});
test('database outage fails closed',async()=>{const b=createBridge({token,query:async()=>{throw new Error('private connection detail')}});const r=await b({method:'GET',authorization});assert.equal(r.status,503);assert.equal(r.data.error,'DATABASE_UNAVAILABLE');assert.equal(r.data.execute,false);});
test('Netlify actual Request/Response wrapper disabled with no credentials',async()=>{delete process.env.GHOST_PILOT_TOKEN;delete process.env.GHOST_PILOT_DATABASE_URL;const r=await netlify(new Request('https://example.test/api/qwen'));assert.equal(r.status,503);assert.equal(r.headers.get('X-Robots-Tag'),'noindex, nofollow');assert.equal((await r.json()).execute,false);});
