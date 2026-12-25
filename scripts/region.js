// Do not override geolocation or pretend another storefront is the intended one.
function host(url) {return new URL(url).hostname.toLowerCase().replace(/^www\./,'');}
function classifyRegion(expected, actual) {
 const u=new URL(actual), from=host(expected), to=host(actual);
 if(u.protocol!=='https:') return 'unexpected';
 if(from===to) return 'same';
 if(['quickheal.co.in','quickheal.com'].includes(from)&&to==='us.quickheal.com') return 'regional';
 return 'unexpected';
}
module.exports={classifyRegion};
