import test from 'node:test';
import assert from 'node:assert/strict';
import {handleContactRequest} from '../lib/contact-request.mjs';
function request(body,origin='https://new.example'){
 return new Request('https://new.example/api/contact',{method:'POST',headers:{host:'new.example',origin,'Content-Type':'application/json',cookie:'private=value'},body:JSON.stringify(body)});
}
test('message is sent once to the fixed endpoint without browser credentials',async()=>{
 let calls=0;
 const response=await handleContactRequest(request({name:' Test ',email:'test@example.com',phone:'123',location:'Santee',details:'A quote',to:'untrusted@example.com'}),async(url,options)=>{
  calls++;assert.equal(url,'https://us-central1-imageonsd-af038.cloudfunctions.net/addContact/');
  assert.deepEqual(options.headers,{'Content-Type':'application/json'});
  assert.deepEqual(JSON.parse(options.body),{name:'Test',email:'test@example.com',phone:'123',location:'Santee',details:'A quote'});
  return Response.json({result:'Message written with ID: test'});
 });
 assert.equal(calls,1);assert.equal(response.status,200);assert.deepEqual(await response.json(),{success:true});
});
test('invalid messages and foreign origins never reach delivery',async()=>{
 const never=()=>{throw new Error('Must not send');};
 assert.equal((await handleContactRequest(request({email:''}),never)).status,400);
 assert.equal((await handleContactRequest(request({email:'test@example.com'},'https://other.example'),never)).status,403);
 assert.equal((await handleContactRequest(request({email:'test@example.com',details:'x'.repeat(25000)}),never)).status,413);
});
test('upstream errors produce a useful error and do not retry delivery',async()=>{
 for(const send of [async()=>Response.json({error:'failure'},{status:500}),async()=>new Response('not json'),async()=>{throw new TypeError('fetch failed');}]){
  let calls=0;const response=await handleContactRequest(request({email:'test@example.com'}),(...args)=>{calls++;return send(...args);});
  assert.equal(calls,1);assert.equal(response.status,502);assert.match((await response.json()).error,/call the shop/);
 }
});
