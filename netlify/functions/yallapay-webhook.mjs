import { createHmac, timingSafeEqual } from 'node:crypto';
const json=(data,status=200)=>Response.json(data,{status,headers:{'cache-control':'no-store'}});
const env=k=>process.env[k];
async function patch(path,data){
 const r=await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`,{method:'PATCH',headers:{apikey:env('SUPABASE_SERVICE_ROLE_KEY'),Authorization:`Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`,'Content-Type':'application/json',Prefer:'return=representation'},body:JSON.stringify(data)});
 if(!r.ok) throw new Error(`Supabase update failed: ${r.status}`); return r.json();
}
export default async request=>{
 if(request.method!=='POST') return json({error:'Method not allowed'},405);
 if(!env('SUPABASE_URL')||!env('SUPABASE_SERVICE_ROLE_KEY')||!env('YALLAPAY_WEBHOOK_SECRET')) return json({error:'Webhook not configured'},503);
 const raw=Buffer.from(await request.arrayBuffer());
 const signature=request.headers.get('YallaPay-Signature')||'';
 const stamp=request.headers.get('YallaPay-TimeStamp')||'';
 let ts=Number(stamp);
 // Accept Unix seconds or milliseconds; reject stale webhook deliveries.
 if(ts>0 && ts<1e12) ts*=1000;
 if(!Number.isFinite(ts)||Math.abs(Date.now()-ts)>5*60*1000) return json({error:'Expired webhook'},401);
 const expected=createHmac('sha256',env('YALLAPAY_WEBHOOK_SECRET')).update(raw).digest('hex');
 const a=Buffer.from(signature,'hex'), b=Buffer.from(expected,'hex');
 if(a.length!==b.length||!timingSafeEqual(a,b)) return json({error:'Invalid signature'},401);
 let event; try{event=JSON.parse(raw.toString('utf8'));}catch{return json({error:'Invalid JSON'},400);}
 const ref=String(event.clientReferenceId||'');
 const states={SUCCESSFUL:'paid',FAILED:'failed',CANCELLED:'cancelled',REVOKED:'failed',EXPIRED:'failed'};
 const status=states[event.status]; if(!ref||!status) return json({error:'Unsupported event'},400);
 try{
  const q=`client_reference_id=eq.${encodeURIComponent(ref)}&select=id,order_id,status`;
  const get=await fetch(`${env('SUPABASE_URL')}/rest/v1/payments?${q}`,{headers:{apikey:env('SUPABASE_SERVICE_ROLE_KEY'),Authorization:`Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`}});
  if(!get.ok) throw new Error('Payment lookup failed'); const rows=await get.json(); if(!rows.length) return json({error:'Unknown payment reference'},404);
  const payment=rows[0];
  // Idempotent: repeated notifications cannot downgrade an already-paid payment.
  if(payment.status==='paid') return json({received:true});
  await patch(`payments?id=eq.${payment.id}`,{status,provider_reference_id:event.paymentReferenceId||null,webhook_payload:event,paid_at:status==='paid'?new Date().toISOString():null});
  await patch(`orders?id=eq.${payment.order_id}`,{payment_status:status, status:status==='paid'?'processing':'pending'});
  return json({received:true});
 }catch(e){return json({error:'Webhook processing failed'},500);}
};
