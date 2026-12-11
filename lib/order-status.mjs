export const cutoff = '2026-12-03';
export const statusOrder = ['Order Ready for Pickup', 'Waiting for Garments', 'In Production', 'EMB - In Production'];
export function lastNameFromCustomerName(name=''){
  const person=name.split(/\s+[-–—]\s+/)[0].trim();
  if(person.includes(','))return person.split(',')[0].trim();
  const words=person.split(/\s+/).filter(Boolean);
  if(/^(jr\.?|sr\.?|ii|iii|iv)$/i.test(words.at(-1)||''))words.pop();
  return words.at(-1)||'';
}
export function pickupCutoff(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Los_Angeles',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const get=type=>parts.find(part=>part.type===type).value;
  const day=new Date(`${get('year')}-${get('month')}-${get('day')}T00:00:00Z`);
  day.setUTCDate(day.getUTCDate()-7);
  return day.toISOString().slice(0,10);
}
export function prepareOrders(rows) {
  if (!Array.isArray(rows) || rows.length > 10000) throw new Error('Invalid order list');
  const seen = new Set();
  return rows.flatMap(row => {
    const {invoice, status, productionDueDate} = row;
    if (!/^\d{1,12}$/.test(invoice) || typeof invoice !== 'string' || typeof status !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(productionDueDate) || new Date(`${productionDueDate}T00:00:00Z`).toISOString().slice(0,10) !== productionDueDate) throw new Error('Invalid order fields');
    if (!statusOrder.includes(status) || productionDueDate < (status==='Order Ready for Pickup'?pickupCutoff():cutoff)) return [];
    if (seen.has(invoice)) throw new Error('Duplicate invoice');
    seen.add(invoice);
    const customerName=typeof row.customerName==='string'?row.customerName.trim().slice(0,200):'';
    const customerLastName=typeof row.customerLastName==='string'?row.customerLastName.trim().slice(0,100):lastNameFromCustomerName(customerName);
    return [{invoice, status, productionDueDate,...(customerName?{customerName}:{}),...(customerLastName?{customerLastName}:{})}];
  }).sort((a,b) => statusOrder.indexOf(a.status)-statusOrder.indexOf(b.status) || Number(a.invoice)-Number(b.invoice));
}
