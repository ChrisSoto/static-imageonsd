import fs from 'node:fs/promises';
import path from 'node:path';
import {parse} from 'csv-parse/sync';
import {readSheet} from 'read-excel-file/node';
import {prepareOrders, statusOrder} from './order-status.mjs';

function dateText(value){
  if(value instanceof Date)return value.toISOString().slice(0,10);
  const text=String(value??'').trim();
  if(/^\d{4}-\d{2}-\d{2}$/.test(text))return text;
  const match=text.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if(match)return `${match[3]}-${match[1].padStart(2,'0')}-${match[2].padStart(2,'0')}`;
  throw new Error('A selected order has an invalid Production Due Date.');
}
export async function parseOrderSpreadsheet(buffer,filename){
  if(buffer.length>10*1024*1024)throw new Error('Spreadsheet must be 10 MB or smaller.');
  const extension=path.extname(filename).toLowerCase();
  let rows;
  if(extension==='.csv')rows=parse(buffer,{bom:true,skip_empty_lines:true});
  else if(extension==='.xlsx')rows=await readSheet(buffer);
  else throw new Error('Choose a Printavo CSV or XLSX export.');
  const headers=rows[0]?.map(value=>String(value??'').trim())||[];
  const columns=['Invoice #','Invoice Status','Production Due Date','Customer Full Name'].map(name=>{
    const index=headers.indexOf(name);
    if(index<0)throw new Error(`Missing column: ${name}`);
    return index;
  });
  const orders=[];
  for(const row of rows.slice(1)){
    const status=String(row[columns[1]]??'').trim();
    if(!statusOrder.includes(status))continue;
    const rawDate=row[columns[2]];
    if(rawDate===null||rawDate===undefined||rawDate==='')continue;
    orders.push({invoice:String(row[columns[0]]??'').trim(),status,productionDueDate:dateText(rawDate),customerName:String(row[columns[3]]??'').trim()});
  }
  return prepareOrders(orders);
}
export async function latestOrderSpreadsheet(folder){
  const entries=await fs.readdir(folder,{withFileTypes:true});
  const files=await Promise.all(entries.filter(entry=>entry.isFile()&&!entry.name.startsWith('~$')&&/\.(csv|xlsx)$/i.test(entry.name)).map(async entry=>{
    const file=path.join(folder,entry.name);return {file,name:entry.name,modified:(await fs.stat(file)).mtimeMs};
  }));
  files.sort((a,b)=>b.modified-a.modified||a.name.localeCompare(b.name));
  if(!files.length)throw new Error('No CSV or XLSX spreadsheet found in the project folder.');
  const selected=files[0];
  const buffer=await fs.readFile(selected.file);
  return {orders:await parseOrderSpreadsheet(buffer,selected.name),filename:selected.name};
}
