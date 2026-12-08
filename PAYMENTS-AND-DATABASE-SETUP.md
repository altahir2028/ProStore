# ShopZone: Supabase + Sudan payment setup

## Included
- `supabase/schema.sql`: PostgreSQL schema for profiles, catalog, addresses, orders, order items, payments, coupons, wishlists and store settings, with RLS policies.
- `netlify/functions/create-payment.mjs`: server-side YallaPay hosted checkout session creation. The browser sends only an order ID; the function authenticates the Supabase user and reads the amount from the database.
- `netlify/functions/yallapay-webhook.mjs`: HMAC-SHA256 webhook verification against the raw request body, five-minute timestamp window and idempotent payment updates.
- `netlify/functions/checkout-config.mjs`: public-only storefront settings.

## Important integration boundary
The current ShopZone storefront still uses its browser-local `LocalAPI` for demo data. The SQL schema and secure payment endpoints are production integration foundations; they do not silently migrate existing localStorage users/orders into Supabase. Before production, connect the storefront authentication, product reads, address reads, and server-side order creation to Supabase. Never create a payable order from a client-supplied total. The payment function intentionally accepts only an existing authenticated Supabase order ID.

## Setup
1. Create a Supabase project and run `supabase/schema.sql` in its SQL Editor.
2. In Supabase Auth, enable the required sign-in method(s). Promote the first store administrator by setting that user's `profiles.role` to `admin` in the SQL editor. Do not expose the service-role key in the website.
3. Create a YallaPay merchant account, complete business verification, and first test in Test Mode. YallaPay's Web Checkout currently accepts SDG only and documents a minimum of 1,000 SDG per payment. Direct API and mobile SDK are marked as coming soon in its docs.
4. Add the variables in `.env.example` to Netlify. Use the test token first. Keep `SUPABASE_SERVICE_ROLE_KEY`, `YALLAPAY_AUTH_TOKEN`, and `YALLAPAY_WEBHOOK_SECRET` server-side only.
5. In the YallaPay dashboard configure success/failure redirects and webhook URL: `https://YOUR_SITE/.netlify/functions/yallapay-webhook`. Set the webhook secret in Netlify to the same value.
6. Deploy to Netlify. After successful test transactions and verified callbacks, complete YallaPay business verification and switch to the live token.

## Start a payment
After a trusted server-side order creation flow has inserted an order in Supabase, call `POST /.netlify/functions/create-payment` with `Authorization: Bearer <Supabase access token>` and JSON `{ "orderId": "<uuid>" }`. The endpoint validates ownership and reads the SDG amount from the database, then returns `paymentUrl` for redirect.

## Sudan providers
YallaPay is the first provider implemented because its public documentation exposes a hosted checkout endpoint and a webhook signature contract. Noebs advertises merchant checkout and bank channels, but its public overview alone does not define a verified API contract; do not activate it until the merchant obtains official API credentials and current integration documentation. Bank transfer and wallet payments remain manual instructions with pending status until staff verify receipt.

## Sources
- YallaPay Web Checkout: https://yallapaysudan.com/ar/docs/web-checkout
- YallaPay Redirects & Webhooks: https://yallapaysudan.com/ar/docs/redirects-and-webhooks
- YallaPay Payment Status: https://yallapaysudan.com/ar/docs/checking-payment-status
- Noebs overview: https://noebs.sd/about/


## Sudanese bank transfers (Bankak / Faisal / Omdurman National)

The checkout supports manual bank-transfer instructions for Bank of Khartoum (Bankak), Faisal Islamic Bank (Fawry), and Omdurman National Bank. Configure the matching `BOK_*`, `FIB_*`, and `ONB_*` variables from `.env.example` in Netlify Site configuration > Environment variables, then redeploy. Only banks with an account number configured are displayed. `BOK_MERCHANT_QR_URL` may contain the merchant QR image URL issued by Bank of Khartoum.

Important: these settings do not create a direct bank API integration or automatically verify transfers. The merchant must obtain written merchant onboarding, API/QR specifications, credentials, and webhook details from each bank. Until then, orders remain pending and an authorized administrator must verify the transfer before marking an order paid. Do not request or store customer PINs, OTPs, or banking passwords. Never put bank API secrets in frontend variables.
