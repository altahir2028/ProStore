const vm = require('vm'), fs = require('fs');
const store = {};
const ctx = vm.createContext({
  localStorage: { getItem: (k) => (k in store ? store[k] : null), setItem: (k, v) => (store[k] = String(v)), removeItem: (k) => delete store[k] },
  crypto: globalThis.crypto, TextEncoder, URLSearchParams, console, location: {}, Date, Math, JSON, Array, Object, Promise, Error, RegExp, Number, String, Map, Set, parseInt,
});
vm.runInContext('var SHIPPING = { freeOver: 50, flat: 5.99 };', ctx);
vm.runInContext(fs.readFileSync(require('path').join(__dirname, '../js/seed-data.js'), 'utf8') + '\n' + fs.readFileSync(require('path').join(__dirname, '../js/local-api.js'), 'utf8'), ctx);
const L = vm.runInContext('LocalAPI', ctx);

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : (fail++, console.log('FAIL:', m)); };
const api = (m, p, b) => L.handle(m, p, b);
const errs = async (fn, status, m) => { try { await fn(); fail++; console.log('FAIL (no error):', m); } catch (e) { e.status === status ? pass++ : (fail++, console.log('FAIL status', e.status, e.message, '|', m)); } };
const login = async (email, password) => { const r = await api('POST', '/auth/login', { email, password }); store.token = r.token; return r; };

(async () => {
  // catalog
  let r = await api('GET', '/products?limit=5');
  ok(r.pagination.total === 24 && r.data.length === 5, 'seeded 24 products');
  ok(r.data[0].category.name, 'category populated');
  r = await api('GET', '/products?q=air&sort=price_asc');
  ok(r.data.some(p => p.name.includes('Air Fryer')), 'search by name');
  r = await api('GET', '/products?category=books&sort=price_desc');
  ok(r.pagination.total === 4 && r.data[0].price >= r.data[3].price, 'category + sort');
  r = await api('GET', '/products?onSale=true'); ok(r.data.every(p => p.discountPercent > 0), 'onSale filter');
  r = await api('GET', '/products/suggest?q=sound'); ok(r.brands.includes('SoundWave'), 'suggest brand');
  r = await api('GET', '/products/suggest?q=watch'); ok(r.products.length === 1 && r.products[0].name.includes('Smart Watch'), 'suggest product');
  const first = (await api('GET', '/products?limit=1')).data[0];
  const detail = await api('GET', '/products/' + first.slug); ok(detail.data._id === first._id && detail.similar.length > 0, 'detail + similar');
  ok((await api('GET', '/content/home')).data.slides.length === 3, 'home content');

  // auth
  await errs(() => api('GET', '/cart'), 401, 'cart needs login');
  await errs(() => api('POST', '/auth/login', { email: 'user@example.com', password: 'wrong' }), 401, 'bad password');
  await errs(() => api('POST', '/auth/register', { name: 'A', email: 'x@y.com', password: 'short' }), 400, 'weak password');
  await errs(() => api('POST', '/auth/register', { name: 'A', email: 'user@example.com', password: 'Pass1234' }), 409, 'dup email');
  const reg = await api('POST', '/auth/register', { name: 'Sara Ali', email: 'sara@example.com', password: 'Pass1234' });
  ok(reg.user.role === 'user' && !reg.user.passwordHash, 'register hides hash');
  const mid = await api('POST', '/auth/register', { name: 'Hacker', email: 'h@example.com', password: 'Pass1234', role: 'admin' }); ok(mid.user.role === 'user', 'role not taken from body');
  await login('sara@example.com', 'Pass1234');
  ok((await api('GET', '/auth/me')).user.email === 'sara@example.com', 'me');
  await errs(() => api('GET', '/admin/stats'), 403, 'user cannot use admin');
  await errs(() => api('POST', '/products', {}), 403, 'user cannot create product');

  // address, cart, coupon, order
  await errs(() => api('POST', '/users/me/addresses', { fullName: 'Sara' }), 400, 'address validation');
  const addr = (await api('POST', '/users/me/addresses', { fullName: 'Sara Ali', phone: '1', street: '1 St', city: 'X', country: 'Y' })).data;
  ok(addr.isDefault, 'first address default');
  const p1 = (await api('GET', '/products?q=Yoga')).data[0], stock0 = p1.stock;
  await api('POST', '/cart', { productId: p1._id, quantity: 2 });
  await errs(() => api('PATCH', `/cart/items/${p1._id}`, { quantity: 9999 }), 400, 'qty over limit');
  let cart = await api('PATCH', `/cart/items/${p1._id}`, { quantity: 3 }); ok(cart.data.items[0].quantity === 3, 'update qty');
  await errs(() => api('POST', '/coupons/validate', { code: 'NOPE' }), 404, 'bad coupon');
  const cp = await api('POST', '/coupons/validate', { code: 'welcome10' }); ok(cp.discount > 0 && cp.code === 'WELCOME10', 'coupon valid: ' + cp.discount);
  await errs(() => api('POST', '/orders', { addressId: 'nope' }), 400, 'bad address');
  const order = (await api('POST', '/orders', { addressId: addr._id, paymentMethod: 'card_demo', couponCode: 'WELCOME10' })).data;
  const sub = Math.round(p1.price * 3 * 100) / 100, ship = sub >= 50 ? 0 : 5.99;
  ok(Math.abs(order.totalPrice - (sub - cp.discount + ship)) < 0.01, 'order total ' + order.totalPrice);
  ok(order.paymentStatus === 'paid' && order.paymentReference.startsWith('DEMO-'), 'demo payment');
  ok((await api('GET', '/cart')).data.items.length === 0, 'cart cleared');
  ok((await api('GET', '/products/' + p1._id)).data.stock === stock0 - 3, 'stock reduced');
  await errs(() => api('POST', '/orders', { addressId: addr._id }), 400, 'empty cart order');
  ok((await api('GET', '/orders/my')).data.length === 1, 'my orders');
  const canc = (await api('PATCH', `/orders/${order._id}/cancel`)).data;
  ok(canc.status === 'cancelled' && canc.paymentStatus === 'refunded', 'cancel + refund');
  ok((await api('GET', '/products/' + p1._id)).data.stock === stock0, 'stock restored');
  await errs(() => api('PATCH', `/orders/${order._id}/cancel`), 400, 'double cancel');

  // out-of-stock rollback
  const p2 = (await api('GET', '/products?q=Camping')).data[0];
  await api('POST', '/cart', { productId: p2._id, quantity: 1 });

  // wishlist + reviews
  await api('POST', '/wishlist/' + p2._id); ok((await api('GET', '/wishlist')).data.length === 1, 'wishlist add');
  await api('DELETE', '/wishlist/' + p2._id); ok((await api('GET', '/wishlist')).data.length === 0, 'wishlist remove');
  await errs(() => api('POST', '/reviews', { product: p2._id, rating: 9 }), 400, 'rating range');
  await api('POST', '/reviews', { product: p2._id, rating: 4, title: 'Good', comment: 'Nice tent' });
  await errs(() => api('POST', '/reviews', { product: p2._id, rating: 5 }), 409, 'one review per product');
  const after = (await api('GET', '/products/' + p2._id)).data; ok(after.ratingAvg === 4 && after.ratingCount === 1, 'rating recalculated');
  ok((await api('GET', '/reviews?product=' + p2._id)).data[0].user.name === 'Sara Ali', 'review list');

  // profile
  await errs(() => api('PATCH', '/users/me/password', { currentPassword: 'bad', newPassword: 'Newpass123' }), 400, 'wrong current pw');
  await api('PATCH', '/users/me/password', { currentPassword: 'Pass1234', newPassword: 'Newpass123' });
  await login('sara@example.com', 'Newpass123'); ok(true, 'login with new password');

  // second order for admin tests
  await api('POST', '/cart', { productId: p1._id, quantity: 1 });
  const o2 = (await api('POST', '/orders', { addressId: addr._id, paymentMethod: 'cod' })).data;
  ok(o2.paymentStatus === 'pending', 'cod pending');

  // admin
  await login('admin@example.com', 'Admin1234');
  const st = (await api('GET', '/admin/stats')).data;
  ok(st.orders === 2 && st.salesByDay.length === 14 && st.ordersByStatus.pending === 1 && st.topProducts.length >= 1, 'stats');
  ok((await api('GET', '/admin/orders?status=pending')).data[0].user.email === 'sara@example.com', 'admin orders');
  await errs(() => api('PATCH', `/admin/orders/${o2._id}/status`, { status: 'delivered' }), 400, 'invalid transition');
  await api('PATCH', `/admin/orders/${o2._id}/status`, { status: 'processing' });
  await api('PATCH', `/admin/orders/${o2._id}/status`, { status: 'shipped' });
  const del = (await api('PATCH', `/admin/orders/${o2._id}/status`, { status: 'delivered' })).data;
  ok(del.status === 'delivered' && del.paymentStatus === 'paid' && del.deliveredAt, 'delivered cod -> paid');
  const users = await api('GET', '/admin/users?q=sara'); ok(users.data.length === 1 && !users.data[0].passwordHash, 'admin users');
  const adminId = (await api('GET', '/auth/me')).user._id;
  await errs(() => api('PATCH', '/admin/users/' + adminId, { role: 'user' }), 400, 'cannot demote self');
  await errs(() => api('PATCH', '/admin/users/' + adminId, { isActive: false }), 400, 'cannot disable self');
  await api('PATCH', '/admin/users/' + users.data[0]._id, { isActive: false });
  await errs(() => login('sara@example.com', 'Newpass123'), 403, 'disabled user blocked');
  await login('admin@example.com', 'Admin1234');

  const cats = (await api('GET', '/categories')).data;
  const np = (await api('POST', '/products', { name: 'Test Lamp', brand: 'Lumo', category: cats[0]._id, price: 19.5, stock: 5, description: 'A lamp', images: ['a.jpg'] })).data;
  ok(np.slug.startsWith('test-lamp'), 'create product');
  await errs(() => api('POST', '/products', { name: '', brand: 'x' }), 400, 'product validation');
  await api('PUT', '/products/' + np._id, { isActive: false });
  await errs(() => api('GET', '/products/' + np._id), 404, 'hidden product 404 on storefront');
  ok((await api('GET', '/admin/products?q=lamp')).data.length === 1, 'admin sees hidden product');
  await errs(() => api('DELETE', '/categories/' + cats[0]._id), 400, 'category in use');
  await api('DELETE', '/products/' + np._id);
  const nc = (await api('POST', '/coupons', { code: 'save5', discountType: 'fixed', discountValue: 5 })).data; ok(nc.code === 'SAVE5', 'create coupon');
  await errs(() => api('POST', '/coupons', { code: 'SAVE5', discountType: 'fixed', discountValue: 5 }), 409, 'dup coupon');
  const hc = await api('PUT', '/admin/content/home', { slides: [{ theme: 's2', title: 'Hi', text: '', link: '', cta: 'Go' }], sections: { deals: false } });
  ok(hc.data.slides[0].link === 'products.html' && hc.data.sections.deals === false && hc.data.sections.brands === true, 'home content saved');
  await errs(() => api('PUT', '/admin/content/home', { slides: [{ theme: 's1', title: 'x', cta: 'y', link: 'javascript:alert(1)' }], sections: {} }), 400, 'unsafe link rejected');

  // persistence + rollback
  ok(JSON.parse(store.shopzone_db_v1).orders.length === 2, 'persisted to localStorage');
  const before = JSON.parse(store.shopzone_db_v1).products.length;
  await errs(() => api('POST', '/products', { name: 'Bad', brand: 'B', category: 'zzz', price: 1, stock: 1, description: 'd' }), 400, 'bad category');
  ok(JSON.parse(store.shopzone_db_v1).products.length === before, 'no partial write');

  console.log(`\n${pass} passed, ${fail} failed`);
  process.exit(fail ? 1 : 0);
})().catch((e) => { console.log('CRASH', e); process.exit(1); });
