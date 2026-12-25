import {test,expect} from '@playwright/test';
import {guard} from './safe';
import {attachScreenshot} from './helpers';
import {verifyRegion} from './region';

test('[QuickHeal India] Buy Now to checkout (stop before customer data and payment)',async({page,context},info)=>{
 test.setTimeout(120_000);
 await guard(context,'https://www.quickheal.co.in');
 try {
  await test.step('Open production homepage',async()=>{
   const r=await page.goto('https://www.quickheal.co.in/',{waitUntil:'domcontentloaded'});
   await verifyRegion(page,'https://www.quickheal.co.in/',r);
  });
  await test.step('Add Total Security to isolated guest cart',async()=>{
   const cta=page.locator('form[data-product-name="Quick Heal Total Security"] button[type="submit"]').filter({visible:true}).first();
   await expect(cta).toBeEnabled();
   await attachScreenshot(page,info,'1 - product CTA');
   const added=page.waitForResponse(r=>r.url().includes('/checkout/cart/add')&&r.request().method()==='POST',{timeout:35_000});
   await Promise.all([added,cta.click()]);
   const response=await added;
   expect(response.status(),'cart add response').toBeLessThan(400);
  });
  await test.step('Verify cart and checkout without payment',async()=>{
   await page.waitForURL(/\/checkout\//,{timeout:15_000}).catch(()=>{});
   if(!/\/checkout\/?(?:#.*)?$/.test(page.url())){
    const cart=await page.goto('https://www.quickheal.co.in/checkout/cart/',{waitUntil:'domcontentloaded'});
    await verifyRegion(page,'https://www.quickheal.co.in/',cart);
    await expect(page.getByText(/Quick Heal Total Security/i).filter({visible:true}).first()).toBeVisible();
    await attachScreenshot(page,info,'2 - cart');
    const checkout=await page.goto('https://www.quickheal.co.in/checkout/',{waitUntil:'domcontentloaded'});
    await verifyRegion(page,'https://www.quickheal.co.in/',checkout);
   }
   expect(new URL(page.url()).hostname,'checkout must stay on India storefront').toMatch(/^(www\.)?quickheal\.co\.in$/);
   await expect(page).toHaveURL(/\/checkout\/?(?:#.*)?$/);
   await expect(page.locator('#customer-email, input[type=email], #custom-pay-button').filter({visible:true}).first()).toBeVisible({timeout:30_000});
   await attachScreenshot(page,info,'3 - checkout, no customer data entered');
  });
 } catch(error) {
  await attachScreenshot(page,info,'checkout failure');
  throw error;
 }
});
