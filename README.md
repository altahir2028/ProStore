# AltahirStore : متجر إلكتروني ثابت (بدون خادم وبدون قاعدة بيانات)

متجر يحاكي Amazon يعمل بالكامل داخل المتصفح (HTML + CSS + JavaScript).
كل "الخادم" موجود في `js/local-api.js` ويحفظ البيانات في `localStorage`.

## التشغيل محلياً
افتح مجلد المشروع في Visual Studio / VS Code وشغّل خادماً ثابتاً، مثلاً:

    npx serve .

ثم افتح الرابط الذي يظهر (غالباً http://localhost:3000).
يمكنك أيضاً فتح `index.html` مباشرة بالنقر المزدوج، لكن الأفضل استخدام خادم محلي.

## الحسابات التجريبية
- مدير: `admin@example.com` / `Admin1234` (لوحة الإدارة: `admin.html`)
- مستخدم: `user@example.com` / `User1234`
- كوبون: `WELCOME10`

## النشر المجاني (ارفع محتويات هذا المجلد كما هي)
- **GitHub Pages:** ارفع الملفات إلى مستودع، ثم Settings ← Pages ← اختر الفرع `main` والمجلد `/ (root)`.
- **Netlify:** اسحب المجلد إلى app.netlify.com/drop.
- **Cloudflare Pages:** أنشئ مشروعاً من المستودع، واترك أمر البناء فارغاً ومجلد الإخراج `/`.

لا يحتاج الموقع إلى أي أوامر بناء.

## ملاحظات مهمة
- البيانات (الحسابات والسلة والطلبات والتعديلات) تُحفظ **في متصفح كل زائر فقط**؛ لا تنتقل بين الأجهزة، ولا يرى المدير طلبات الزوار الآخرين.
- مسح بيانات المتصفح يعيد الموقع إلى بياناته التجريبية. يوجد رابط "Reset demo data" أسفل الصفحات.
- هذا نموذج تجريبي: يمكن لأي شخص قراءة البيانات وتعديلها من أدوات المطور، فلا تستخدمه لعملاء حقيقيين أو كلمات مرور حقيقية أو دفع حقيقي. الدفع تجريبي ولا تُجمع بيانات بطاقات.
- صور المنتجات من picsum.photos وتحتاج اتصالاً بالإنترنت.

## تعديل البيانات الأولية
المنتجات والتصنيفات والحسابات التجريبية في `js/seed-data.js`. بعد تعديله اضغط "Reset demo data" ليُعاد بناء قاعدة المتصفح.

## تثبيته كتطبيق (PWA)
الموقع قابل للتثبيت على الهاتف والحاسوب ويعمل دون اتصال للصفحات التي زرتها.
- **Android (Chrome):** افتح الموقع ثم اضغط رابط "Install app" أسفل أي صفحة، أو القائمة ⋮ ← Install app.
- **iPhone (Safari):** زر المشاركة ← Add to Home Screen.
- **الحاسوب (Chrome/Edge):** أيقونة التثبيت في شريط العنوان.

شروط مهمة:
- يعمل التثبيت عبر **HTTPS** (GitHub Pages وNetlify وCloudflare توفره تلقائياً) أو على `localhost`. لا يعمل عند فتح `index.html` مباشرة من القرص.
- بعد كل نشر لتعديلات، غيّر `VERSION` في أول ملف `sw.js` (مثلاً `v2`) كي تصل الملفات الجديدة للمستخدمين.
- الصور من الإنترنت لا تظهر دون اتصال إلا إذا سبق تحميلها.
- الملفات: `manifest.webmanifest` (اسم التطبيق وألوانه وأيقوناته) و`sw.js` (التخزين المؤقت) و`images/icon-*.png`.

## الاختبار الآلي (اختياري، يتطلب Node.js)

    node tests/local-api.test.js

## الهيكل
- `*.html`: الصفحات (الرئيسية، المنتجات، التفاصيل، السلة، الدفع، الحساب، الطلبات، المفضلة، الإدارة)
- `css/main.css`: التصميم
- `js/api.js`: أدوات مشتركة · `js/local-api.js`: "الخادم" داخل المتصفح · `js/seed-data.js`: البيانات الأولية
- `js/main.js` والباقي: واجهة كل صفحة


## اللغات
يدعم المتجر العربية والإنجليزية. استخدم زر **العربية / English** في الشريط العلوي للتبديل؛ يتم حفظ اختيار اللغة في المتصفح ويُطبّق اتجاه RTL للعربية وLTR للإنجليزية على جميع الصفحات.


## Bilingual product and category management
The admin dashboard now accepts English and Arabic product names, brands, and descriptions, plus English and Arabic category names and descriptions. English fields remain the required default/fallback fields; Arabic fields are optional. Values are stored separately as `nameAr`, `brandAr`, `descriptionAr` on products and `nameAr`, `descriptionAr` on categories. The local demo API persists these fields in its browser database.


## Checkout updates (USD / SDG and Sudan payment methods)
The checkout now supports USD and an optional SDG display/checkout amount, cash on delivery, bank transfer, and configurable Sudanese e-wallet instructions. Product thumbnails are retained in the order review. The cart and admin pages are unchanged. Orders keep their accounting total in USD and also record `currency`, `exchangeRate`, and `displayTotal` for display/reference.

### Netlify deployment
Deploy the contents of this folder (not the parent ZIP folder) to Netlify. `netlify.toml` publishes the current directory and deploys the functions in `netlify/functions`.

Configure these **Netlify Site configuration → Environment variables** (never add secret values to frontend JS):
- `SDG_PER_USD`: store-approved SDG per USD rate. The SDG option remains disabled if unset.
- `BANK_NAME`, `BANK_ACCOUNT_NAME`, `BANK_ACCOUNT_NUMBER`, `BANK_BRANCH`: optional bank transfer instructions.
- `SDG_WALLETS`: optional semicolon-separated entries in `Wallet Name|Receiving Number|Account Name` format.
- `LOCAL_GATEWAY_API_URL`, `LOCAL_GATEWAY_SECRET`: reserved server-only credentials for the verified local gateway adapter. The supplied function intentionally fails closed until the exact provider API contract and callback/signature verification are implemented.

**Payment provider status:** No local gateway or international card processor was specified or verified in the supplied project. Therefore those methods are visibly marked unavailable; the code does not pretend to charge a card or confirm a payment. Do not enable real payments until the merchant account, provider API documentation, webhook signature verification, success/failure callbacks, and settlement process have been tested. `create-payment.mjs` is a secure server-side integration boundary, not a live gateway integration. Never collect or store card numbers, CVV, or secret API keys in this static storefront.

**Important existing limitation:** `js/local-api.js` is still a browser-local demo backend. Netlify Functions protect server-side credentials, but they do not turn browser-local orders/users into a shared production database. Before accepting real customer orders, replace the demo data layer with a persistent authenticated backend and verify orders server-side. Bank transfers and wallet payments remain pending until staff manually verifies receipt.
