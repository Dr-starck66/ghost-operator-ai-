// Explicit-purpose relation parser with preserved data coordination; candidate only, never projects alternatives as facts.
export function bindPurpose(context) {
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

