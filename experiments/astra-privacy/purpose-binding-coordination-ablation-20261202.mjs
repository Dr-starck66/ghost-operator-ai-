// Coordinated data expressions are candidate members only, not inferred individual events.
import {readFileSync} from 'node:fs';
// Explicit-purpose relation parser with preserved data coordination; candidate only, never projects alternatives as facts.
function bindPurpose(context) {
  // Research candidate extraction: complete bounded clause, no implicit actor resolution.
  const actors={"we":"we","the controller":"we","our company":"we","our app":"app","our service":"service","third parties":"third_parties","advertisers":"advertiser","service providers":"service_providers"};
  const data={"personal information":"personal_info","personal data":"personal_info","contact information":"contact_information","contact data":"contact_information","email address":"email","email addresses":"email","phone number":"phone_number","device information":"device","device data":"device","location information":"location","location data":"location","precise geolocation information":"fine_location","ip address":"ip_address","ip addresses":"ip_address","account information":"account","account data":"account","usage data":"usage_data","usage information":"usage_data","cookies":"cookie","anonymous data":"non_personal_info","anonymized information":"non_personal_info","data about your age":"age","information":"generic_information","administrator data":"administrator_data"};
  const verbs={"collect":"collect","use":"use","process":"process","share":"share","disclose":"disclose","retain":"retain","store":"store","delete":"delete","sell":"sell","gather":"collect","collects":"collect","uses":"use","shares":"share","processes":"process","discloses":"disclose","stores":"store","retains":"retain"};
  const recipients={"third parties":"third_parties","advertisers":"advertiser","service providers":"service_providers","our service providers":"service_providers","our advertising partners":"advertiser","business partners":"business_partners"};
  const scopes={"based on your consent":"consent","with your consent":"consent","if you consent":"consent","unless you consent":"not_consent","if you do not consent":"not_consent","in accordance with your preferences":"preferences","unless required by law":"not_required_by_law","if required by law":"required_by_law"};
  const alt=d=>Object.keys(d).sort((a,b)=>b.length-a.length).map(x=>x.replace(/[.*+?^${}()|[\]\\]/g,"\\$&")).join("|");
  const modal="must not|shall not|do not|does not|will not|never|must|shall|may|can|will";
  const itemPattern=`(?:(?:your|the|an alternate|an alternative|a|an)\\s+)?(?:${alt(data)})`;
  const itemRx=new RegExp(`^(?:(?:your|the|an alternate|an alternative|a|an)\\s+)?(?<term>${alt(data)})$`,"id");
  const re=new RegExp(`^(?<actor>${alt(actors)})\\s+(?:(?<modal>${modal})\\s+)?(?<action>${alt(verbs)})\\s+(?<data>${itemPattern}(?:\\s+(?:and|or)\\s+${itemPattern})?)(?:\\s+(?:with|to)\\s+(?<recipient>${alt(recipients)}))?\\s+(?<marker>in order to|for the purposes? of|for|to)\\s+(?<purpose>.+)$`,"id");
  const suffix=new RegExp(`\\s+(?<scope>${alt(scopes)})$`,"id");
  const infinitive=/^(?:provide|deliver|improve|protect|secure|prevent|detect|verify|authenticate|identify|determine|send|personalize|personalise|customize|customise|comply|fulfill|fulfil|process|complete|support|maintain|operate|respond|measure|analyze|analyse|target|display|show|develop|conduct|boost|help|contact|enable|facilitate)\b/i;
  const nominal=/^(?:advertising|marketing|analytics|security|research|authentication|fraud prevention|legal compliance|personalization|personalisation|account security|service delivery|billing|customer support|any purpose|their own direct marketing purposes|cross-contextual behavioral advertising)\b/i;
  const tax=[["advertising",/^(?:advertising|marketing|their own direct marketing purposes|target ads|provide cross-contextual behavioral advertising)$/i],["analytics",/^(?:analytics|research)$/i],["security",/^(?:security|account security|fraud prevention|boost account security|protect your account|prevent fraud)$/i],["legal",/^(?:legal compliance|comply with (?:the law|our legal obligations))$/i],["personalization",/^(?:personalization|personalisation)$/i],["service",/^(?:service delivery|customer support|provide (?:our|the) services|provide you with (?:our|the) services)$/i],["payment",/^(?:billing|process payments|complete transactions)$/i],["any",/^any purpose$/i]];
  const output=[];
  for(const seg of context.matchAll(/[^.!?\n;]+(?:[.!?;]|$)/g)){
    const raw=seg[0],lead=raw.length-raw.trimStart().length,source=raw.trim().replace(/[.!?;]$/,"").trimEnd();
    if(!source)continue;
    const m=re.exec(source);if(!m)continue;
    const g=m.groups,lower=x=>x?.toLowerCase(),actor=actors[lower(g.actor)],action=verbs[lower(g.action)],parts=g.data.split(/\s+(and|or)\s+/i),operator=parts.length===1?"single":parts.length===3?lower(parts[1]):"unknown";
    if(operator==="unknown")continue;
    const group=parts.length===1?[parts[0]]:[parts[0],parts[2]],members=[];
    for(const text of group){const im=itemRx.exec(text);if(!im)break;const start=seg.index+lead+m.indices.groups.data[0]+g.data.indexOf(text);members.push({type:data[lower(im.groups.term)],span:{start,length:text.length}})}
    if(members.length!==group.length||new Set(members.map(x=>x.type)).size!==members.length)continue;
    const object=operator==="single"?members[0].type:null;
    let purpose=g.purpose,scope=null;
    const sm=suffix.exec(purpose);if(sm){scope={type:scopes[lower(sm.groups.scope)],text:sm.groups.scope,start:seg.index+lead+m.indices.groups.purpose[0]+sm.indices.groups.scope[0],length:sm.groups.scope.length};purpose=purpose.slice(0,sm.index).trimEnd()}
    if(!purpose||purpose.length>160||/[,:()]/.test(purpose)||/\b(?:and|or|but|if|unless|except|when|where|only|solely|subject to|including|such as|which|who|that|as described|as required|based on|in accordance with|with your consent)\b/i.test(purpose))continue;
    if(/\b(?:we|they|he|she|our partners|third parties)\s+(?:may|will|must|collect|use|share|process|retain|disclose)\b/i.test(purpose))continue;
    const marker=lower(g.marker);
    if((marker==="to"||marker==="in order to")&&!infinitive.test(purpose))continue;
    if(marker==="for"&&!nominal.test(purpose))continue;
    if(g.recipient&&!["share","disclose","sell"].includes(action))continue;
    const mod=lower(g.modal)||"",polarity=!/not|never/.test(mod),modality=/must|shall/.test(mod)?"obligation":/^(may|can)$/.test(mod)?"permission":"practice";
    const start=seg.index+lead,pStart=start+m.indices.groups.purpose[0],cat=tax.find(([_,rx])=>rx.test(purpose))?.[0]??"unknown";
    const span=k=>({start:start+m.indices.groups[k][0],length:g[k].length});
    output.push({actor,action,object,data_group:{operator,members},recipient_span:g.recipient?span("recipient"):null,recipient:g.recipient?recipients[lower(g.recipient)]:null,modality,polarity,purpose_category:cat,scope:scope?.type??"not_explicit",evidence:{start,length:source.length},actor_span:span("actor"),action_span:span("action"),object_span:span("data"),purpose_span:{start:pStart,length:purpose.length},scope_span:scope?{start:scope.start,length:scope.length}:null,status:"CANDIDATE_REVIEW"});
  }
  return output;
}


function run(pairCSV,contextCSV) {
  function parse(s){let rows=[],row=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++;}else if(q||!v)q=!q;else v+=c;}else if(c===','&&!q){row.push(v);v="";}else if(c==='\n'&&!q){row.push(v.replace(/\r$/,""));rows.push(row);row=[];v="";}else v+=c;}if(v||row.length){row.push(v);rows.push(row)}return rows}
  const pairs=parse(pairCSV).slice(1).filter(x=>Number(x[6])>=0), contexts=parse(contextCSV).slice(1),map=new Map();
  for(const x of contexts)for(const [id,t] of [[x[4],x[2]],[x[5],x[3]]]){const k=x[1]+"\0"+id;if(!map.has(k))map.set(k,new Set());map.get(k).add(t)}
  const get=(doc,id)=>{let v=map.get(doc+"\0"+id);if(!v||v.size!==1)throw Error("missing or ambiguous context");return [...v][0]};
  const alias={personal_info:"personal_data",personal_information:"personal_data",device:"device_data",location:"location_data",email:"email_address",ip:"ip_address",contact_information:"contact_data",account:"account_data"};
  const edge={email_address:"personal_data",contact_data:"personal_data",account_data:"personal_data",device_data:"personal_data",location_data:"personal_data",ip_address:"personal_data",cookie:"personal_data",online_identifier:"personal_data",pseudonymized_data:"personal_data"};
  const norm=x=>alias[x]??x, rel=(a,b)=>{a=norm(a);b=norm(b);return a===b?1:edge[a]===b?2:edge[b]===a?3:0};
  const purpose=/\b(?:for (?:the )?purposes? of|in order to|so (?:that|as to)|for (?:advertising|marketing|analytics|security|research|authentication|fraud prevention|legal compliance|personalization|personalisation)|(?:collect|use|process|share|retain|store|disclose)\b[^.!?;\n]{0,100}?\bto)\s*[^.!?;\n]{3,160}/gi;
  const condition=/\b(?:if|unless|except(?: when| where| for)?|only when|only if|provided that|subject to|depending on|when|where)\s+[^.!?;\n]{3,160}/gi;
  const tax=[/\b(advertis\w*|market\w*|promot\w*|targeting)\b/i,/\b(analyt\w*|statistic\w*|research|measure\w*)\b/i,/\b(secur\w*|fraud|abus\w*|protect\w*)\b/i,/\b(law|legal|regulat\w*|complian\w*)\b/i,/\b(personali[sz]\w*|customi[sz]\w*|preferenc\w*)\b/i,/\b(service\w*|product\w*|support|account|function\w*)\b/i,/\b(payment\w*|transaction\w*|purchas\w*|billing)\b/i];
  const features=t=>{let p=[...t.matchAll(purpose)].map(m=>m[0]),c=[...t.matchAll(condition)].map(m=>m[0]);return {p,c,tax:tax.map(re=>p.some(s=>re.test(s))),restrict:/\b(only|solely|exclusively|unless|except)\b/i.test(t),neg:/\b(?:never|not|no longer|do not|does not|cannot)\b/i.test(t),consent:/\b(consent|opt.in|opt.out|permission)\b/i.test(t),anon:/\b(anonym\w*|aggregat\w*|de.identif\w*)\b/i.test(t),law:/\b(law|legal|statutory|regulat\w*)\b/i.test(t)}};
  const words=t=>new Set(t.toLowerCase().match(/[a-z]{3,}/g)||[]),jac=(a,b)=>{let n=[...a].filter(x=>b.has(x)).length;return n/(new Set([...a,...b]).size||1)};
  const hash=s=>{let h=2166136261;for(const c of s)h=Math.imul(h^c.codePointAt(0),16777619)>>>0;return h};
  const boundContexts=new Map(), bindings=[], matched=[];
  const bget=(doc,id,t)=>{const k=doc+'\0'+id;if(!boundContexts.has(k))boundContexts.set(k,{id,bindings:bindPurpose(t)});return boundContexts.get(k).bindings};
  const rows=pairs.map(x=>{let [a,b]=[x[2],x[3]].map(t=>t.slice(1,-1).split(",").map(t=>t.trim())),ta=get(x[1],x[4]),tb=get(x[1],x[5]);if(a[1]==="not collect"){[a,b]=[b,a];[ta,tb]=[tb,ta]}if(a[1]!=="collect"||b[1]!=="not collect"||a.length!==4||b.length!==4)throw Error("tuple");
    let r=rel(a[2],b[2]),actor=a[0]===b[0],known=a[0]!=="unspecified entity",subset=b[3]==="no condition"||b[3].split(" and ").every(z=>a[3].split(" and ").includes(z)),fa=features(ta),fb=features(tb);
    const base=[actor,known,b[0]!=="unspecified entity",r===1,r===2,r===3,a[3]===b[3],b[3]==="no condition",a[3]==="no condition",subset,a[3].includes("consent"),b[3].includes("consent"),a[3].includes("third party"),b[3].includes("third party")].map(Number);
    const ctx=[!!fa.p.length,!!fb.p.length,!!fa.c.length,!!fb.c.length,fa.tax.some((v,i)=>v&&fb.tax[i]),fa.tax.some(Boolean)&&fb.tax.some(Boolean)&&!fa.tax.some((v,i)=>v&&fb.tax[i]),fa.restrict,fb.restrict,fa.neg,fb.neg,fa.consent,fb.consent,fa.anon,fb.anon,fa.law,fb.law,ta===tb, ...fa.tax,...fb.tax].map(Number).concat([jac(words(ta),words(tb))]);
    const posID=x[2].includes(",  not collect,")?x[5]:x[4],negID=posID===x[4]?x[5]:x[4];
    // Use oriented source IDs from the actual original action (not data or label).
    const reversed=x[2].slice(1,-1).split(",")[1].trim()==="not collect";
    const ra=bget(x[1],reversed?x[5]:x[4],ta),rb=bget(x[1],reversed?x[4]:x[5],tb);
    const aa=ra.filter(t=>t.actor===a[0]&&t.action==="collect"&&(t.object===a[2]||t.data_group.members.some(m=>m.type===a[2]))&&t.polarity===true);
    const bb=rb.filter(t=>t.actor===b[0]&&t.action==="collect"&&(t.object===b[2]||t.data_group.members.some(m=>m.type===b[2]))&&t.polarity===false);
    const knownA=aa.filter(t=>t.purpose_category!=="unknown"),knownB=bb.filter(t=>t.purpose_category!=="unknown");
    const shared=knownA.some(p=>knownB.some(q=>p.purpose_category===q.purpose_category));
    const anyNeg=knownB.some(t=>t.purpose_category==="any");
    const different=knownA.length>0&&knownB.length>0&&!shared&&!anyNeg;
    const bound=[aa.length>0,bb.length>0,knownA.length>0,knownB.length>0,shared,anyNeg,different,aa.some(t=>t.scope!=="not_explicit"),bb.some(t=>t.scope!=="not_explicit"),aa.some(p=>bb.some(q=>p.scope!=="not_explicit"&&p.scope===q.scope))].map(Number);
    matched.push({id:Number(x[0]),positive:aa,negative:bb});
    return {id:Number(x[0]),doc:x[1],y:Number(Number(x[6])>0),split:hash(x[1])%4===0?"test":"dev",base,ctx,bound,old:actor&&r!==0,priority:actor&&known&&(r===1||r===2)&&subset};
  });
  const dev=rows.filter(r=>r.split==="dev"),test=rows.filter(r=>r.split==="test");
  // Fixed logistic model: L2 penalty .03, 600 full batch steps, step .2.
  // Choose F1 threshold using 3-fold document-group OOF on development only.
  const vector=(r,mode)=>mode==="structured"?r.base:mode==="context"?r.base.concat(r.ctx):r.base.concat(r.ctx,r.bound);
  const sigmoid=x=>1/(1+Math.exp(-Math.max(-40,Math.min(40,x))));
  function fit(rs,mode){const n=vector(rs[0],mode).length,w=Array(n+1).fill(0);for(let t=0;t<600;t++){let g=Array(n+1).fill(0);for(const r of rs){const x=vector(r,mode),e=sigmoid(w[0]+x.reduce((s,v,i)=>s+v*w[i+1],0))-r.y;g[0]+=e;for(let i=0;i<n;i++)g[i+1]+=e*x[i]}for(let i=0;i<=n;i++)w[i]-=.2*(g[i]/rs.length+(i?.03*w[i]:0))}return w}
  function pred(r,w,mode){return sigmoid(w[0]+vector(r,mode).reduce((s,v,i)=>s+v*w[i+1],0))}
  function metric(rs,p){let tp=0,fp=0,tn=0,fn=0;for(let i=0;i<rs.length;i++){if(rs[i].y){if(p[i])tp++;else fn++}else if(p[i])fp++;else tn++}return {tp,fp,tn,fn,precision:tp+fp?tp/(tp+fp):null,recall:tp/(tp+fn),f1:2*tp/(2*tp+fp+fn)}}
  const out={split:{dev:dev.length,test:test.length,devDocs:new Set(dev.map(r=>r.doc)).size,testDocs:new Set(test.map(r=>r.doc)).size},baseline:{old:metric(test,test.map(r=>r.old)),priority:metric(test,test.map(r=>r.priority)),allPositive:metric(test,test.map(()=>true))},models:{},predictions:[]};
  const folds=dev.map(r=>Math.floor(hash(r.doc)/4)%3);
  for(const mode of ["structured","context","bound"]){let oof=Array(dev.length).fill(null);for(let k=0;k<3;k++){let w=fit(dev.filter((r,i)=>folds[i]!==k),mode);dev.forEach((r,i)=>{if(folds[i]===k)oof[i]=pred(r,w,mode)})}if(oof.some(x=>x===null))throw Error("fold");
    let best=null;for(let k=10;k<=90;k+=5){let t=k/100,m=metric(dev,oof.map(x=>x>=t));if(!best||m.f1>best.m.f1+1e-12||Math.abs(m.f1-best.m.f1)<1e-12&&t>best.threshold)best={threshold:t,m}}let w=fit(dev,mode),scores=test.map(r=>pred(r,w,mode));out.models[mode]={threshold:best.threshold,devOOF:best.m,test:metric(test,scores.map(x=>x>=best.threshold)),featureCount:w.length-1,weights:w};out.predictions.push({mode,rows:test.map((r,i)=>({id:r.id,label:r.y,score:scores[i],flag:scores[i]>=best.threshold}))})}
  const records=[...boundContexts.values()];
  out.coverage={contexts:records.length,contexts_with_binding:records.filter(r=>r.bindings.length>0).length,relations:records.reduce((s,r)=>s+r.bindings.length,0),pairs:matched.length,positive_side_match:matched.filter(r=>r.positive.length).length,negative_side_match:matched.filter(r=>r.negative.length).length,either_side_match:matched.filter(r=>r.positive.length||r.negative.length).length,both_sides_match:matched.filter(r=>r.positive.length&&r.negative.length).length};
  out.bindings=records.filter(r=>r.bindings.length);out.aligned=matched.filter(r=>r.positive.length||r.negative.length);
  return out;
}
console.log(JSON.stringify(run(readFileSync(process.argv[2],'utf8'),readFileSync(process.argv[3],'utf8')),null,2));
