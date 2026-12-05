import {makeRuntime} from '../../bridge.mjs';
export default async function handler(req){
  const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow'};
  try {
    const bridge=await makeRuntime(key=>globalThis.Netlify?.env.get(key)??process.env[key]);
    let body;
    if(req.method==='POST'){
      const raw=await req.text();
      if(raw.length>1024)return Response.json({error:'INVALID_REQUEST',execute:false},{status:400,headers});
      try{body=JSON.parse(raw);}catch{return Response.json({error:'INVALID_REQUEST',execute:false},{status:400,headers});}
    }
    const result=await bridge({method:req.method,authorization:req.headers.get('authorization'),body});
    return Response.json(result.data,{status:result.status,headers});
  }catch{return Response.json({error:'PILOT_UNAVAILABLE',execute:false,production_enabled:false},{status:503,headers});}
}
export const config={path:'/api/qwen'};
