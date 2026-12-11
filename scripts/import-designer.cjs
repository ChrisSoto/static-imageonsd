const fs=require('node:fs'),path=require('node:path');
const source='C:/Users/image/Desktop/PrintFlo-main/PrintFlo-main';
const ts=require(path.join(source,'node_modules/typescript'));
function copy(from,to,replace=[]){
 let code=fs.readFileSync(path.join(source,from),'utf8');
 for(const [old,next] of replace)code=code.replaceAll(old,next);
 const output=ts.transpileModule(code,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext,jsx:ts.JsxEmit.Preserve}}).outputText;
 fs.mkdirSync(path.dirname(to),{recursive:true});fs.writeFileSync(to,output);
}
copy('lib/mockup-model.ts','lib/designer/mockup-model.mjs');
copy('app/mockup.tsx','components/designer/mockup.jsx',[
 ["'./sanmar-catalog'","'./garment-picker'"],["'../lib/mockup-model'","'../../lib/designer/mockup-model.mjs'"],
 ['/api/sanmar','/api/designer/catalog'],['/api/mockups','/api/designer/designs'],
 ['<h1>Mockup</h1>','<h1>T-Shirt Designer</h1>'],['then save for your customer.','then save or download your design.'],
 ['Saving to Firestore…','Saving your design…'],['Mockup saved to Firestore.','Your design is saved.'],
 ['Mockup','Design'],['mockup','mockup']
]);
copy('app/mockup-export.ts','components/designer/mockup-export.js',[
 ["'../lib/mockup-model'","'../../lib/designer/mockup-model.mjs'"],['/api/mockups/image','/api/designer/image'],
 ["'#172f50'","'#111827'"],["'#f1f5f9'","'#f8fafc'"]
]);
// The component's public name remains stable after changing customer-facing copy.
let editor=fs.readFileSync('components/designer/mockup.jsx','utf8').replaceAll('exportDesign','exportMockup');
fs.writeFileSync('components/designer/mockup.jsx',editor);
copy('app/api/mockups/image/route.ts','app/api/designer/image/route.js');
const postcss=require('postcss');const css=postcss.parse(fs.readFileSync(path.join(source,'app/globals.css'),'utf8'));
css.walkRules(rule=>{
 if(rule.selector.includes('[data-theme')||rule.selector.includes('.content:has(')){rule.remove();return;}
 const selectors=rule.selectors.filter(s=>s.includes('.mockup')||s==='.sr-only');
 if(!selectors.length){rule.remove();return;}
 rule.selectors=selectors.map(s=>'.imageon-designer '+s);
});
css.walkAtRules(rule=>{if(!rule.nodes?.length)rule.remove();});css.walkComments(c=>c.remove());
fs.mkdirSync('styles',{recursive:true});fs.writeFileSync('styles/designer.css',css.toString());
// Copy only product metadata lookup, without inventory, pricing, or PO actions.
let catalog=fs.readFileSync(path.join(source,'app/api/sanmar/route.ts'),'utf8');
catalog=catalog.slice(catalog.indexOf('const parser ='),catalog.indexOf('async function productInfoList'));
catalog=catalog.replaceAll('firestore()','designerFirestore()');
catalog=catalog.split('\n').filter(line=>!/^let ftpProducts|^const productLists|^type SanMarQuote|^const quoteCache|^const quoteFlights/.test(line)).join('\n');
catalog="import {XMLParser,XMLValidator} from 'fast-xml-parser';\nimport {NextResponse} from 'next/server';\nimport {designerFirestore} from './firestore.mjs';\nconst namespace='http://webservice.integration.sanmar.com/';\n"+catalog;
catalog+=`\nexport async function catalogResponse(request){
 const auth=credentials();if(!auth)return error('Garment search is temporarily unavailable.',503);
 const params=new URL(request.url).searchParams,style=params.get('style')?.trim().toUpperCase(),query=(params.get('q')||'').trim().toUpperCase();
 if((style&&!/^[A-Z0-9._-]{1,60}$/.test(style))||query.length>60)return error('Enter a valid style code.',400);
 try{if(style){const product=await productInfo(style,auth);return product?Response.json(product):error('No garment found for this style.',404);}
 const styles=await sellableStyles(auth),matches=styles.filter(code=>code.toUpperCase().startsWith(query));const limit=Math.max(1,Math.min(24,Math.trunc(Number(params.get('limit')))||12));return Response.json({styles:matches.slice(0,limit),total:matches.length});
 }catch{return error('Garment search is unavailable. Please try again.',502);}
}\n`;
fs.writeFileSync('lib/designer/catalog.mjs',ts.transpileModule(catalog,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ESNext}}).outputText);
console.log('Copied designer editor, model, export, image reader, metadata lookup, and scoped styles.');
