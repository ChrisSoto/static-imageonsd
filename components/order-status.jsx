'use client';
import {useEffect,useLayoutEffect,useState,useRef} from 'react';
import {prepareOrders,statusOrder} from '../lib/order-status.mjs';
import styles from '../app/order-status/status.module.css';
import {fitOrderBoard} from '../lib/order-board.mjs';
const colors={'In Production':styles.production,'EMB - In Production':styles.embroidery,'Order Ready for Pickup':styles.ready,'Waiting for Garments':styles.waiting};
export default function OrderStatus(){
 const [query,setQuery]=useState(''),[orders,setOrders]=useState([]),[syncedAt,setSyncedAt]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(false);
 const boardRef=useRef(null);
 const contentRef=useRef(null);
 const [contentFit,setContentFit]=useState(1);
 const [space,setSpace]=useState(null);
 useEffect(()=>{
  const measure=()=>{const element=boardRef.current;if(!element)return;setSpace(innerWidth>=1024?{height:Math.max(220,innerHeight-element.getBoundingClientRect().top-80),columns:4}:null);};
  measure();const observer=new ResizeObserver(measure);if(boardRef.current)observer.observe(boardRef.current);addEventListener('resize',measure);return()=>{observer.disconnect();removeEventListener('resize',measure);};
 },[loading,error]);
 useEffect(()=>{
  let active=true;const controller=new AbortController();
  async function refresh(){try{
   const response=await fetch('/api/order-status',{cache:'no-store',signal:controller.signal});if(!response.ok)throw new Error('Unable to refresh');
   const snapshot=await response.json();const next=prepareOrders(snapshot.orders);
   if(active){setOrders(next);setSyncedAt(snapshot.syncedAt);setError(false);}
  }catch(error){if(active&&error.name!=='AbortError')setError(true);}finally{if(active)setLoading(false);}}
  refresh();const timer=setInterval(refresh,60000);return()=>{active=false;controller.abort();clearInterval(timer);};
 },[]);
 const invoiceQuery=query.trim().replace(/^#\s*/,'');
 const visible=orders.filter(order=>order.invoice.includes(invoiceQuery));
 const fitted=fitOrderBoard(visible,space);
 const rowHeight=fitted?.rowHeight||36,packed=fitted?.columns,scale=fitted?.scale||1,layoutSpace=fitted?.space;
 useLayoutEffect(()=>{
  const content=contentRef.current;
  if(!content||!space){setContentFit(1);return;}
  const measure=()=>{
   const actualHeight=Math.max(content.scrollHeight,content.offsetHeight);
   const next=Math.min(1,(space.height-4)/(actualHeight*scale));
   setContentFit(previous=>Math.abs(previous-next)<.0001?previous:next);
  };
  measure();
  const observer=new ResizeObserver(measure);observer.observe(content);
  document.fonts.ready.then(measure);
  return()=>observer.disconnect();
 },[space?.height,scale,rowHeight,query,orders,loading]);
 const columns=packed||[statusOrder.map(status=>({status,items:visible.filter(order=>order.status===status),continued:false}))];
 function columnStyle(column){if(!space||!packed)return undefined;const count=column.reduce((n,group)=>n+group.items.length,0);const empty=column.filter(group=>!group.items.length).length;const filled=count?Math.floor((layoutSpace.height-column.length*112-(column.length-1)*12-empty*48)/count):48;return {'--order-row-height':`${Math.max(rowHeight,filled)}px`,'--order-number-size':`${Math.max(24,Math.min(44,filled*.43))}px`};}
 function group({status,items,continued},key){return <section key={key} className={styles.packedGroup} data-status={status} aria-labelledby={`status-heading-${key}`}><h2 id={`status-heading-${key}`} className={styles.groupTitle}>{status==='Order Ready for Pickup'?'Ready for Pickup':status}{continued&&<span className={styles.continued}> (continued)</span>}</h2><div className={styles.tableWrap}><table className={styles.table}><caption className={styles.caption}>{status}</caption><thead><tr><th scope="col">Invoice / Last name</th><th scope="col">Status</th><th scope="col">Production Due Date</th></tr></thead><tbody>{items.length?items.map(order=><tr key={order.invoice}><td><span>#{order.invoice}</span>{order.customerLastName&&<span className={styles.customerLastName}>{order.customerLastName}</span>}</td><td><span className={`${styles.badge} ${colors[order.status]}`}>{order.status}</span></td><td><time dateTime={order.productionDueDate}>{order.productionDueDate}</time></td></tr>):<tr><td colSpan={3}>{invoiceQuery?'No matching invoices.':'No orders in this category.'}</td></tr>}</tbody></table></div></section>;}
 return <section className={`${styles.section} ${styles.boardPage}`} aria-labelledby="order-status-title">
  <div className={styles.toolbar}><div className={styles.intro}><h1 id="order-status-title">ORDER STATUS</h1>{syncedAt&&<p className={styles.updated}>Last synced: <time dateTime={syncedAt}>{new Date(syncedAt).toLocaleString('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium',timeStyle:'short'})} PT</time></p>}</div>
  <div className={styles.search}><label htmlFor="invoice-search">Search by invoice number</label><div className={styles.searchRow}><input id="invoice-search" type="search" inputMode="numeric" placeholder="Enter your invoice number" autoComplete="off" value={query} onChange={event=>setQuery(event.target.value)}/>{query&&<button type="button" onClick={()=>setQuery('')}>Clear</button>}</div><p aria-live="polite">{invoiceQuery?`${visible.length} matching ${visible.length===1?'invoice':'invoices'}`:''}</p></div></div>
  {error&&<p className={styles.syncWarning} role="status">Updates are delayed. Showing the last available order information.</p>}
  {loading?<p role="status">Loading orders…</p>:<div ref={boardRef} className={styles.boardFrame} style={space?{height:space.height}:undefined}><div ref={contentRef} className={`${styles.board} ${styles.packedBoard} ${rowHeight===44?styles.compactBoard:undefined}`} style={space&&packed?{gridTemplateColumns:`repeat(${columns.length},minmax(0,1fr))`,width:`${100/scale}%`,position:'relative',left:`${(1-contentFit)*50}%`,transform:`scale(${scale*contentFit})`,transformOrigin:'top left'}:undefined}>{columns.map((column,index)=><div className={styles.packedColumn} key={index} style={columnStyle(column)}>{column.map((item,itemIndex)=>group(item,`${index}-${itemIndex}`))}</div>)}</div></div>}
 </section>;
}









