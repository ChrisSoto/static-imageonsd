export const shopOrigin='https://imageon.signsshop.net';
export const embedPrefix='/shop-embed';

export const embedCSS=`
html,body{margin:0!important;height:auto!important;min-height:0!important;overflow:hidden!important;scrollbar-width:none!important;}
*{scrollbar-width:none!important;}*::-webkit-scrollbar{display:none!important;width:0!important;height:0!important;}
footer,[class*="footer-banner"]{display:none!important;}
#app,[class*="wls-layout"]{min-height:0!important;}
.container{max-width:100%!important;box-sizing:border-box!important;}
`;

// Runs only in the sandboxed child document. It cannot access parent DOM/storage.
export const embedScript=`(()=>{
 const prefix='/shop-embed';
 const remote='https://imageon.signsshop.net';
 const local=url=>{
   const parsed=new URL(url,location.href);
   if(parsed.origin===remote)return prefix+parsed.pathname+parsed.search+parsed.hash;
   if(parsed.origin===location.origin&&!parsed.pathname.startsWith(prefix))return prefix+parsed.pathname+parsed.search+parsed.hash;
   return parsed.href;
 };
 const memory=new Map();
 const storage={getItem:key=>memory.get(String(key))??null,setItem:(key,value)=>memory.set(String(key),String(value)),removeItem:key=>memory.delete(String(key)),clear:()=>memory.clear(),key:index=>[...memory.keys()][index]??null,get length(){return memory.size;}};
 for(const name of ['localStorage','sessionStorage'])try{Object.defineProperty(window,name,{value:storage,configurable:true});}catch{}
 try{Object.defineProperty(document,'cookie',{get:()=>'',set:()=>{},configurable:true});}catch{}
 const originalFetch=window.fetch.bind(window);
 window.fetch=(input,options={})=>{const headers=new Headers(options.headers);headers.set('X-Shop-Page',location.pathname+location.search);return originalFetch(typeof input==='string'||input instanceof URL?local(input):input,{...options,headers});};
 const originalOpen=XMLHttpRequest.prototype.open;
 XMLHttpRequest.prototype.open=function(method,url,...rest){const result=originalOpen.call(this,method,local(url),...rest);this.setRequestHeader('X-Shop-Page',location.pathname+location.search);return result;};
 for(const name of ['replaceState','pushState']){const original=history[name].bind(history);history[name]=(state,unused,url)=>{try{return original(state,unused,url?local(url):url);}catch{return original(state,unused);}};}
 document.addEventListener('click',event=>{
   const button=event.target.closest?.('button');
   if(button&&/^sign in$/i.test(button.textContent.trim())){event.preventDefault();event.stopImmediatePropagation();window.open(remote,'_blank','noopener');return;}
   const anchor=event.target.closest?.('a[href]');if(!anchor||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
   const raw=anchor.getAttribute('href');if(!raw||raw.startsWith('#')||/^(mailto:|tel:|javascript:)/i.test(raw))return;
   const target=local(raw);const parsed=new URL(target,location.href);
   if(parsed.origin!==location.origin&&parsed.origin!==remote)return;
   event.preventDefault();event.stopImmediatePropagation();
   if(parsed.pathname.includes('/dashboard'))window.open(remote+parsed.pathname.replace(prefix,'')+parsed.search,'_blank','noopener');
   else{parent.postMessage({type:'imageon-shop-navigation'},'*');location.href=target;}
 },true);
 let previous=0,pending=false;
 const measure=()=>{pending=false;const app=document.getElementById('app');if(!app)return;const height=Math.ceil(app.getBoundingClientRect().bottom+scrollY+24);if(height>0&&Math.abs(height-previous)>1){previous=height;parent.postMessage({type:'imageon-shop-height',height},'*');}};
 const schedule=()=>{if(!pending){pending=true;requestAnimationFrame(measure);}};
 addEventListener('load',()=>{new ResizeObserver(schedule).observe(document.getElementById('app')||document.body);new MutationObserver(schedule).observe(document.body,{subtree:true,childList:true,attributes:true});schedule();});
 addEventListener('resize',schedule);document.addEventListener('load',schedule,true);
})();`;
