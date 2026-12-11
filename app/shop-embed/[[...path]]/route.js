import {load} from 'cheerio';
import {shopOrigin,embedPrefix,embedCSS,embedScript} from '../../../lib/shop-embed';

export const dynamic='force-dynamic';
function embedURL(value){
 if(!value||value.startsWith('//')||value.startsWith('#')||/^(data:|mailto:|tel:)/.test(value))return value;
 if(value.startsWith(shopOrigin))return embedPrefix+value.slice(shopOrigin.length);
 if(value.startsWith('/')&&!value.startsWith(embedPrefix))return embedPrefix+value;
 return value;
}
function transformPageData(data){
 if(data?.props?.config)data.props.config.show_footer=false;
 const assets=value=>{if(!value||typeof value!=='object')return;for(const [key,child] of Object.entries(value)){if(typeof child==='string'&&['logo','image'].includes(key))value[key]=embedURL(child);else assets(child);}};
 assets(data);
 return data;
}
const corsHeaders={'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, HEAD, POST, OPTIONS','Access-Control-Allow-Headers':'Accept, Content-Type, X-Inertia, X-Inertia-Version, X-Inertia-Partial-Data, X-Inertia-Partial-Component, X-Inertia-Partial-Except, X-Requested-With, X-Shop-Page, X-XSRF-Token','Access-Control-Expose-Headers':'X-Inertia, X-Inertia-Location'};
export function OPTIONS(){return new Response(null,{status:204,headers:corsHeaders});}
export async function GET(request,{params}){
 const {path=[]}=await params;
 if(path.some(segment=>segment==='.'||segment==='..'))return new Response('Not found',{status:404});
 const upstream=new URL('/'+path.map(encodeURIComponent).join('/'),shopOrigin);
 upstream.search=new URL(request.url).search;
 const headers=new Headers();
 for(const name of ['accept','x-inertia','x-inertia-version','x-inertia-partial-data','x-inertia-partial-component','x-inertia-partial-except','x-requested-with'])if(request.headers.has(name))headers.set(name,request.headers.get(name));
 // Never forward this app's cookies, session tokens, or authorization to the shop.
 let response;
 try{response=await fetch(upstream,{headers,signal:AbortSignal.timeout(20000),cache:'no-store'});}catch{return new Response('The signs shop is temporarily unavailable. Please try again.',{status:502});}
 const type=response.headers.get('content-type') || 'application/octet-stream';
 const outputHeaders={...corsHeaders,'Content-Type':type,'X-Content-Type-Options':'nosniff','Cache-Control':'no-store'};
 if(response.headers.has('x-inertia'))outputHeaders['X-Inertia']=response.headers.get('x-inertia');
 if(type.includes('text/html')){
   const $=load(await response.text());
   const encoded=$('#app-data').attr('data-page');
   if(encoded){try{const data=transformPageData(JSON.parse(decodeURIComponent(Buffer.from(encoded,'base64').toString('utf8'))));$('#app-data').attr('data-page',Buffer.from(encodeURIComponent(JSON.stringify(data))).toString('base64'));}catch{}}
   $('[src],[href]').each((_,element)=>{for(const attr of ['src','href']){const value=$(element).attr(attr);if(value)$(element).attr(attr,embedURL(value));}});
   $('head').prepend(`<style id="imageon-embed-style">${embedCSS}</style><script>${embedScript}</script>`);
   outputHeaders['Content-Security-Policy']="sandbox allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox; frame-ancestors 'self'";
   return new Response($.html(),{status:response.status,headers:outputHeaders});
 }
 if(type.includes('application/json')){const data=transformPageData(await response.json());return Response.json(data,{status:response.status,headers:outputHeaders});}
 if(type.includes('text/css')){const css=(await response.text()).replace(/url\((['"]?)(\/[^)'"\s]+)\1\)/g,(_,quote,url)=>`url(${quote}${embedURL(url)}${quote})`);return new Response(css,{status:response.status,headers:outputHeaders});}
 return new Response(response.body,{status:response.status,headers:outputHeaders});
}
export async function POST(request,{params}){
 const {path=[]}=await params;
 // Only the public, non-persistent product price calculation is proxied.
 if(path.join('/')!=='item/quote')return new Response('Open the signs shop directly to sign in or place orders.',{status:405,headers:corsHeaders});
 try{
   const pagePath=(request.headers.get('x-shop-page')||'/').replace(/^\/shop-embed/,'');
   const referer=new URL(pagePath.startsWith('/')&&!pagePath.startsWith('//')?pagePath:'/',shopOrigin);
   if(referer.origin!==shopOrigin)return new Response('Invalid shop page',{status:400,headers:corsHeaders});
   const page=await fetch(referer,{cache:'no-store'});
   const cookies=page.headers.getSetCookie();
   const cookie=cookies.map(value=>value.split(';')[0]).join('; ');
   const tokenCookie=cookies.find(value=>value.startsWith('XSRF-TOKEN='));
   const token=tokenCookie?decodeURIComponent(tokenCookie.split(';')[0].slice('XSRF-TOKEN='.length)):'';
   const headers=new Headers({'Content-Type':'application/json','Accept':'text/html, application/xhtml+xml','Origin':shopOrigin,'Referer':referer.href,'Cookie':cookie,'X-XSRF-TOKEN':token,'X-Requested-With':'XMLHttpRequest','X-Inertia':'true'});
   for(const name of ['x-inertia-version','x-inertia-partial-data','x-inertia-partial-component','x-inertia-partial-except'])if(request.headers.has(name))headers.set(name,request.headers.get(name));
   const response=await fetch(new URL('/item/quote',shopOrigin),{method:'POST',headers,body:await request.text(),cache:'no-store',signal:AbortSignal.timeout(20000)});
   const type=response.headers.get('content-type')||'application/json';
   const outputHeaders={...corsHeaders,'Content-Type':type,'Cache-Control':'no-store','X-Inertia':response.headers.get('x-inertia')||'true'};
   if(type.includes('application/json'))return Response.json(transformPageData(await response.json()),{status:response.status,headers:outputHeaders});
   return new Response(await response.text(),{status:response.status,headers:outputHeaders});
 }catch{return Response.json({error:'Unable to calculate this option. Please contact the shop.'},{status:502,headers:corsHeaders});}
}
