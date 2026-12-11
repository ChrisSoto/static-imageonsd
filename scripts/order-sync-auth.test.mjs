import test from 'node:test';
import assert from 'node:assert/strict';
import {createSyncSession,validSyncSession,sessionSeconds,sameOrigin,canSync,syncCookie} from '../lib/order-sync-auth.mjs';

test('sync sessions reject tampering, other secrets, and expiration',()=>{
 const now=Date.now(),secret='test-manager-password',token=createSyncSession(secret,now);
 assert.equal(validSyncSession(token,secret,now),true);
 assert.equal(validSyncSession(token+'x',secret,now),false);
 assert.equal(validSyncSession(token,'different-password',now),false);
 assert.equal(validSyncSession(token,secret,now+sessionSeconds*1000),false);
 assert.equal(validSyncSession('invalid',secret,now),false);
 assert.equal(validSyncSession(token,'',now),false);
});
test('production uploads require a signed session and matching origin',()=>{
 const priorMode=process.env.NODE_ENV,priorPassword=process.env.ORDER_SYNC_PASSWORD;
 process.env.NODE_ENV='production';process.env.ORDER_SYNC_PASSWORD='test-manager-password';
 try{
  const request=new Request('https://example.com/api/order-status/import',{headers:{host:'example.com',origin:'https://example.com'}});
  assert.equal(sameOrigin(request),true);assert.equal(canSync(request),false);
  const authorized=new Request(request,{headers:{...Object.fromEntries(request.headers),cookie:`${syncCookie}=${createSyncSession(process.env.ORDER_SYNC_PASSWORD)}`}});
  assert.equal(canSync(authorized),true);
  assert.equal(sameOrigin(new Request(request,{headers:{host:'example.com',origin:'https://other.com'}})),false);
  assert.equal(canSync(new Request('http://localhost/api/order-status/import')),false);
 }finally{
  if(priorMode===undefined)delete process.env.NODE_ENV;else process.env.NODE_ENV=priorMode;
  if(priorPassword===undefined)delete process.env.ORDER_SYNC_PASSWORD;else process.env.ORDER_SYNC_PASSWORD=priorPassword;
 }
});
