import {test,expect} from './safe';
import {sites,target} from './inventory';
import {verifyRegion} from './region';

for(const site of sites){
 for(const entry of site.pages){
  test(`[${site.name}] ${entry.name} SEO and accessibility basics`,async({page},info)=>{
   const response=await page.goto(target(site,entry),{waitUntil:'domcontentloaded'});
   await verifyRegion(page,target(site,entry),response);
   const meta=await page.evaluate(()=>({
    title:document.title.trim(),description:document.querySelector('meta[name=description]')?.getAttribute('content')||'',
    canonical:document.querySelector('link[rel=canonical]')?.getAttribute('href')||'',
    lang:document.documentElement.lang,h1:document.querySelectorAll('h1').length,
    missingAlt:[...document.querySelectorAll('img:not([alt])')].length,
    unnamedControls:[...document.querySelectorAll('button,input:not([type=hidden]),select,textarea')].filter(e=>
      (e as HTMLElement).offsetWidth>0 && !(e.getAttribute('aria-label')||e.getAttribute('aria-labelledby')||e.textContent?.trim()||(e as HTMLInputElement).labels?.length||e.getAttribute('title')||e.getAttribute('value'))).length
   }));
   await info.attach('SEO and accessibility observations',{body:JSON.stringify(meta,null,2),contentType:'application/json'});
   expect.soft(meta.title,'title').not.toBe('');
   expect.soft(meta.lang,'document language').not.toBe('');
   expect.soft(meta.h1,'heading count').toBeGreaterThan(0);
   if(meta.canonical) expect.soft(new URL(meta.canonical,page.url()).protocol,'canonical HTTPS').toBe('https:');
   if(process.env.STRICT_AUDITS==='1'){
    expect.soft(meta.description,'meta description').not.toBe('');
    expect.soft(meta.missingAlt,'missing image alt attributes').toBe(0);
    expect.soft(meta.unnamedControls,'potential unnamed controls').toBe(0);
   }
  });
  test(`[${site.name}] ${entry.name} mobile layout`,async({page})=>{
   await page.setViewportSize({width:390,height:844});
   const response=await page.goto(target(site,entry),{waitUntil:'domcontentloaded'});
   await verifyRegion(page,target(site,entry),response);
   await expect(page.locator('body')).toBeVisible();
   const sizes=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
   expect(sizes.scroll,'horizontal overflow at 390px').toBeLessThanOrEqual(sizes.width+4);
  });
  test(`[${site.name}] ${entry.name} timing and passive security`,async({page},info)=>{
   const errors:string[]=[];
   page.on('pageerror',e=>errors.push(e.message.slice(0,200)));
   const response=await page.goto(target(site,entry),{waitUntil:'domcontentloaded'});
   await verifyRegion(page,target(site,entry),response);
   const headers=response?.headers()||{};
   const data=await page.evaluate(()=>{const n=performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming;return {ttfb:n.responseStart,dcl:n.domContentLoadedEventEnd||n.domInteractive, insecure:performance.getEntriesByType('resource').filter(e=>e.name.startsWith('http:')).length};});
   const observations={...data,errors,headers:{hsts:headers['strict-transport-security']||'',csp:headers['content-security-policy']||'',nosniff:headers['x-content-type-options']||'',frame:headers['x-frame-options']||''}};
   await info.attach('Performance, security and console observations',{body:JSON.stringify(observations,null,2),contentType:'application/json'});
   expect.soft(data.dcl,'navigation DOM readiness budget (ms)').toBeLessThan(entry.maxLoadMs||15000);
   expect.soft(data.insecure,'loaded insecure resources').toBe(0);
   if(process.env.STRICT_AUDITS==='1') {
    expect.soft(errors,'uncaught JS errors').toHaveLength(0);
    expect.soft(observations.headers.hsts,'HSTS header').not.toBe('');
   }
  });
 }
 test(`[${site.name}] robots.txt and sitemap discovery`,async({page},info)=>{
  const observations:Record<string,unknown>={};
  for(const file of ['/robots.txt','/sitemap.xml']){
   const r=await page.goto(new URL(file,site.base).href,{waitUntil:'domcontentloaded'});
   await verifyRegion(page,site.base,r,{allow404:process.env.STRICT_AUDITS!=='1'});
   const status=r?.status()||0,body=await r?.text()||'';
   observations[file]={status,valid:file.endsWith('.xml')?/<(?:urlset|sitemapindex)\b/i.test(body):/user-agent\s*:/i.test(body)};
   if(process.env.STRICT_AUDITS==='1') {expect.soft(status,file).toBe(200);expect.soft((observations[file] as {valid:boolean}).valid,file).toBe(true);}
   else expect.soft(status,file+' no server error').toBeLessThan(500);
  }
  await info.attach('robots and sitemap observations',{body:JSON.stringify(observations),contentType:'application/json'});
 });
 test(`[${site.name}] Consent banner controls (no consent change)`,async({page},info)=>{
  const response=await page.goto(site.base,{waitUntil:'domcontentloaded'});
  await verifyRegion(page,site.base,response);
  const accept=page.getByRole('button',{name:/accept all|allow all|accept cookies/i}).filter({visible:true});
  const reject=page.getByRole('button',{name:/reject all|decline all|reject cookies|manage preferences|cookie settings/i}).filter({visible:true});
  const present=await accept.count()>0, alternative=await reject.count()>0;
  await info.attach('consent visibility',{body:JSON.stringify({acceptVisible:present,alternativeVisible:alternative,notice:'No consent choice or backend verification performed'}),contentType:'application/json'});
  if(present||site.pages.some(p=>p.consentRequired)) {await expect(accept.first()).toBeVisible();await expect(reject.first()).toBeVisible();}
  else info.annotations.push({type:'coverage limitation',description:'Banner not detected in runner region; configure consentRequired if mandatory'});
 });
}
