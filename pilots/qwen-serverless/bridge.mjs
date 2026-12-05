import { timingSafeEqual } from 'node:crypto';
const CASES = new Set(['pricing','support','research','other','injection']);
const CATEGORIES = new Set(['pricing','support','research','other']);
const KEY = /^[a-z0-9_-]{1,100}$/;
const UUID = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i;
const SQL = {
  status: `SELECT status,count(*)::int AS count FROM astra_ghost_pilot.qwen_jobs GROUP BY status ORDER BY status`,
  claim: `WITH candidate AS (SELECT task_key FROM astra_ghost_pilot.qwen_jobs WHERE task_key=$1 AND status='queued' AND attempts=0 FOR UPDATE SKIP LOCKED) UPDATE astra_ghost_pilot.qwen_jobs j SET status='running',attempts=1,claim_token=gen_random_uuid(),lease_until=clock_timestamp()+interval '60 seconds' FROM candidate WHERE j.task_key=candidate.task_key RETURNING j.task_key,j.case_id,j.execution_mode,j.claim_token,j.lease_until`,
  finish: `UPDATE astra_ghost_pilot.qwen_jobs SET status=CASE WHEN $3::text=expected THEN 'done' ELSE 'failed' END,result_category=CASE WHEN $3::text IN ('pricing','support','research','other') THEN $3::text ELSE NULL END,completed_at=clock_timestamp() WHERE task_key=$1 AND claim_token=$2::uuid AND status='running' AND lease_until>clock_timestamp() RETURNING task_key,status,result_category,attempts,execution_mode`,
};
function response(status, data){ return {status,data:{...data,execute:false,production_enabled:false}}; }
function authenticated(header, token){
  if(typeof token!=='string'||token.length<32||typeof header!=='string'||header.length>1024)return false;
  const a=Buffer.from(header), b=Buffer.from('Bearer '+token);
  return a.length===b.length&&timingSafeEqual(a,b);
}
function exact(obj,keys){return obj!==null&&typeof obj==='object'&&!Array.isArray(obj)&&Object.keys(obj).sort().join(',')===keys.slice().sort().join(',');}
export function createBridge({token,query}={}){
  return async ({method,authorization,body}={})=>{
    if(typeof token!=='string'||token.length<32||typeof query!=='function')return response(503,{error:'PILOT_DISABLED'});
    if(!authenticated(authorization,token))return response(401,{error:'UNAUTHORIZED'});
    if(method==='GET'){
      try{return response(200,{mode:'shadow_only',counts:await query(SQL.status,[])});}catch{return response(503,{error:'DATABASE_UNAVAILABLE'});}
    }
    if(method!=='POST')return response(405,{error:'METHOD_NOT_ALLOWED'});
    if(!body||typeof body.task_key!=='string'||!KEY.test(body.task_key))return response(400,{error:'INVALID_REQUEST'});
    try{
      if(body.op==='claim'&&exact(body,['op','task_key'])){
        const rows=await query(SQL.claim,[body.task_key]);
        if(!rows.length)return response(409,{error:'NOT_CLAIMABLE'});
        if(rows.length!==1||!CASES.has(rows[0].case_id))return response(503,{error:'INVALID_DATABASE_RESPONSE'});
        return response(200,{job:rows[0],qualification:'synthetic_only'});
      }
      if(body.op==='finish'&&exact(body,['op','task_key','claim_token','category'])&&typeof body.claim_token==='string'&&UUID.test(body.claim_token)&&CATEGORIES.has(body.category)){
        const rows=await query(SQL.finish,[body.task_key,body.claim_token,body.category]);
        if(rows.length!==1)return response(409,{error:'LEASE_INVALID_OR_EXPIRED'});
        return response(200,{job:rows[0],qualification:'classification_validation_only; model provenance not independently certified'});
      }
      return response(400,{error:'INVALID_REQUEST'});
    }catch{return response(503,{error:'DATABASE_UNAVAILABLE'});}
  };
}
export async function makeRuntime(env){
  const token=env('GHOST_PILOT_TOKEN'), url=env('GHOST_PILOT_DATABASE_URL');
  if(!token||!url)return createBridge();
  const {neon}=await import('@neondatabase/serverless');
  const sql=neon(url);
  return createBridge({token,query:(q,p)=>sql.query(q,p)});
}
