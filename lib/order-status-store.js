import fs from 'node:fs/promises';
import path from 'node:path';
import {randomUUID} from 'node:crypto';
import deployedSnapshot from '../content/deployed-order-status.json';
import {prepareOrders} from './order-status.mjs';
import {getApps,initializeApp} from 'firebase-admin/app';
import {getFirestore} from 'firebase-admin/firestore';
const snapshotPath = path.join(process.cwd(), '.local', 'order-status.json');
function cloudSnapshot(){
 const app=getApps().find(app=>app.name==='order-status')||initializeApp({projectId:process.env.GOOGLE_CLOUD_PROJECT||'imageonsd-af038'},'order-status');
 return getFirestore(app).collection('orderStatus').doc('current');
}
export async function readOrderSnapshot() {
  if(process.env.ORDER_STATUS_STORE==='firestore'){
    const document=await cloudSnapshot().get();
    const snapshot=document.exists?document.data():deployedSnapshot;
    return {orders:prepareOrders(snapshot.orders),syncedAt:snapshot.syncedAt};
  }
  try {
    const snapshot = JSON.parse(await fs.readFile(snapshotPath, 'utf8'));
    return {orders: prepareOrders(snapshot.orders), syncedAt: snapshot.syncedAt};
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return {orders: prepareOrders(deployedSnapshot.orders), syncedAt: deployedSnapshot.syncedAt};
  }
}
export async function writeOrderSnapshot(orders) {
  const snapshot = {orders: prepareOrders(orders), syncedAt: new Date().toISOString()};
  if(process.env.ORDER_STATUS_STORE==='firestore'){
    snapshot.orders=snapshot.orders.map(({invoice,status,productionDueDate,customerLastName})=>({invoice,status,productionDueDate,customerLastName:customerLastName||''}));
    // One atomic document replacement keeps readers on a complete snapshot.
    await cloudSnapshot().set(snapshot);
    return snapshot;
  }
  await fs.mkdir(path.dirname(snapshotPath), {recursive:true});
  const temporary = `${snapshotPath}.${randomUUID()}.tmp`;
  await fs.writeFile(temporary, JSON.stringify(snapshot), {mode:0o600});
  await fs.rename(temporary, snapshotPath);
  return snapshot;
}
