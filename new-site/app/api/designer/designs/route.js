import {designerFirestore} from '../../../../lib/designer/firestore.mjs';
import {designOrigin,designSession} from '../../../../lib/designer/session.mjs';
import {mockupLimit,mockupFonts,garmentViews} from '../../../../lib/designer/mockup-model.mjs';
export const runtime='nodejs';
const validId=value=>typeof value==='string'&&/^[a-zA-Z0-9-]{1,80}$/.test(value);
const collection=session=>designerFirestore().collection('imageOnDesignerSessions').doc(session.id).collection('designs');
const photo=value=>!value||(()=>{try{const u=new URL(value);return u.protocol==='https:'&&u.hostname==='cdnm.sanmar.com'&&!u.port&&!u.username&&!u.password;}catch{return false;}})();
function validDesign(data){
 if(!data||!validId(data.id)||typeof data.person!=='string'||!data.person.trim()||data.person.length>160||!data.product||typeof data.product.style!=='string'||!/^[A-Za-z0-9._-]{1,60}$/.test(data.product.style)||!Array.isArray(data.product.colors)||data.product.colors.length>200||!photo(data.product.image)||typeof data.color!=='string'||!Array.isArray(data.views)||!data.views.length||data.views.length>3||new Set(data.views).size!==data.views.length||!Array.isArray(data.layers)||data.layers.length>50)return false;
 if(data.product.colors.some(c=>!c||typeof c.code!=='string'||!photo(c.image)||(c.views&&Object.values(c.views).some(url=>!photo(url)))))return false;
 const views=garmentViews(data.product,data.color);if(!data.product.colors.some(c=>c.code===data.color)||data.views.some(v=>!['front','back','side'].includes(v)||!views[v]))return false;
 return data.layers.every(l=>l&&validId(l.id)&&['front','back','side'].includes(l.view)&&['image','text'].includes(l.kind)&&[l.x,l.y,l.width,l.rotation,l.fontSize].every(Number.isFinite)&&l.x>=0&&l.x<=100&&l.y>=0&&l.y<=100&&l.width>=5&&l.width<=95&&l.rotation>=-180&&l.rotation<=180&&l.fontSize>=1&&l.fontSize<=20&&typeof l.name==='string'&&l.name.length<=240&&typeof l.text==='string'&&l.text.length<=1000&&mockupFonts.includes(l.font)&&/^#[a-f0-9]{6}$/i.test(l.color)&&typeof l.bold==='boolean'&&typeof l.italic==='boolean'&&(l.kind!=='image'||/^data:image\/(png|jpeg|webp);base64,[A-Za-z0-9+/=\r\n]+$/.test(l.image)));
}
export async function GET(request){
 const session=designSession(request,true),headers={'Cache-Control':'private, no-store','Set-Cookie':session.cookie};
 try{
  const id=new URL(request.url).searchParams.get('id');
  if(id){
   if(!validId(id))return Response.json({error:'Invalid design.'},{status:400,headers});
   const data=await designerFirestore().runTransaction(async tx=>{
    const ref=collection(session).doc(id),manifest=await tx.get(ref);if(!manifest.exists)return null;
    const count=manifest.get('chunks');if(!Number.isInteger(count)||count<1||count>20)throw Error('Invalid design data');
    const chunks=await tx.getAll(...Array.from({length:count},(_,i)=>ref.collection('chunks').doc(String(i))));
    const bytes=chunks.map(chunk=>{const data=chunk.get('data');if(!Buffer.isBuffer(data))throw Error('Missing artwork');return data;});
    return {...JSON.parse(Buffer.concat(bytes).toString('utf8')),updated:manifest.get('updated')};
   },{readOnly:true});
   return data?Response.json(data,{headers}):Response.json({error:'Design not found.'},{status:404,headers});
  }
  const designs=await collection(session).orderBy('updated','desc').limit(50).get();
  return Response.json(designs.docs.map(doc=>{const {person,style,color,updated}=doc.data();return {id:doc.id,person,style,color,updated};}),{headers});
 }catch(error){console.error('Design read failed:',error.message);return Response.json({error:'Your saved designs are temporarily unavailable.'},{status:503,headers});}
}
export async function POST(request){
 if(!designOrigin(request))return Response.json({error:'Open the designer from this website.'},{status:403});
 const session=designSession(request);if(!session)return Response.json({error:'Reload the designer before saving.'},{status:401});
 try{
  if(Number(request.headers.get('content-length'))>mockupLimit)return Response.json({error:'Use fewer or smaller images (8 MB maximum).'},{status:413});
  const raw=await request.text();if(Buffer.byteLength(raw)>mockupLimit)return Response.json({error:'Use fewer or smaller images (8 MB maximum).'},{status:413});
  let data;try{data=JSON.parse(raw);}catch{return Response.json({error:'Invalid design.'},{status:400});}
  if(!validDesign(data))return Response.json({error:'Check the design name, garment, and artwork before saving.'},{status:400});
  const updated=new Date().toISOString(),saved={...data,person:data.person.trim(),updated};
  const bytes=Buffer.from(JSON.stringify(saved)),count=Math.ceil(bytes.length/500000),ref=collection(session).doc(data.id);
  await designerFirestore().runTransaction(async tx=>{
   const current=await tx.get(ref);if(current.exists&&current.get('updated')!==data.updated)throw Error('conflict');
   if(!current.exists&&(await tx.get(collection(session).limit(50))).size>=50)throw Error('limit');
   for(let i=0;i<count;i++)tx.set(ref.collection('chunks').doc(String(i)),{data:bytes.subarray(i*500000,(i+1)*500000)});
   for(let i=count;i<(current.get('chunks')||0);i++)tx.delete(ref.collection('chunks').doc(String(i)));
   tx.set(ref,{person:saved.person,style:data.product.style,color:data.color,updated,chunks:count});
  });
  return Response.json({id:data.id,updated},{headers:{'Cache-Control':'private, no-store'}});
 }catch(error){
  const conflict=error.message==='conflict',limit=error.message==='limit';
  console.error('Design save failed:',error.message);
  return Response.json({error:conflict?'This design changed in another tab. Open it again before saving.':limit?'You have reached 50 saved designs. Export a PNG to keep another design.':'Your design could not be saved. Please try again.'},{status:conflict?409:limit?400:503});
 }
}
