import {makeRuntime} from '../bridge.mjs';
export default async function handler(req,res){
  res.setHeader('Cache-Control','no-store');
  res.setHeader('X-Robots-Tag','noindex, nofollow');
  try {
    const bridge=await makeRuntime(key=>process.env[key]);
    const result=await bridge({method:req.method,authorization:req.headers.authorization,body:req.body});
    return res.status(result.status).json(result.data);
  }catch{return res.status(503).json({error:'PILOT_UNAVAILABLE',execute:false,production_enabled:false});}
}
