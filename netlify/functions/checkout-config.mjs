// Public payment display configuration only. Never return bank API credentials or secrets.
export default async () => {
  const wallets=(process.env.SDG_WALLETS||'').split(';').filter(Boolean).map(entry=>{const [name,number,accountName='']=entry.split('|');return {name,number,accountName};});
  const banks = [
    { id:'bank_of_khartoum', name:'Bank of Khartoum (Bankak)', accountName:process.env.BOK_ACCOUNT_NAME||'', accountNumber:process.env.BOK_ACCOUNT_NUMBER||'', branch:process.env.BOK_BRANCH||'', qrImageUrl:process.env.BOK_MERCHANT_QR_URL||'', enabled:!!process.env.BOK_ACCOUNT_NUMBER },
    { id:'faisal_islamic', name:'Faisal Islamic Bank (Fawry)', accountName:process.env.FIB_ACCOUNT_NAME||'', accountNumber:process.env.FIB_ACCOUNT_NUMBER||'', branch:process.env.FIB_BRANCH||'', qrImageUrl:'', enabled:!!process.env.FIB_ACCOUNT_NUMBER },
    { id:'omdurman_national', name:'Omdurman National Bank', accountName:process.env.ONB_ACCOUNT_NAME||'', accountNumber:process.env.ONB_ACCOUNT_NUMBER||'', branch:process.env.ONB_BRANCH||'', qrImageUrl:'', enabled:!!process.env.ONB_ACCOUNT_NUMBER }
  ].filter(b=>b.enabled);
  return Response.json({sdgPerUsd:Number(process.env.SDG_PER_USD)||null,banks,wallets,localGatewayEnabled:false,internationalCardsEnabled:false},{headers:{'cache-control':'no-store'}});
};
