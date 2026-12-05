'use client';
import {useEffect,useState} from 'react';
const products=new Map(),requests=new Map();
async function garment(style){
 if(products.has(style))return products.get(style);
 if(!requests.has(style))requests.set(style,fetch('/api/designer/catalog?'+new URLSearchParams({style})).then(async r=>{const data=await r.json();if(!r.ok)throw Error(data.error||'Garment unavailable.');products.set(style,data);return data;}).finally(()=>requests.delete(style)));
 return requests.get(style);
}
export function StyleResult({style,onSelect}){
 const [product,setProduct]=useState(products.get(style));
 useEffect(()=>{let active=true;garment(style).then(data=>{if(active)setProduct(data);}).catch(()=>{});return()=>{active=false;};},[style]);
 return <button type="button" onClick={onSelect} className="sanmar-result">{product?.image?<img className="sanmar-photo" src={product.image} alt="" loading="lazy" referrerPolicy="no-referrer"/>:<span className="garment-placeholder" aria-hidden="true">♧</span>}<span><strong>{style}</strong>{product&&<small>{product.title}</small>}</span></button>;
}
