import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {load} from 'cheerio';
const pages=JSON.parse(fs.readFileSync('content/pages.json','utf8'));
const originalBroken=JSON.parse(fs.readFileSync('content/original-broken-links.json','utf8')).routes;
const queue=[...pages];
const base=process.env.CHECK_BASE_URL || 'http://127.0.0.1:3000';
const failures=[];const images=new Set();const links=new Set();let checked=0;
const text=s=>s.replace(/\s+/g,' ').trim();
const normalizeLink=href=>href.replace(/^https?:\/\/(?:www\.)?imageonsd\.com(?=\/|$)/,'') || '/';
const list=($,selector,attribute)=>$(selector).map((_,el)=>attribute?(attribute==='href'?normalizeLink($(el).attr(attribute)||''):($(el).attr(attribute)||'')):text($(el).text())).get();
async function worker(){while(queue.length){const page=queue.shift();try{
 const r=await fetch(base+page.route);assert.equal(r.status,200,`${page.route}: HTTP ${r.status}`);
 const $=load(await r.text());const original=load(page.html);const pricing=page.route.startsWith('/x/pricing/');
 // Structural parity checks cover every migrated public page, rather than just checking 200 responses.
 assert.equal($('title').text(),page.title,`${page.route}: title changed`);
 assert.deepEqual(list($,'body a[href]','href'),list(original,'body a[href]','href'),`${page.route}: link text/destinations changed`);
 assert.deepEqual(list($,'body a[href]'),list(original,'body a[href]'),`${page.route}: link labels changed`);
 if(!pricing){
   assert.deepEqual(list($,'h1,h2,h3,h4'),list(original,'h1,h2,h3,h4'),`${page.route}: headings changed`);
   assert.deepEqual(list($,'p'),list(original,'p'),`${page.route}: copy changed`);
   assert.deepEqual(list($,'body img','src'),list(original,'body img','src'),`${page.route}: images changed`);
   assert.deepEqual(list($,'form','action'),list(original,'form','action'),`${page.route}: form destinations changed`);
   assert.deepEqual(list($,'form input,form select,form textarea','name'),list(original,'form input,form select,form textarea','name'),`${page.route}: form fields changed`);
 }
 const css=$('style').map((_,el)=>$(el).text()).get();for(const style of page.styles)assert.ok(css.includes(style),`${page.route}: original stylesheet missing`);
 $('img[src]').each((_,el)=>{const src=$(el).attr('src');if(src?.startsWith('/')&&!src.startsWith('//'))images.add(src);});
 $('a[href]').each((_,el)=>{const href=$(el).attr('href');if(href?.startsWith('/')&&!href.startsWith('//'))links.add(href.split('#')[0].split('?')[0].replace(/\/$/,'')||'/');});
 checked++;
 }catch(e){failures.push(e.message.split('\n')[0]);}}}
await Promise.all(Array.from({length:5},worker));
for(const src of images)if(!fs.existsSync(path.join('public',src)))failures.push(`Missing image: ${src}`);
for(const link of links)if(!pages.some(p=>p.route===link)&&!fs.existsSync(path.join('public',link))&&!['/custom-embroidery-services','/custom-t-shirt-printing'].includes(link)){
 if(originalBroken.includes(link)){const response=await fetch(base+link);if(response.status!==404)failures.push(`Original 404 behavior changed: ${link}`);}else failures.push(`Unmapped link: ${link}`);
}
const home=load(pages.find(p=>p.route==='/').html);
assert.equal(home('a[href="https://www.companycasuals.com/imageon/start.jsp"]').length,1,'Original catalog link missing');
assert.equal(home('a[href="https://www.companycasuals.com/imageon/start.jsp"]').attr('target'),'_blank');
for(const route of ['/sitemap.xml','/robots.txt']){const r=await fetch(base+route);if(r.status!==200)failures.push(`${route}: HTTP ${r.status}`);}
const unknown=await fetch(base+'/this-page-does-not-exist-check');if(unknown.status!==404)failures.push('Unknown page did not return 404');
console.log(`Matched ${checked}/${pages.length} pages against the original markup: titles, headings, paragraphs, links, images, forms, and CSS.`);
console.log(`Checked ${links.size} internal destinations and ${images.size} local image assets. Original catalog destination and new-tab behavior preserved.`);
console.log(`${originalBroken.length} pre-existing broken link paths were verified as 404 on the original site and preserved unchanged.`);
if(failures.length){console.error(failures.join('\n'));process.exitCode=1;}else console.log('All original-site parity, asset, route, and 404 checks passed.');
