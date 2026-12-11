'use client';
import React,{useEffect,useRef,useState} from 'react';
import parse,{attributesToProps,domToReact} from 'html-react-parser';
import initializeDashboard from '../lib/original-leads';
import SignsShop from './signs-shop';
import Designer from './designer/mockup';

function CatalogLink({props,children}){
 const [phase,setPhase]=useState(0);
 useEffect(()=>{const timer=setInterval(()=>setPhase(p=>p===1?2:1),500);return()=>clearInterval(timer);},[]);
 const classes=(props.className || '').split(' ').filter(c=>!['bg-white','bg-red-500','text-red-500','text-white'].includes(c));
 if(phase===0)classes.push(...(props.className||'').split(' ').filter(c=>['bg-white','bg-red-500','text-red-500','text-white'].includes(c)));
 else classes.push(...(phase===1?['bg-white','text-red-500']:['bg-red-500','text-white']));
 const href=props.href?.replace(/^https?:\/\/(?:www\.)?imageonsd\.com(?=\/|$)/,'') || props.href;
 return <a {...props} href={href || '/'} className={classes.join(' ')}>{children}</a>;
}
function QuoteForm({props,children}){
 const [sending,setSending]=useState(false);
 async function submit(event){event.preventDefault();const form=event.currentTarget;if(sending||!form.reportValidity())return;const fields=new FormData(form);setSending(true);try{
   const response=await fetch('/api/contact',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:fields.get('full_name'),email:fields.get('e_mail'),phone:fields.get('phone_number'),location:fields.get('location'),details:fields.get('project_details')})});
   const result=await response.json();if(!response.ok)throw new Error(result.error || 'Unable to send your request. Please try again or call the shop.');
   window.dataLayer=window.dataLayer || [];window.dataLayer.push({event:'form_submission_success',email:fields.get('e_mail')});form.reset();alert('Thank you for your interest. We will be in touch shortly.');
 }catch(error){alert(error instanceof TypeError?'Unable to connect. Please check your connection and try again, or call the shop.':error.message || 'Unable to send your request. Please try again or call the shop.');}finally{setSending(false);}}
 return <form {...props} noValidate={false} onSubmit={submit} aria-busy={sending}>{children}</form>;
}

export default function OriginalPage({html,route,bodyClass,calculator}){
 const [expanded,setExpanded]=useState({0:true});
 const [image,setImage]=useState(null);
 const imageTrigger=useRef(null);
 const lightbox=useRef(null);
 const initialized=useRef(null);
 const closeImage=()=>{setImage(null);imageTrigger.current?.focus();};
 useEffect(()=>{document.body.className=bodyClass;return()=>{document.body.className='';};},[bodyClass]);
 useEffect(()=>{if(route==='/leads'){const root=document.getElementById('login-form');if(root&&initialized.current!==root){initialized.current=root;initializeDashboard();}}},[route]);
 useEffect(()=>{if(!image)return;const handler=e=>{if(e.key==='Escape')closeImage();};document.addEventListener('keydown',handler);lightbox.current?.focus();return()=>document.removeEventListener('keydown',handler);},[image]);
 useEffect(()=>{
   const header=document.querySelector('.sticky-header');const wrapper=document.querySelector('.contact-form-wrapper');const content=document.querySelector('.seo-page-content');const footer=document.querySelector('footer');const form=document.querySelector('.contact-form');
   if(!header||!wrapper||!content||!footer||!form)return;
   let origin=wrapper.getBoundingClientRect().top+scrollY;
   const update=()=>{if(innerWidth<767){Object.assign(wrapper.style,{position:'',top:'',width:''});wrapper.classList.remove('sticky');return;}const headerHeight=header.getBoundingClientRect().height;const formHeight=form.getBoundingClientRect().height;const bannerHeight=document.querySelector('#banner')?.getBoundingClientRect().height||0;const stop=content.getBoundingClientRect().height+bannerHeight-35;const difference=scrollY+formHeight-stop;
     if(scrollY+headerHeight>origin){const width=wrapper.getBoundingClientRect().width;wrapper.classList.add('sticky');Object.assign(wrapper.style,{position:'fixed',top:`${scrollY+formHeight>stop?headerHeight+35-difference:headerHeight+35}px`,width:`${width}px`});}else{wrapper.classList.remove('sticky');Object.assign(wrapper.style,{position:'',top:'',width:''});}};
   const resize=()=>{Object.assign(wrapper.style,{position:'',top:'',width:''});origin=wrapper.getBoundingClientRect().top+scrollY;update();};update();addEventListener('scroll',update,{passive:true});addEventListener('resize',resize);return()=>{removeEventListener('scroll',update);removeEventListener('resize',resize);};
 },[route]);
 let titleIndex=0,panelIndex=0;
 const options={replace(node){
   if(node.type==='script')return <></>;
   if(!node.attribs)return;
   const attrs=node.attribs;const props=attributesToProps(attrs);const className=attrs.class || '';
   const children=()=>domToReact(node.children || [],options);
   if(attrs.id==='designer-root')return <Designer/>;
   if(node.name==='footer')return <footer {...props}>{children()}</footer>;
   if(attrs.id==='main-menu')return <ul {...props}>{children()}<li className="menu-item justify-center items-center bg-gray-950 h-full p-1 sm:p-3 border-b-4 border-gray-800 hover:border-blue-800 text-gray-200 text-lg hover:text-white transition-all duration-300 whitespace-nowrap"><a href="/designer" aria-current={route==='/designer'?'page':undefined}>T-Shirt Designer</a></li></ul>;
   if(attrs.id==='root'&&calculator)return <div {...props}>{calculator}</div>;
   if(attrs.id==='signs-shop-embed')return <SignsShop/>;
   if(node.name==='form'&&attrs.id==='contact-form')return <QuoteForm props={props}>{children()}</QuoteForm>;
   if(className.split(/\s+/).includes('accordion-title')){const index=titleIndex++;const open=!!expanded[index];const toggle=()=>setExpanded(v=>({...v,[index]:!v[index]}));return React.createElement(node.name,{...props,className:className+(open?' active':''),role:'button',tabIndex:0,'aria-expanded':open,'aria-controls':`faq-panel-${index}`,onClick:toggle,onKeyDown:e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();toggle();}}},children());}
   if(className.split(/\s+/).includes('accordion-panel')){const index=panelIndex++;const open=!!expanded[index];return <div {...props} id={`faq-panel-${index}`} className={className+(open?' active':'')} style={{...props.style,display:open?'block':'none'}}>{children()}</div>;}
   if(attrs.id==='shadowbox')return <div {...props} ref={lightbox} role="dialog" aria-modal="true" aria-label="Gallery image" tabIndex={-1} style={{...props.style,display:image?'block':'none'}} onClick={closeImage}>{children()}</div>;
   if(attrs.id==='shadowbox-image')return <img {...props} src={image || attrs.src}/>;
   if(node.name==='img'&&className.split(/\s+/).includes('thumbnail')){const show=e=>{imageTrigger.current=e.currentTarget;setImage(attrs.id?.startsWith('//')?`https:${attrs.id}?w=800&h=800`:attrs.src);};return <img {...props} role="button" tabIndex={0} aria-label={`View ${attrs.alt || 'gallery image'}`} onClick={show} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();show(e);}}}/>;}
   if(node.name==='a'&&attrs.id==='flashing-link')return <CatalogLink props={props}>{children()}</CatalogLink>;
   if(node.name==='a'&&attrs.href?.startsWith('tel:'))return <a {...props} onClick={()=>{window.dataLayer=window.dataLayer || [];window.dataLayer.push({event:'phone_click'});}}>{children()}</a>;
   if(node.name==='a'&&/^https?:\/\/(?:www\.)?imageonsd\.com(?:\/|$)/.test(attrs.href || '')){const url=new URL(attrs.href);return <a {...props} href={url.pathname+url.search+url.hash}>{children()}</a>;}
   if(node.name==='select'){const selected=(node.children || []).find(n=>n.name==='option'&&Object.hasOwn(n.attribs || {},'selected'));const defaultValue=selected?.attribs.value ?? selected?.children?.find(n=>n.type==='text')?.data;return <select {...props} defaultValue={defaultValue}>{children()}</select>;}
   if(node.name==='option'){delete props.selected;return <option {...props}>{children()}</option>;}
   if(node.name==='textarea'){const value=(node.children || []).filter(n=>n.type==='text').map(n=>n.data).join('');return <textarea {...props} defaultValue={value} onBlur={e=>{try{localStorage.setItem(attrs.id,e.currentTarget.value);}catch{}}}/>;}
   if(node.name==='input'&&['full-name','e-mail','phone-number'].includes(attrs.id)){return <input {...props} onBlur={e=>{try{localStorage.setItem(attrs.id,e.currentTarget.value);}catch{}}}/>;}
 }};
 return <>{parse(html,options)}</>;
}
