const assert=require('node:assert/strict'),fs=require('node:fs'),os=require('node:os'),path=require('node:path');
const {spawnSync}=require('node:child_process');
const {transition,payload}=require('./monitor');
const t={site:'QuickHeal India',slug:'quickheal-india',name:'Home',url:'https://www.quickheal.co.in/',ok:false,reason:'HTTP 503'};
let r=transition({},[t],2);assert.equal(r.pending.length,0);
r=transition(r.next,[t],2);assert.equal(r.pending.length,1);
let persisted=JSON.parse(JSON.stringify(r.next));persisted[t.url].alerted=true;
assert.equal(transition(persisted,[t],2).pending.length,0);
let recovered=transition(persisted,[{...t,ok:true}],2).next;
assert.equal(transition(transition(recovered,[t],2).next,[t],2).pending.length,1);
assert.equal(transition(JSON.parse(JSON.stringify(r.next)),[t],2).pending.length,1,'failed delivery retried');
const monitorPayload=payload([t]);assert.equal(monitorPayload.status,'FAILED');assert.match(monitorPayload.subject,/availability/);assert.equal(monitorPayload.totals.broken,1);
const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'sentinel-test-'));const dashboard=path.resolve(__dirname,'dashboard.js'),finder=path.resolve(__dirname,'../flaky-finder.js');
function run(file,args,env={}){return spawnSync(process.execPath,[file,...args],{cwd:tmp,encoding:'utf8',env:{...process.env,EXPECTED_SITES:'',GROQ_API_KEY:'',...env}});}
try{
 const p=path.join(tmp,'flaky-report-quickheal-india');fs.mkdirSync(p);
 const row=verdict=>fs.writeFileSync(path.join(p,'flaky_report.md'),`| [QuickHeal India] Home loads | passed | passed | ${verdict} |\n`);
 row('PASSED');
 assert.equal(JSON.parse(run(dashboard,['notify',tmp]).stdout).status,'PASSED');
 assert.equal(JSON.parse(run(dashboard,['notify',tmp],{PIPELINE_ERROR:'true'}).stdout).status,'ERROR');
 assert.equal(JSON.parse(run(dashboard,['notify',tmp],{EXPECTED_SITES:'quickheal-india,seqrite'}).stdout).status,'FAILED');
 row('FLAKY');assert.equal(JSON.parse(run(dashboard,['notify',tmp]).stdout).status,'FLAKY');
 row('BROKEN');assert.equal(run(dashboard,['gate',tmp]).status,1);
 assert.equal(run(dashboard,['html',tmp,path.join(tmp,'site')]).status,0);
 assert.equal(JSON.parse(fs.readFileSync(path.join(tmp,'site','data.json'))).sites[0].broken,1);
 const spec=(title,status)=>({title,tests:[{results:[{status}]}]});
 fs.writeFileSync(path.join(tmp,'a.json'),JSON.stringify({suites:[{specs:[spec('[A] Pass','passed'),spec('[A] Flake','passed'),spec('[A] Broken','failed')]}]}));
 fs.writeFileSync(path.join(tmp,'b.json'),JSON.stringify({suites:[{specs:[spec('[A] Pass','passed'),spec('[A] Flake','failed'),spec('[A] Broken','failed'),spec('[A] Missing','passed')]}]}));
 const compared=run(finder,['--compare','a.json','b.json','--auto']);assert.equal(compared.status,1,compared.stderr);
 const md=fs.readFileSync(path.join(tmp,'flaky_report.md'),'utf8');for(const v of ['PASSED','FLAKY','BROKEN'])assert.match(md,new RegExp(v));
 assert.match(md,/Missing \| missing \| passed \| BROKEN/);
 console.log('PASS: suppression, recovery/re-alert, failed delivery retry, webhook schema, pass/flaky/broken/error, missing reports, dashboard and two-build comparison');
}finally{fs.rmSync(tmp,{recursive:true,force:true});}
