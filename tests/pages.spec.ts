import {test,expect} from './safe';
import {sites,target} from './inventory';
import {attachScreenshot} from './helpers';
test.afterEach(async ({page},info)=>{await attachScreenshot(page,info,'page screenshot');});
for(const site of sites) for(const entry of site.pages) {
 test(`[${site.name}] ${entry.name} loads and has business content`,async({page})=>{
  const response=await page.goto(target(site,entry),{waitUntil:'domcontentloaded'});
  expect(response?.status(),'HTTP status').toBeGreaterThanOrEqual(200);
  expect(response?.status(),'HTTP status').toBeLessThan(400);
  expect(new URL(page.url()).protocol).toBe('https:');
  const allowed= new URL(site.base).hostname.replace(/^www\./,'');
  expect(new URL(page.url()).hostname.replace(/^www\./,''),'unexpected redirect host').toBe(allowed);
  await expect(page.locator('body')).toBeVisible();
  await expect(page).toHaveTitle(/\S/);
  const body=await page.locator('body').innerText();
  expect(body.trim().length,'nonempty business content').toBeGreaterThan(80);
  expect(await page.title()).not.toMatch(/404|page not found|access denied|service unavailable|just a moment/i);
  if(entry.expectedText) expect(body).toContain(entry.expectedText);
  if(entry.kind==='renew') await expect(page.locator('input:not([type=hidden])').filter({visible:true}).first()).toBeVisible();
  if(entry.kind==='product') await expect(page.getByText(/buy now|purchase|pricing|request.*demo|contact sales|learn more|total security|internet security|antivirus|endpoint protection/i).filter({visible:true}).first()).toBeVisible();
  if(entry.kind==='download') await expect(page.getByText(/download|installer|setup|update/i).filter({visible:true}).first()).toBeVisible();
 });
}
