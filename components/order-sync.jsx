'use client';
import {useEffect,useRef,useState} from 'react';
import styles from '../app/order-status/status.module.css';
export default function OrderSync(){
  const [busy,setBusy]=useState(false),[result,setResult]=useState(null),[error,setError]=useState('');
  const [file,setFile]=useState(null),[session,setSession]=useState(null),[password,setPassword]=useState('');const started=useRef(false);
  async function signIn(event){
    event.preventDefault();setBusy(true);setError('');
    try{
      const response=await fetch('/api/order-status/session',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({password})});
      const data=await response.json();if(!response.ok)throw new Error(data.error||'Sign-in failed.');
      setPassword('');setSession(current=>({...current,authenticated:true}));
    }catch(error){setError(error.message);}finally{setBusy(false);}
  }
  async function signOut(){await fetch('/api/order-status/session',{method:'DELETE'});setSession(current=>({...current,authenticated:false}));setResult(null);}
  async function sync(upload=false){
    setBusy(true);setError('');setResult(null);
    try{
      const options={method:'POST'};
      if(upload){if(!file)throw new Error('Choose a spreadsheet first.');const form=new FormData();form.set('file',file);options.body=form;}
      const response=await fetch('/api/order-status/import',options);const data=await response.json();
      if(response.status===401)setSession(current=>({...current,authenticated:false}));
      if(!response.ok)throw new Error(data.error||'Sync failed. Previous order data was kept.');
      setResult(data);
    }catch(error){setError(error.message);}finally{setBusy(false);}
  }
  useEffect(()=>{if(!started.current){started.current=true;
    fetch('/api/order-status/session',{cache:'no-store'}).then(async response=>{if(!response.ok)throw new Error('Unable to check sign-in. Please reload.');const data=await response.json();setSession(data);if(data.local)sync();}).catch(error=>setError(error.message));
  }},[]);
  return <section className={styles.section}><div className={styles.intro}><h1>Sync order status</h1><p>{session?.local?'Import the newest Printavo export from the project folder, or choose a file.':'Choose your latest Printavo CSV or XLSX export to update the order status page.'}</p></div>
    <div aria-live="polite">{busy&&<p>Syncing orders…</p>}{error&&<p role="alert" className={styles.syncWarning}>{error}</p>}{result&&<p>Synced {result.count} orders from {result.filename}.<br/>Last synced: <time dateTime={result.syncedAt}>{new Date(result.syncedAt).toLocaleString('en-US',{timeZone:'America/Los_Angeles',dateStyle:'medium',timeStyle:'short'})} PT</time>.</p>}</div>
    {!session&&!error&&<p>Checking sign-in…</p>}
    {session&&!session.authenticated&&<form onSubmit={signIn} className={styles.search}><label htmlFor="sync-password">Manager dashboard password</label><div className={styles.searchRow}><input id="sync-password" type="password" autoComplete="current-password" value={password} onChange={event=>setPassword(event.target.value)} required/><button type="submit" disabled={busy}>Sign in</button></div></form>}
    {session?.authenticated&&<>
      {session.local&&<div className={styles.searchRow}><button type="button" disabled={busy} onClick={()=>sync()}>Sync latest file in folder</button></div>}
      <div className={styles.remaining}><h2 className={styles.groupTitle}>Choose a spreadsheet</h2><label htmlFor="order-spreadsheet">Printavo CSV or XLSX export</label><input id="order-spreadsheet" type="file" accept=".csv,.xlsx" onChange={event=>setFile(event.target.files?.[0]||null)}/><div className={styles.searchRow}><button type="button" disabled={busy||!file} onClick={()=>sync(true)}>Upload and sync</button>{!session.local&&<button type="button" disabled={busy} onClick={signOut}>Sign out</button>}</div></div>
    </>}
    <p><a href="/order-status">View order status</a></p>
  </section>;
}
