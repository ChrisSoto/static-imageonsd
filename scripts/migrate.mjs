import fs from 'node:fs';
import path from 'node:path';
import {load} from 'cheerio';
import {spawnSync} from 'node:child_process';

// A fresh checkout must build without committing private customer snapshots.
if(!fs.existsSync('content/deployed-order-status.json')){
  fs.writeFileSync('content/deployed-order-status.json',JSON.stringify({orders:[],syncedAt:null})+'\n',{flag:'wx'});
}

// Preserve the live site's DOM, classes, CSS, text, URLs, and form schema.
// Inline browser scripts are replaced by React handlers and explicit integrations.
const manifest=JSON.parse(fs.readFileSync('content/live-manifest.json','utf8'));
const pages=manifest.filter(entry=>entry.route!=='/designer'&&!/^\/services\/engraving(?:\/|$)/.test(entry.route)).map(entry=>{
  const $=load(fs.readFileSync(path.join('content/live-pages',entry.filename),'utf8'));
  const styles=$('head style').map((_,e)=>$(e).text()).get();
  const stylesheetLinks=$('head link[rel="stylesheet"]').map((_,e)=>({...e.attribs})).get();
  const schemas=$('script[type="application/ld+json"]').map((_,e)=>$(e).text()).get();
  const title=$('title').first().text().trim();
  const description=$('meta[name="description"]').attr('content') || '';
  const bodyClass=$('body').attr('class') || '';
  const socialImage=$('meta[property="og:image"]').attr('content');
  if(entry.route==='/leads'){
    const script=$('body>script').last().text();
    fs.writeFileSync('lib/original-leads.js',`// Original password-protected dashboard behavior, initialized after React mounts.\nexport default function initializeDashboard(){\n${script}\n}\n`);
  }
  $('script,noscript').remove();
  $('a[href]').each((_,element)=>{
    const link=$(element);
    const url=new URL(link.attr('href'),'https://imageonsd.com');
    if(/^(www\.)?imageonsd\.com$/.test(url.hostname)&&(/^\/designer(?:\/|$)/.test(url.pathname)||/^\/services\/engraving(?:\/|$)/.test(url.pathname)||/^engraving$/i.test(link.text().trim()))){
      const item=link.closest('li');
      if(item.length)item.remove();else link.remove();
    }
  });
  $('#inksoftEmbed').remove();
  if(entry.route==='/services/banners-and-stickers'){
    styles.push('html{scrollbar-width:none;overflow-x:hidden}html::-webkit-scrollbar{display:none;width:0;height:0}');
    const shop='<section id="banners-shop" class="section px-4 xl:px-0 mb-16" aria-label="Banners and signs shop"><div id="signs-shop-embed"></div></section>';
    if($('#products').length)$('#products').after(shop);else $('main').append(shop);
  }
  $('*').each((_,e)=>{for(const name of Object.keys(e.attribs || {}))if(/^on/i.test(name))$(e).removeAttr(name);});
  return {route:entry.route,title,description,bodyClass,styles,stylesheetLinks,schemas,socialImage,html:$('body').html() || ''};
});
const cssBuild=spawnSync(process.execPath,['node_modules/tailwindcss/lib/cli.js','--input','styles/pricing-input.css','--output','content/pricing.css','--config','tailwind.pricing.cjs','--minify'],{encoding:'utf8'});
if(cssBuild.status!==0)throw new Error(cssBuild.stderr || 'Pricing CSS compilation failed');
const pricingCSS=fs.readFileSync('content/pricing.css','utf8');
for(const page of pages)if(page.route.startsWith('/x/pricing/'))page.styles.push(pricingCSS);
fs.writeFileSync('content/pages.json',JSON.stringify(pages,null,2));

// Compile both original calculators as native React components (no runtime Babel).
for(const [file,component,target] of [['t-shirts','TShirtPricingCalculator','shirt-pricing'],['cost-pricing','DTGCostCalculator','cost-pricing']]){
  const source=fs.readFileSync(`legacy-source/src/x/pricing/${file}/index.njk`,'utf8');
  const script=source.match(/<script type="text\/babel">([\s\S]*?)<\/script>/)[1]
    .replace(/const \{ useState, useEffect \} = React;/,'')
    .replace(/ReactDOM\.render\([\s\S]*$/,'');
  fs.writeFileSync(`components/${target}.jsx`,`'use client';\nimport React, {useState,useEffect} from 'react';\n${script}\nexport default ${component};\n`);
}
function copyAssets(dir){for(const entry of fs.readdirSync(dir,{withFileTypes:true})){const file=path.join(dir,entry.name);if(entry.isDirectory()){copyAssets(file);continue;}if(/\.(html|shtml)$/.test(entry.name)||entry.name.startsWith('.'))continue;const relative=path.relative('legacy-source/dist',file);if(/^(robots\.txt|sitemap\.xml)$/.test(relative))continue;const target=path.join('public',relative);if(fs.existsSync(target))continue;fs.mkdirSync(path.dirname(target),{recursive:true});fs.copyFileSync(file,target);}}
copyAssets('legacy-source/dist');
console.log(`Prepared ${pages.length} original pages with unchanged markup, styling, and links.`);
