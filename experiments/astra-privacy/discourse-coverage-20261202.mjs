import {readFileSync} from 'node:fs';
import {graph} from './discourse-graph-20261202.mjs';
import {bindPurpose} from './purpose-binding-coordination-20261202.mjs';
function run(pairCSV,contextCSV,graph,bind){
 function parse(s){let rows=[],row=[],v="",q=false;for(let i=0;i<s.length;i++){const c=s[i];if(c==='"'){if(q&&s[i+1]==='"'){v+='"';i++;}else if(q||!v)q=!q;else v+=c;}else if(c===','&&!q){row.push(v);v="";}else if(c==='\n'&&!q){row.push(v.replace(/\r$/,""));rows.push(row);row=[];v="";}else v+=c;}if(v||row.length){row.push(v);rows.push(row)}return rows}
 const pairs=parse(pairCSV).slice(1).filter(x=>Number(x[6])>=0),m=new Map();for(const x of parse(contextCSV).slice(1))for(const [id,t] of [[x[4],x[2]],[x[5],x[3]]]){const k=x[1]+"\0"+id;if(m.has(k)&&m.get(k)!==t)throw Error("ambiguous context");m.set(k,t)}
 const keys=new Map();for(const x of pairs)for(const id of [x[4],x[5]])keys.set(x[1]+"\0"+id,id);
 let results=[],bad=0;for(const [key,id] of keys){const t=m.get(key);if(!t)throw Error("missing");const q=graph(t),original=bind(t);let byKind={};for(const r of q.refs){byKind[r.kind]??={total:0,linked:0};byKind[r.kind].total++;if(r.antecedent)byKind[r.kind].linked++}for(const n of q.nodes){if(n.span.start<0||n.span.length<1||n.span.start+n.span.length>t.length)bad++}
 for(const e of q.edges){const a=q.nodes.find(n=>n.id===e.from),b=q.nodes.find(n=>n.id===e.to);if(!a||!b||a.sentence!==b.sentence+1||!b.explicit)bad++}
 results.push({id,original:original.length,explicitEvents:q.events.filter(e=>!e.reference_based).length,referenceEvents:q.events.filter(e=>e.reference_based).length,byKind,refs:q.refs.filter(r=>r.antecedent).map(r=>({kind:r.kind,span:r.span,antecedent:q.nodes.find(n=>n.id===r.antecedent).span})),eventDetails:q.events.filter(e=>e.reference_based).map(e=>({...e,dataSpan:q.nodes.find(n=>n.id===e.data).span,purposeSpan:q.nodes.find(n=>n.id===e.purpose).span}))});
 }
 const byKind={};for(const r of results)for(const [k,v] of Object.entries(r.byKind)){byKind[k]??={total:0,linked:0};byKind[k].total+=v.total;byKind[k].linked+=v.linked;}
 return {summary:{contexts:results.length,pairs:pairs.length,baselineContexts:results.filter(r=>r.original).length,baselineEvents:results.reduce((a,r)=>a+r.original,0),graphExplicitContexts:results.filter(r=>r.explicitEvents).length,graphContexts:results.filter(r=>r.explicitEvents+r.referenceEvents).length,referenceEventContexts:results.filter(r=>r.referenceEvents).length,referenceEvents:results.reduce((a,r)=>a+r.referenceEvents,0),contextsWithRefs:results.filter(r=>Object.values(r.byKind).some(v=>v.total)).length,contextsWithLinks:results.filter(r=>r.refs.length).length,byKind,invalidOffsetsOrEdges:bad},results};
}
console.log(JSON.stringify(run(readFileSync(process.argv[2],'utf8'),readFileSync(process.argv[3],'utf8'),graph,bindPurpose),null,2));
