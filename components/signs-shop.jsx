'use client';
import {useEffect,useRef,useState} from 'react';

export default function SignsShop(){
 const frame=useRef(null);
 const [height,setHeight]=useState(900);
 useEffect(()=>{
   const receive=event=>{
     // The sandbox uses an opaque origin; validate the actual child window.
     if(event.source!==frame.current?.contentWindow)return;
     if(event.data?.type==='imageon-shop-height'&&Number.isFinite(event.data.height)){
       setHeight(Math.max(200,Math.min(50000,Math.ceil(event.data.height))));
     }
     if(event.data?.type==='imageon-shop-navigation'){
       document.getElementById('banners-shop')?.scrollIntoView({behavior:'instant',block:'start'});
     }
   };
   addEventListener('message',receive);
   return()=>removeEventListener('message',receive);
 },[]);
 return <iframe ref={frame} src="/shop-embed/" title="Image On banners and signs shop" loading="lazy" scrolling="no" sandbox="allow-scripts allow-forms allow-popups allow-popups-to-escape-sandbox" style={{display:'block',width:'100%',height,border:0,overflow:'hidden'}}/>;
}
