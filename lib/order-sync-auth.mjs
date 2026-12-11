import {createHmac,randomBytes,timingSafeEqual} from 'node:crypto';

export const syncCookie='__Host-order_sync';
export const sessionSeconds=8*60*60;
export function equalSecret(a,b){
 const left=Buffer.from(a||''),right=Buffer.from(b||'');
 return left.length===right.length&&timingSafeEqual(left,right);
}
function signature(value,secret){return createHmac('sha256',secret).update(`order-sync:${value}`).digest('base64url');}
export function createSyncSession(secret,now=Date.now()){
 const value=Buffer.from(JSON.stringify({expires:now+sessionSeconds*1000,nonce:randomBytes(16).toString('hex')})).toString('base64url');
 return `${value}.${signature(value,secret)}`;
}
export function validSyncSession(token,secret,now=Date.now()){
 if(!secret||!token)return false;
 const parts=token.split('.');
 if(parts.length!==2||!equalSecret(parts[1],signature(parts[0],secret)))return false;
 try{const data=JSON.parse(Buffer.from(parts[0],'base64url').toString());return Number.isFinite(data.expires)&&data.expires>now&&data.expires<=now+sessionSeconds*1000;}catch{return false;}
}
export function isLocalSync(request){
 return process.env.NODE_ENV!=='production'&&['localhost','127.0.0.1','[::1]'].includes(new URL(request.url).hostname);
}
export function sameOrigin(request){
 try{
  const origin=new URL(request.headers.get('origin'));
  const host=request.headers.get('x-forwarded-host')||request.headers.get('host');
  return origin.host===host&&(origin.protocol==='https:'||isLocalSync(request));
 }catch{return false;}
}
export function canSync(request){
 if(isLocalSync(request))return true;
 const token=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(`${syncCookie}=`))?.slice(syncCookie.length+1);
 return validSyncSession(token,process.env.ORDER_SYNC_PASSWORD);
}
