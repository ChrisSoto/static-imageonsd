import fs from 'node:fs';
import path from 'node:path';
import {load} from 'cheerio';

// Explicit refresh step. Ordinary builds always use the checked-in snapshot.
const output='content/live-pages';
fs.mkdirSync(output,{recursive:true});
const files=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){const f=path.join(dir,e.name);if(e.isDirectory())walk(f);else if(e.name==='index.html')files.push(f);}}
walk('legacy-source/dist');
const queue=files.map(file=>({file,route:'/'+path.relative('legacy-source/dist',file).replaceAll('\\','/').replace(/index\.html$/,'')}));
queue.push({route:'/designer/',file:null});
const manifest=[];const assets=new Set();
async function worker(){while(queue.length){const {route,file}=queue.shift();let html;let live=false;try{const r=await fetch('https://imageonsd.com'+route,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);html=await r.text();if(!html.includes('<html'))throw new Error('Not HTML');live=true;}catch(e){if(!file)throw e;html=fs.readFileSync(file,'utf8');console.log(`Retained local snapshot for ${route}: ${e.message}`);}const filename=route==='/'?'home.html':route.replace(/^\/|\/$/g,'').replaceAll('/','__')+'.html';fs.writeFileSync(path.join(output,filename),html);manifest.push({route:route.replace(/\/$/,'')||'/',filename,live});const $=load(html);$('[src],[srcset],link[href]').each((_,e)=>{const el=$(e);for(const attr of ['src','href']){const u=el.attr(attr);if(u?.startsWith('/')&&!u.startsWith('//')&&!/\.html$/.test(u))assets.add(u.split('?')[0]);}for(const u of (el.attr('srcset')||'').split(',').map(x=>x.trim().split(' ')[0]))if(u.startsWith('/')&&!u.startsWith('//'))assets.add(u);});}}
await Promise.all(Array.from({length:6},worker));
const pending=[...assets].filter(u=>!fs.existsSync(path.join('public',u)));
async function assetWorker(){while(pending.length){const u=pending.shift();try{const r=await fetch('https://imageonsd.com'+u,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw new Error(`HTTP ${r.status}`);const target=path.join('public',u);fs.mkdirSync(path.dirname(target),{recursive:true});fs.writeFileSync(target,Buffer.from(await r.arrayBuffer()));}catch(e){console.warn(`Asset ${u}: ${e.message}`);}}}
await Promise.all(Array.from({length:6},assetWorker));
manifest.sort((a,b)=>a.route.localeCompare(b.route));
fs.writeFileSync('content/live-manifest.json',JSON.stringify(manifest,null,2));
console.log(`Saved ${manifest.length} pages (${manifest.filter(p=>p.live).length} from the current live site).`);
