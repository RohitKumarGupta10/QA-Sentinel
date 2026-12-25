import {test,expect,type Page,type Response} from '@playwright/test';
const {classifyRegion}=require('../scripts/region.js') as {classifyRegion:(expected:string,actual:string)=>'same'|'regional'|'unexpected'};
// Only the exact redirect observed in run #79 is a known coverage blocker.
// Fail real HTTP/redirect issues, and never use US content as India/Global coverage.
export async function verifyRegion(page:Page,expected:string,response:Response|null,options:{allow404?:boolean}={}) {
 expect(response,'no navigation response').not.toBeNull();
 const code=response!.status();
 expect(code,'HTTP status').toBeGreaterThanOrEqual(200);
 if(options.allow404) expect(code,'HTTP status (robots/sitemap optional)').toBeLessThan(500);
 else expect(code,'HTTP status').toBeLessThan(400);
 const result=classifyRegion(expected,page.url());
 if(result==='regional'){
  const reason='REGION_BLOCKED: requested '+new URL(expected).hostname+' but reached us.quickheal.com; intended storefront not tested';
  test.info().annotations.push({type:'region-blocked',description:reason});
  await test.info().attach('Regional coverage blocked',{body:reason,contentType:'text/plain'});
  if(process.env.STRICT_REGION==='1') throw new Error(reason);
  test.skip(true,reason);
 }
 expect(result,'unexpected redirect host: '+page.url()).toBe('same');
}
