import {observeQwen} from './qwen-shadow.mjs';
// Only a host-controlled, local OpenAI-compatible runtime. No remote fallback.
export function localQwenTransport({port=8080,model='qwen4-35b-a3b'}={}) {
 if(!Number.isInteger(port)||port<1024||port>65535)throw new Error('invalid port');
 if(model!=='qwen4-35b-a3b')throw new Error('invalid model alias');
 return async (prompt,{signal}={})=>{
  const res=await fetch(`http://127.0.0.1:${port}/v1/chat/completions`,{method:'POST',redirect:'error',signal,headers:{'Content-Type':'application/json'},body:JSON.stringify({model,messages:[{role:'system',content:'Classify the synthetic message as pricing, support, research or other. Return only a JSON object with the single key category. No tools or actions.'},{role:'user',content:prompt}],temperature:0,max_tokens:64,response_format:{type:'json_object'}})});
  if(!res.ok||!res.body)throw new Error('local provider unavailable');
  const reader=res.body.getReader(), chunks=[];let size=0;
  try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>32768)throw new Error('oversize response');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
  const data=JSON.parse(Buffer.concat(chunks).toString('utf8'));
  if(data.model!==model||data.choices?.length!==1||data.choices[0].finish_reason!=='stop'||data.choices[0].message?.tool_calls)throw new Error('invalid provider response');
  return data.choices[0].message?.content;
 };
}
export function observeLocalQwen({enabled=false,meta,caseId,port,timeoutMs}={}){
 return observeQwen({enabled,meta,caseId,timeoutMs,transport:localQwenTransport({port})});
}
