import {createHash} from 'node:crypto';
import {readFileSync,readdirSync,lstatSync,writeFileSync,existsSync} from 'node:fs';
import {resolve,join,dirname} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
const SITE='8d03d01c-b72b-4b87-926a-7d2db494e7da';
const EXPECTED={
 'bridge.mjs':'ef73cc3b1710e1e5e3b654fbb903a7fa18cc9fbd',
 'api/qwen.mjs':'0a9c2928d43929e97325123f860e7276734865e4',
 'netlify/functions/qwen.mjs':'aea0af218455b252ad2092f347f5198a823fab9c',
 'test/bridge.test.mjs':'13a33347de06b3b801d5dde5c32e57ab37313b10',
 'package.json':'b18ac7e657eb50008653c8e352791ff2d8de3aa0',
 'netlify.toml':'7cd801fe2d9eda9a7a60580ace09d2deca8c06a0',
 'vercel.json':'92f152b680ef14f53bfe8389a32216eb1f2c9452',
 '.gitignore':'6521ec245a1e38af82096306123c848ecebc5528',
 'public/index.html':'b12ffdd5f47a4c286319b883dfe67b6941a657ff'
};
const root=dirname(fileURLToPath(import.meta.url));
const deploy=process.argv[2]==='--deploy';
if(process.argv.length>3||(process.argv[2]&&!deploy&&process.argv[2]!=='--preflight'))throw Error('Use --preflight or --deploy');
const receipt=join(root,'astra-netlify-deploy-receipt.json');
function validate(){
 for(const [path,expected] of Object.entries(EXPECTED)){
  const file=join(root,path);if(!lstatSync(file).isFile())throw Error('Not a regular file: '+path);
  const bytes=readFileSync(file);
  const got=createHash('sha1').update('blob '+bytes.length+'\0').update(bytes).digest('hex');
  if(got!==expected)throw Error('Source hash mismatch: '+path);
 }
 for(const [dir,allowed] of [['public',['index.html']],['netlify',['functions']],['netlify/functions',['qwen.mjs']],['api',['qwen.mjs']],['test',['bridge.test.mjs']]]){
  if(JSON.stringify(readdirSync(join(root,dir)).sort())!==JSON.stringify(allowed.sort()))throw Error('Unexpected contents: '+dir);
 }
}
function run(cmd,args,timeout,show=false){
 const r=spawnSync(cmd,args,{cwd:root,encoding:'utf8',timeout,maxBuffer:2*1024*1024,shell:process.platform==='win32'&&cmd!==process.execPath,stdio:show?'inherit':'pipe'});
 if(r.error||r.status!==0)throw Error(cmd+' failed (exit '+(r.status??'unknown')+'); inspect authenticated environment and deploy history before retry.');
 return r.stdout??'';
}
validate();
run(process.execPath,['--test','test/bridge.test.mjs'],30000,true);
console.log('PASS: 9 pinned source hashes; 10 local regression tests.');
if(!deploy){console.log('PREFLIGHT ONLY; no upload.');process.exit(0);}
if(existsSync(receipt))throw Error('Existing deployment receipt. Check Netlify before any further upload.');
// Only existing Netlify CLI credentials; do not install new providers, change SSO or DNS.
run('netlify',['--version'],30000);
run('npm',['install','--ignore-scripts','--no-audit','--no-fund'],180000);
validate();
const raw=run('netlify',['deploy','--site',SITE,'--dir','public','--functions','netlify/functions','--no-build','--prod','--json'],600000);
let result;try{result=JSON.parse(raw);}catch{throw Error('Invalid CLI JSON; inspect Netlify before retry.');}
if(result.site_id&&result.site_id!==SITE)throw Error('Unexpected site ID. Inspect deployment.');
const safe={site_id:SITE,deploy_id:result.deploy_id??result.id??null,deploy_url:result.deploy_url??null,url:result.url??null,cli_exit:0,public_http:'UNVERIFIED',neon_http:'UNVERIFIED',local_weights:'UNVERIFIED'};
if(!safe.deploy_id)throw Error('No deploy ID returned; inspect Netlify before retry.');
writeFileSync(receipt,JSON.stringify(safe,null,2)+'\n',{flag:'wx'});
console.log(JSON.stringify(safe,null,2));
