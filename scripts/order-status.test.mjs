import {test} from 'node:test';
import assert from 'node:assert/strict';
import {prepareOrders} from '../lib/order-status.mjs';
import {parseOrderSpreadsheet} from '../lib/order-spreadsheet.mjs';
const order=(invoice,status='In Production',productionDueDate='2026-12-03')=>({invoice,status,productionDueDate});
test('filters dates/statuses, strips unrelated fields, and sorts invoice numbers numerically',()=>{
 assert.deepEqual(prepareOrders([order('100'),{...order('9'),customer:'private'},order('5','Order Ready for Pickup'),order('1','Picked up and paid.'),order('2','In Production','2026-12-02')]),[order('5','Order Ready for Pickup'),order('9'),order('100')]);
 assert.throws(()=>prepareOrders([order('1'),order('1')]));
 assert.throws(()=>prepareOrders([order('1','In Production','2026-02-30')]));
});
test('reads quoted multiline CSV, keeps permitted fields, and supports US date formatting',async()=>{
 const csv='Invoice #,Invoice Status,Production Due Date,Customer Full Name,Customer Notes\r\n100,In Production,2026-12-03,Alex Example,"private\nnotes"\r\n9,In Production,12/4/2026,Sam Sample,hidden\r\n7,Picked up and paid.,2026-12-04,Someone,hidden\r\n8,Waiting for Garments,2026-12-02,Someone,hidden';
 assert.deepEqual(await parseOrderSpreadsheet(Buffer.from(csv),'export.csv'),[{...order('9','In Production','2026-12-04'),customerName:'Sam Sample'},{...order('100'),customerName:'Alex Example'}]);
 await assert.rejects(()=>parseOrderSpreadsheet(Buffer.from('wrong,columns\na,b'),'bad.csv'),/Missing column/);
 await assert.rejects(()=>parseOrderSpreadsheet(Buffer.from('Invoice #,Invoice Status,Production Due Date,Customer Full Name\n9,In Production,not a date,Someone'),'bad.csv'),/invalid Production Due Date/);
});
test('manual import reads the real export, retains data on invalid uploads, and blocks browser writes and remote imports',async()=>{
 const base='http://127.0.0.1:3000';
 const response=await fetch(base+'/api/order-status/import',{method:'POST',headers:{Origin:base}});
 assert.equal(response.status,200);const result=await response.json();assert.equal(result.count,31);assert.ok(result.syncedAt);
 const saved=await(await fetch(base+'/api/order-status')).json();assert.equal(saved.orders.length,31);assert.ok(saved.orders.every(order=>!('customerName' in order)));assert.equal(saved.syncedAt,result.syncedAt);
 const match=await(await fetch(base+'/api/order-status?invoice=6918')).json();assert.equal(match.order.invoice,'6918');assert.ok(match.order.customerName);assert.equal(match.orders,undefined);
 assert.equal((await(await fetch(base+'/api/order-status?invoice=691')).json()).order,null);
 assert.equal((await fetch(base+'/api/order-status?invoice=')).status,400);
 const html=await(await fetch(base+'/order-status')).text();assert.ok(!html.includes(match.order.customerName));assert.ok(!html.includes('6918'));
 const form=new FormData();form.set('file',new File(['bad,headers\na,b'],'bad.csv',{type:'text/csv'}));
 assert.equal((await fetch(base+'/api/order-status/import',{method:'POST',headers:{Origin:base},body:form})).status,400);
 assert.deepEqual(await(await fetch(base+'/api/order-status')).json(),saved);
 assert.equal((await fetch(base+'/api/order-status/import',{method:'POST',headers:{Origin:'https://example.com'}})).status,403);
 assert.equal((await fetch(base+'/api/order-status',{method:'POST'})).status,410);
});
