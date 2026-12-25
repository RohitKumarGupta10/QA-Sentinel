import { test as base, expect, type BrowserContext } from '@playwright/test';

// Deny all browser writes. The checkout test alone may explicitly permit a single cart-add endpoint.
// No customer data, license key, payment button or submit action is used.
export async function guard(context:BrowserContext, cartOrigin?:string) {
  await context.routeWebSocket('**/*', socket => socket.close());
  await context.route('**/*', async route => {
    const req=route.request(), u=new URL(req.url());
    const cartAdd = cartOrigin === u.origin && req.method()==='POST' && /^\/checkout\/cart\/add\/?(?:uenc\/[^/]+\/)?(?:product\/\d+\/?)?$/.test(u.pathname);
    if (cartAdd) return route.continue();
    if (!['GET','HEAD','OPTIONS'].includes(req.method()) ||
        /\/(?:place[-_]?order|payment-information|submit|sendmail|razorpay|comvivapayment|adyenautorenew|phonepe|checkout\/onepage\/save|checkout\/cart\/add)(?:\/|$)/i.test(u.pathname))
      return route.abort('blockedbyclient');
    return route.continue();
  });
}
export const test=base.extend({context:async ({context},use)=>{await guard(context);await use(context);}});
export {expect};
