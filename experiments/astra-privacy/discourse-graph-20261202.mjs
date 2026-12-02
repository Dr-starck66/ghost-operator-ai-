// Local candidate coreference graph. Not a legal finding; UTF-16 source offsets.
import {bindPurpose} from './purpose-binding-coordination-20261202.mjs';
function discourseGraph(text, bindPurpose) {
  if(typeof text!=="string"||text.length>100000)throw Error("unsupported document");
  // Offsets are UTF-16. No cross-document state or transitive reference substitution.
  const sentences=[];const re=/[^.!?\n]+(?:[.!?]+|(?=\n)|$)/g;
  for(const m of text.matchAll(re)){const raw=m[0],lead=raw.length-raw.trimStart().length,s=raw.trim();if(s)sentences.push({index:sentences.length,start:m.index+lead,length:s.length,text:s})}
  const nodes=[],edges=[],events=[],refs=[];
  const span=(s,start,length)=>({start:s.start+start,length});
  const add=(kind,s,offset,length,extra={})=>{const n={id:"n"+nodes.length,kind,sentence:s.index,span:span(s,offset,length),...extra};nodes.push(n);return n};
  const actionRx=/^(?<actor>we|the controller|our app|our company|our service)\s+(?:also\s+)?(?:(?<modal>may|can|will|must|shall|do not|will not|must not|shall not|never)\s+)?(?:also\s+)?(?<action>collect|use|process|share|disclose|retain|store|receive|obtain|delete|sell|protect|gather)\s+/id;
  const dataRx=/^(?:(?:your|the|an alternate|an alternative|a|an|certain)\s+)?(?:precise geolocation information|device location data|device information|device data|location information|location data|personal information|personal data|contact information|contact data|email address(?:es)?|phone numbers?|ip address(?:es)?|account information|account data|usage information|usage data|payment information|payment details|anonymized information|anonymous data|cookies|information|data)(?:\s+(?:and|or)\s+(?:(?:your|the|an alternate|a|an|certain)\s+)?(?:email address(?:es)?|phone numbers?|contact information|personal information|device data|location data))?(?=$|[\s.,;])/i;
  const referenceRx=/\b(this information|these data|this data|such information|such data|these purposes|this purpose|such purposes|these partners|our partners|these third parties|these companies)\b/gi;
  const kindOf=x=>/purpose/i.test(x)?"purpose":/partners|parties|companies/i.test(x)?"recipient":"data";
  const barrier=/^\s*(?:[A-Z][A-Z\s\d:&-]{7,}|(?:\d+\.)+\s+\S+|(?:privacy policy|data retention|children's privacy|security|your rights)\s*:)\s*$/;
  function actorNorm(s){return /^(we|the controller|our company)$/i.test(s)?"controller":s.toLowerCase()}
  for(const s of sentences){
    const t=s.text,act=actionRx.exec(t), prior=sentences[s.index-1],prevNodes=prior?nodes.filter(n=>n.sentence===prior.index&&n.explicit===true):[];
    const gap=prior?text.slice(prior.start+prior.length,s.start):"";
    const tableLike=/\b(?:Data Source Legal basis|Purpose for which data is used|Entity name Services performed Entity location)\b/i.test(text);
    const blocked=!prior||tableLike||t.length>300||prior.length>300||/\S/.test(gap)||/\n\s*\n/.test(gap)||barrier.test(prior.text)||barrier.test(t);
    const currentRefs=[];
    for(const m of t.matchAll(referenceRx)){
      const kind=kindOf(m[0]),node=add("reference",s,m.index,m[0].length,{target_kind:kind});
      // Resolve only within the previous sentence, using explicitly introduced mentions.
      let candidates=blocked?[]:prevNodes.filter(n=>n.kind===kind);
      if(kind==="recipient")candidates=candidates.filter(n=>/^(?:our )?(?:social media and analytics |advertising |business |third.party )?partners$/i.test(text.slice(n.span.start,n.span.start+n.span.length))&&/partners/i.test(m[0])||/third parties/i.test(m[0])&&/third parties/i.test(text.slice(n.span.start,n.span.start+n.span.length))||/companies/i.test(m[0])&&/companies/i.test(text.slice(n.span.start,n.span.start+n.span.length)));
      if(kind==="purpose"){const purposeActor=act?.groups.actor??/^for (?:this purpose|these purposes|such purposes)\s*,?\s*(we|the controller|our company)\b/i.exec(t)?.[1];candidates=purposeActor?candidates.filter(n=>n.actor===actorNorm(purposeActor)):[];}
      // A local explicit mention in the same sentence can compete; no forward binding.
      const earlier=t.slice(0,m.index);
      const competing=kind==="data"&&/\b(?:personal (?:data|information)|contact information|email address|phone number|device data|location data|payment details|(?:collect|use|share|process|obtain|receive)\s+(?:your\s+|the\s+)?(?:information|data))\b/i.test(earlier);
      const sameKindRefs=[...t.matchAll(referenceRx)].filter(x=>kindOf(x[0])===kind).length;
      const resolved=candidates.length===1&&!competing&&sameKindRefs===1;
      const rec={reference:node.id,sentence:s.index,kind,span:node.span,antecedent:resolved?candidates[0].id:null,status:resolved?"CANDIDATE_REVIEW":competing?"LOCAL_COMPETITOR":blocked?"BOUNDARY":candidates.length>1?"AMBIGUOUS":"NO_EXPLICIT_ANTECEDENT",candidate_count:candidates.length};
      if(resolved)edges.push({from:node.id,to:candidates[0].id,type:"possible_coreference",status:"REVIEW_REQUIRED"});
      refs.push(rec);currentRefs.push(rec);
    }
    // Existing purpose parser is reused unchanged. Keep exact source spans.
    const parsed=bindPurpose(t);
    let explicitData=null,explicitPurpose=null,recipient=null;
    if(parsed.length===1){
      const p=parsed[0],owner=actorNorm(p.actor==="we"?"we":p.actor);
      explicitData=add("data",s,p.object_span.start,p.object_span.length,{explicit:true,actor:owner,group:p.data_group?.operator??"single",types:p.data_group?.members.map(x=>x.type)??[p.object]});
      explicitPurpose=add("purpose",s,p.purpose_span.start,p.purpose_span.length,{explicit:true,actor:owner,category:p.purpose_category});
      if(p.recipient_span)recipient=add("recipient",s,p.recipient_span.start,p.recipient_span.length,{explicit:true,actor:owner});
      events.push({sentence:s.index,actor:owner,action:p.action,polarity:p.polarity,modality:p.modality,data:explicitData.id,purpose:explicitPurpose.id,recipient:recipient?.id??null,scope:p.scope,status:"CANDIDATE_REVIEW"});
    }else if(act){
      const rest=t.slice(act[0].length),d=dataRx.exec(rest),owner=actorNorm(act.groups.actor);
      // The entire explicit noun group is kept; no claim that its qualifiers are resolved.
      if(d&&!/\b(?:this|these|such)\b/i.test(d[0])){
        let end=act[0].length+d[0].length;
        const tail=t.slice(end);
        const qual=/^(?:\s+(?:about|from|such as)\s+[^.;\n]+?)(?=\s+(?:for|in order to|to|when|if|unless|depending on|with (?:our|third))\b|[.;]|$)/i.exec(tail);
        if(qual)end+=qual[0].length;
        const remaining=t.slice(end);
        // Reject ambiguous additional explicit data expressions unless captured as group.
        if(!/^\s*(?:,|:|\band\b|\bor\b|\bthat\b|\bwhich\b|\bwe\b|\bincluding\b)/i.test(remaining)&&!/[():]/.test(t)){
          explicitData=add("data",s,act[0].length,end-act[0].length,{explicit:true,actor:owner,group:/\bor\b/i.test(t.slice(act[0].length,end))?"or":/\band\b/i.test(t.slice(act[0].length,end))?"and":"unspecified"});
        }
      }
      const rp=/\bwith\s+(?<r>(?:our\s+)?(?:social media and analytics\s+|advertising\s+|business\s+|third.party\s+)?partners|third parties|third.party companies)\b/id.exec(t);
      if(rp&&/^(share|disclose|sell)$/.test(act.groups.action.toLowerCase()))recipient=add("recipient",s,rp.indices.groups.r[0],rp.groups.r.length,{explicit:true,actor:owner});
      const dr=currentRefs.find(r=>r.kind==="data"&&r.span.start===s.start+act[0].length),pr=currentRefs.find(r=>r.kind==="purpose");
      // Preserve an explicit coordinated goal even when the data antecedent is unknown.
      // This is a purpose mention, not a fully grounded processing event.
      const directPurpose=/^(?:this information|this data|these data|such information|such data)\s+(?:in order to|to)\s+(?<p>[^.!?;]+?)[.!?;]?$/id.exec(rest);
      if(directPurpose&&!/\b(?:if|unless|when|except|where|subject to)\b/i.test(directPurpose.groups.p)&&!/[;()]/.test(t)&&!tableLike&&t.length<=300&&/^(?:analyze|analyse|improve|provide|make|deliver|send|protect|prevent|support|process|comply|verify|maintain|operate|develop)\b/i.test(directPurpose.groups.p)){
        explicitPurpose=add("purpose",s,act[0].length+directPurpose.indices.groups.p[0],directPurpose.groups.p.length,{explicit:true,actor:owner,group:"verbatim_goal"});
      }
      if((dr?.antecedent||pr?.antecedent)&&!/[;()]/.test(t)&&!tableLike){
        const purposeMatch=/\b(?:in order to|to|for)\s+(?<p>[^.!?;]+?)[.!?;]?$/id.exec(rest);
        if(purposeMatch&&!explicitPurpose&&!pr&&!/\b(?:if|unless|when|except|where|subject to|and|or|but)\b/i.test(purposeMatch.groups.p)&&/^(?:provide|make|deliver|send|protect|prevent|improve|support|process|comply|verify|maintain|operate|marketing|advertising|security|analytics)\b/i.test(purposeMatch.groups.p)){
          explicitPurpose=add("purpose",s,act[0].length+purposeMatch.indices.groups.p[0],purposeMatch.groups.p.length,{explicit:true,actor:owner});
        }
        const dataNode=explicitData?.id??dr?.antecedent??null,purposeNode=explicitPurpose?.id??pr?.antecedent??null;
        if(dataNode&&purposeNode)events.push({sentence:s.index,actor:owner,action:act.groups.action.toLowerCase(),polarity:!/\b(?:not|never)\b/i.test(act.groups.modal??""),modality:/must|shall/i.test(act.groups.modal??"")?"obligation":/^(may|can)$/i.test(act.groups.modal??"")?"permission":"practice",data:dataNode,purpose:purposeNode,recipient:recipient?.id??null,scope:"UNRESOLVED",status:"CANDIDATE_REVIEW",reference_based:true});
      }
    }
  }
  return {sentences:sentences.map(({text,...x})=>x),nodes,edges,refs,events};
}
export const graph = text => discourseGraph(text, bindPurpose);
