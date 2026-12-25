#!/usr/bin/env node
// HTTP-only monitoring, no Playwright dependency. Run one instance per persistent volume.
const fs=require('node:fs'), path=require('node:path'), https=require('node:https');
const {spawnSync}=require('node:child_process');
const inventory=require('../config/sites.json');
const {classifyRegion}=require('./region');
const root=process.env.MONITOR_STATE_DIR||path.join(__dirname,'../.monitor-state');
const stateFile=path.join(root,'state.json');
const targets=inventory.flatMap(s=>s.pages.filter(p=>p.monitor).map(p=>({site:s.name,slug:s.slug,name:p.name,url:new URL(p.path,s.base).href})));
const period=60000, threshold=Math.max(1,Number(process.env.MONITOR_FAILURE_THRESHOLD)||2);
const latency=Number(process.env.MONITOR_SLOW_MS)||8000;
const tlsDays=Number(process.env.MONITOR_TLS_DAYS)||14;
function write(file,data){fs.mkdirSync(path.dirname(file),{recursive:true});fs.writeFileSync(file+'.tmp',JSON.stringify(data,null,2),{mode:0o600});fs.renameSync(file+'.tmp',file);}
function readState(){try{return JSON.parse(fs.readFileSync(stateFile,'utf8'));}catch(e){if(e.code==='ENOENT')return {};throw e;}}
async function check(target){
 const start=Date.now();
 try {
  let url=new URL(target.url), status=0, expiry, regional=false;
  for(let hops=0;hops<5;hops++){
   const classification=classifyRegion(target.url,url.href);
   if(classification==='unexpected')throw Error('Unexpected redirect');
   if(classification==='regional')regional=true;
   const res=await new Promise((resolve,reject)=>{
    const req=https.get(url,{timeout:10000,headers:{'user-agent':'Rohit-QA-Sentinel/3.0 uptime monitor','accept':'text/html,*/*;q=0.8'}},r=>{
     const cert=r.socket.getPeerCertificate();const result={status:r.statusCode,location:r.headers.location,until:cert.valid_to};r.destroy();resolve(result);
    });
    req.setTimeout(10000,()=>req.destroy(Error('Request timeout')));req.on('error',reject);
    const remaining=Math.max(1,12000-(Date.now()-start));
    const timer=setTimeout(()=>req.destroy(Error('Request deadline')),remaining);req.on('close',()=>clearTimeout(timer));
   });
   status=res.status;expiry=res.until;
   if(status>=300&&status<400&&res.location){url=new URL(res.location,url);continue;}
   if(status<200||status>=300)throw Error('HTTP '+status);
   const ms=Date.now()-start,days=expiry?Math.floor((Date.parse(expiry)-Date.now())/86400000):null;
   if(days!==null&&days<=tlsDays)throw Error('TLS certificate expiring');
   if(ms>latency)throw Error('Slow response');
   if(regional)return {...target,ok:false,blocked:true,status,ms,tlsDays:days,reason:'Regional redirect to US; intended storefront not verified'};
   return {...target,ok:true,status,ms,tlsDays:days};
  }
  throw Error('Redirect limit');
 }catch(e){return {...target,ok:false,ms:Date.now()-start,reason:e.message};}
}
function transition(state,results,limit=threshold){
 const next={...state}, pending=[];
 for(const result of results){
  const key=result.url, old=state[key]||{};
  if(result.blocked){next[key]={...old,blocked:true};continue;}
  const current=result.ok?{count:0,alerted:false}:{count:(old.count||0)+1,alerted:!!old.alerted,reason:result.reason};
  next[key]=current;
  if(!result.ok&&current.count>=limit&&!current.alerted)pending.push(result);
 }
 return {next,pending};
}
function payload(incidents){
 const os=require('node:os'), dir=fs.mkdtempSync(path.join(os.tmpdir(),'sentinel-'));
 try{
  for(const t of incidents){
   const d=path.join(dir,'flaky-report-'+t.slug);fs.mkdirSync(d,{recursive:true});
   fs.appendFileSync(path.join(d,'flaky_report.md'),`| [${t.site}] ${t.name} availability: ${String(t.reason).replace(/[|\r\n]/g,' ')} | failed | failed | BROKEN |\n`);
  }
  const out=spawnSync(process.execPath,[path.join(__dirname,'dashboard.js'),'notify',dir],{encoding:'utf8',env:{...process.env,SCOPE_NAME:(process.env.MONITOR_INTERVAL_LABEL||'1-minute')+' availability monitor',GITHUB_REPOSITORY:process.env.MONITOR_REPOSITORY||'RohitKumarGupta10/QA-Sentinel',GITHUB_EVENT_NAME:'monitor',EXPECTED_SITES:''}});
  if(out.status!==0)throw Error('Could not create webhook payload');
  const p=JSON.parse(out.stdout);
  p.subject='❌ QA Sentinel: '+incidents.length+' new availability incident(s)';
  p.body='Availability monitor: new incidents after configured consecutive failed probes.\n'+incidents.map(t=>t.site+' — '+t.name+': '+t.reason).join('\n')+'\nDashboard: '+p.dashboardUrl;
  p.bodyHtml=p.bodyHtml.replace('Each test runs twice. Flaky = inconsistent results. Broken = confirmed failure. Blocked/skipped = coverage not verified.','Availability incidents are confirmed by consecutive failed HTTP/TLS probes. Repeated alerts are suppressed until recovery.').replace(/Open run on GitHub/g,'GitHub regression run (not a monitor run)');
  return p;
 }finally{fs.rmSync(dir,{recursive:true,force:true});}
}
async function round(){
 const state=readState(),results=[];
 // Concurrent bounded batch; a hard redirect/deadline can extend the minute, never overlap.
 for(let i=0;i<targets.length;i+=8)results.push(...await Promise.all(targets.slice(i,i+8).map(check)));
 const {next,pending}=transition(state,results);
 write(stateFile,next);
 write(path.join(root,'latest.json'),{checkedAt:new Date().toISOString(),results});
 if(pending.length){
  const url=process.env.ACTIVEPIECES_WEBHOOK_URL;
  if(!url){console.warn('::warning::ACTIVEPIECES_WEBHOOK_URL not configured; pending alerts retained.');return;}
  const response=await fetch(url,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload(pending)),signal:AbortSignal.timeout(15000)});
  if(!response.ok)throw Error('Webhook HTTP '+response.status);
  for(const item of pending)next[item.url].alerted=true;
  write(stateFile,next);
 }
 console.log(new Date().toISOString(),results.filter(r=>r.ok).length+'/'+results.length+' verified healthy; '+results.filter(r=>r.blocked).length+' regional blocks; '+pending.length+' new incidents');
}
async function main(){
 if(!targets.length)throw Error('No monitored URLs configured');
 do {const start=Date.now();try{await round();}catch(e){console.error('Monitor error:',e.message);if(process.argv.includes('--once'))process.exitCode=1;}
 if(process.argv.includes('--once'))break;
 await new Promise(r=>setTimeout(r,Math.max(0,period-(Date.now()-start))));
 }while(true);
}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exit(1);});
module.exports={transition,payload,check};
