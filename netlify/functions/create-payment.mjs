import { randomUUID } from 'node:crypto';

const json = (data, status=200) => Response.json(data, { status, headers: { 'cache-control': 'no-store' } });
const env = (k) => process.env[k];
async function sb(path, options={}) {
  const r = await fetch(`${env('SUPABASE_URL')}/rest/v1/${path}`, {
    ...options,
    headers: { apikey: env('SUPABASE_SERVICE_ROLE_KEY'), Authorization: `Bearer ${env('SUPABASE_SERVICE_ROLE_KEY')}`, 'Content-Type':'application/json', Prefer:'return=representation', ...(options.headers||{}) }
  });
  const body = await r.text();
  if (!r.ok) throw new Error(`Database request failed (${r.status}): ${body.slice(0,300)}`);
  return body ? JSON.parse(body) : [];
}
export default async (request) => {
  if (request.method !== 'POST') return json({error:'Method not allowed'},405);
  const origin=request.headers.get('origin');
  if (env('URL') && origin && new URL(origin).origin !== new URL(env('URL')).origin) return json({error:'Origin not allowed'},403);
  if (!env('SUPABASE_URL') || !env('SUPABASE_SERVICE_ROLE_KEY') || !env('YALLAPAY_AUTH_TOKEN')) return json({error:'Database or YallaPay credentials are not configured.'},503);
  const auth=request.headers.get('authorization')||'';
  const token=auth.startsWith('Bearer ')?auth.slice(7):'';
  if (!token) return json({error:'Sign in required.'},401);
  try {
    const userRes=await fetch(`${env('SUPABASE_URL')}/auth/v1/user`,{headers:{apikey:env('SUPABASE_ANON_KEY')||env('SUPABASE_SERVICE_ROLE_KEY'),Authorization:`Bearer ${token}`}});
    if (!userRes.ok) return json({error:'Invalid session.'},401);
    const user=await userRes.json();
    const input=await request.json();
    const orderId=String(input.orderId||'');
    if (!/^[0-9a-f-]{20,40}$/i.test(orderId)) return json({error:'Invalid order.'},400);
    const orders=await sb(`orders?id=eq.${encodeURIComponent(orderId)}&user_id=eq.${encodeURIComponent(user.id)}&select=id,total_amount,currency,payment_status,status`);
    const order=orders[0];
    if (!order) return json({error:'Order not found.'},404);
    if (order.payment_status==='paid') return json({error:'Order already paid.'},409);
    if (order.currency!=='SDG' || Number(order.total_amount)<1000) return json({error:'YallaPay Web Checkout requires an SDG payment of at least 1,000 SDG.'},400);
    const reference=randomUUID();
    const date=new Date().toISOString().slice(0,10);
    await sb('payments',{method:'POST',body:JSON.stringify({order_id:order.id,provider:'yallapay',client_reference_id:reference,amount:order.total_amount,currency:'SDG',status:'pending',transaction_date:date})});
    const gateway=await fetch('https://gateway.yallapaysudan.com/api/v1/gateway/generatePaymentLink',{method:'POST',headers:{Authorization:`Bearer ${env('YALLAPAY_AUTH_TOKEN')}`,'Content-Type':'application/json'},body:JSON.stringify({amount:Number(order.total_amount),paymentSuccessfulRedirectUrl:env('PAYMENT_SUCCESS_URL'),paymentFailedRedirectUrl:env('PAYMENT_FAILED_URL'),clientReferenceId:reference,description:`ShopZone order ${order.id}`,commissionPaidByCustomer:false})});
    const result=await gateway.json().catch(()=>({}));
    if (!gateway.ok || result.responseCode!=='0' || !result.paymentUrl) {
      await sb(`payments?client_reference_id=eq.${encodeURIComponent(reference)}`,{method:'PATCH',body:JSON.stringify({status:'failed',provider_response:result})});
      return json({error:'Payment provider could not create checkout session.',details:result.responseMessage||'Provider error'},502);
    }
    await sb(`payments?client_reference_id=eq.${encodeURIComponent(reference)}`,{method:'PATCH',body:JSON.stringify({payment_url:result.paymentUrl,provider_reference_id:result.paymentReferenceId||null,provider_response:result})});
    return json({paymentUrl:result.paymentUrl,reference});
  } catch(e) { return json({error:'Unable to start payment.',details:env('NODE_ENV')==='development'?e.message:undefined},500); }
};
