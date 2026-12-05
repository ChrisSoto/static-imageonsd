const contactEndpoint='https://us-central1-imageonsd-af038.cloudfunctions.net/addContact/';
const failure='Unable to send your request. Please try again or call the shop.';

export async function handleContactRequest(request,send=fetch){
 const headers={'Cache-Control':'no-store'};
 function reply(data,status){return Response.json(data,{status,headers});}
 try{
  const origin=new URL(request.headers.get('origin'));
  const host=request.headers.get('x-forwarded-host')||request.headers.get('host');
  if(origin.host!==host)return reply({error:'Please send your message from this website.'},403);
 }catch{return reply({error:'Please send your message from this website.'},403);}
 if(!request.headers.get('content-type')?.startsWith('application/json'))return reply({error:'Invalid message format.'},415);
 if(Number(request.headers.get('content-length'))>24000)return reply({error:'Your message is too long.'},413);
 let input;
 try{const text=await request.text();if(Buffer.byteLength(text)>24000)return reply({error:'Your message is too long.'},413);input=JSON.parse(text);}catch{return reply({error:'Invalid message format.'},400);}
 if(!input||typeof input!=='object'||Array.isArray(input))return reply({error:'Invalid message format.'},400);
 const limits={name:200,email:254,phone:80,location:80,details:10000};
 const message={};
 for(const [key,limit] of Object.entries(limits)){
  if(input[key]!=null&&typeof input[key]!=='string')return reply({error:'Please check your contact information.'},400);
  message[key]=(input[key]||'').trim();
  if(message[key].length>limit)return reply({error:'Your message is too long.'},400);
 }
 if(!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(message.email))return reply({error:'Enter a valid email address.'},400);
 try{
  // The fixed upstream runs the existing email and lead-storage workflow.
  // Do not forward browser Origin, cookies, or authorization headers.
  const response=await send(contactEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(message),signal:AbortSignal.timeout(15000),redirect:'error'});
  const result=await response.json();
  if(!response.ok||!result.result)return reply({error:failure},502);
  return reply({success:true},200);
 }catch{return reply({error:failure},502);}
}
