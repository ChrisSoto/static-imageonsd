import {randomBytes,createHash} from 'node:crypto';
const cookieName='imageon_designer';
export function designSession(request,create=false){
 const value=(request.headers.get('cookie')||'').split(';').map(s=>s.trim()).find(s=>s.startsWith(cookieName+'='))?.slice(cookieName.length+1);
 const token=/^[a-f0-9]{64}$/.test(value||'')?value:create?randomBytes(32).toString('hex'):null;
 return token?{id:createHash('sha256').update(token).digest('hex'),cookie:`${cookieName}=${token}; Path=/api/designer; HttpOnly; SameSite=Strict; Max-Age=2592000${process.env.NODE_ENV==='production'?'; Secure':''}`} : null;
}
export function designOrigin(request){
 try{return new URL(request.headers.get('origin')).host===(request.headers.get('x-forwarded-host')||request.headers.get('host'));}catch{return false;}
}
