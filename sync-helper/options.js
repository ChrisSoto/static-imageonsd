const endpoint=document.getElementById('endpoint'),token=document.getElementById('token'),status=document.getElementById('status');
chrome.storage.local.get(['endpoint','token']).then(saved=>{endpoint.value=saved.endpoint||LOCAL_SYNC_CONFIG.endpoint;token.value=saved.token||LOCAL_SYNC_CONFIG.token;});
async function refresh(){const s=await chrome.storage.local.get(['running','lastSuccess','lastCount','lastError']);status.textContent=s.running?'Syncing…':`Last successful sync: ${s.lastSuccess?new Date(s.lastSuccess).toLocaleString():'Not yet'}\nOrders: ${s.lastCount??'—'}${s.lastError?'\n'+s.lastError:''}`;}
document.getElementById('save').addEventListener('click',async()=>{await chrome.storage.local.set({endpoint:endpoint.value,token:token.value.trim()});status.textContent='Settings saved.';});
document.getElementById('sync').addEventListener('click',async()=>{await chrome.storage.local.set({endpoint:endpoint.value,token:token.value.trim()});status.textContent='Syncing…';await chrome.runtime.sendMessage({type:'sync-now'});await refresh();});
chrome.storage.onChanged.addListener(refresh);refresh();
