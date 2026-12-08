/*
 * LocalAPI: runs the store's "backend" inside the browser (no server, no database).
 * It answers the same endpoints the pages already call, e.g. api('/products?sort=rating'),
 * and keeps everything in localStorage. Data therefore lives per browser/device.
 *
 * NOTE: this is a demo-grade backend. Anyone can open dev tools and read or change the
 * data, so never use it for real customers, real passwords or real payments.
 */
const LocalAPI = (() => {
  const KEY = 'shopzone_db_v1';
  const EMAIL_RE = /^\S+@\S+\.\S+$/;
  const PASS_RE = /^(?=.*[A-Za-z])(?=.*\d).{8,}$/;
  const FLOW = { pending: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['delivered'] };
  const STATUSES = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
  const THEMES = ['s1', 's2', 's3'];
  const SECTION_KEYS = ['categories', 'bestSellers', 'deals', 'newArrivals', 'recommended', 'trending', 'categoryRows', 'brands'];

  class HttpError extends Error {
    constructor(status, message) {
      super(message);
      this.status = status;
    }
  }
  const bad = (m) => new HttpError(400, m);
  const missing = (m) => new HttpError(404, m);
  const conflict = (m) => new HttpError(409, m);

  const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => b.toString(16).padStart(2, '0')).join('');
  const now = () => new Date().toISOString();
  const r2 = (n) => Math.round(n * 100) / 100;
  const str = (v) => (v == null ? '' : String(v).trim());
  const clone = (o) => (o === undefined ? undefined : JSON.parse(JSON.stringify(o)));
  const slugify = (t) => String(t).toLowerCase().trim().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '');
  const escapeRegex = (s) => String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const shipFor = (subtotal) => (subtotal <= 0 || subtotal >= SHIPPING.freeOver ? 0 : SHIPPING.flat);
  const has = (o, k) => o[k] !== undefined;

  // ---------- password hashing (SHA-256 + per-user salt) ----------
  async function sha256(text) {
    if (globalThis.crypto && crypto.subtle) {
      const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
      return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('');
    }
    let h = 5381; // weak fallback for non-secure (plain http) contexts
    for (const ch of text) h = ((h << 5) + h + ch.charCodeAt(0)) | 0;
    return 'f' + (h >>> 0).toString(16);
  }
  async function hashPassword(password) {
    const salt = uid();
    return { salt, passwordHash: await sha256(salt + password) };
  }
  async function checkPassword(user, password) {
    return user.passwordHash === (await sha256(user.salt + String(password || '')));
  }

  // ---------- database ----------
  let db = null;
  const load = () => {
    try {
      return JSON.parse(localStorage.getItem(KEY));
    } catch {
      return null;
    }
  };
  const save = () => localStorage.setItem(KEY, JSON.stringify(db));

  async function buildSeed() {
    const d = { seeded: true, users: [], categories: [], products: [], orders: [], carts: [], reviews: [], wishlists: [], coupons: [], addresses: [], sessions: {}, settings: { home: clone(SEED.home), payments: { sdgPerUsd: null, banks: [{id:'bank_of_khartoum',name:'بنك الخرطوم (بنكك)',accountName:'',accountNumber:'',branch:'',instructions:'',enabled:true},{id:'faisal_islamic',name:'بنك فيصل الإسلامي (فوري)',accountName:'',accountNumber:'',branch:'',instructions:'',enabled:true},{id:'omdurman_national',name:'بنك أم درمان الوطني',accountName:'',accountNumber:'',branch:'',instructions:'',enabled:true}], wallets: [{id:'wallet_1',name:'محفظة إلكترونية',number:'',accountName:'',instructions:'',enabled:false}], localGatewayEnabled:false, internationalCardsEnabled:false } } };
    for (const u of SEED.users) {
      d.users.push({ _id: uid(), name: u.name, email: u.email, role: u.role, isActive: true, phone: '', createdAt: now(), updatedAt: now(), ...(await hashPassword(u.password)) });
    }
    SEED.categories.forEach((c) => d.categories.push({ _id: uid(), name: c.name, slug: slugify(c.name), image: c.image, description: '', parent: null, isActive: true, createdAt: now() }));
    const t = Date.now();
    SEED.products.forEach((p, i) => {
      const cat = d.categories.find((c) => c.name === p.category);
      d.products.push({
        _id: uid(), name: p.name, slug: `${slugify(p.name)}-${uid().slice(0, 5)}`, description: p.description, price: p.price, originalPrice: p.originalPrice,
        images: p.images, category: cat._id, brand: p.brand, stock: p.stock, tags: p.tags, ratingAvg: p.ratingAvg, ratingCount: p.ratingCount,
        sold: p.sold, isFeatured: p.isFeatured, isActive: true, createdAt: new Date(t - i * 60000).toISOString(), updatedAt: now()
      });
    });
    SEED.coupons.forEach((c) => d.coupons.push({ _id: uid(), usedCount: 0, isActive: true, usageLimit: null, expiresAt: null, createdAt: now(), ...c }));
    const demo = d.users.find((u) => u.role === 'user');
    d.addresses.push({ _id: uid(), user: demo._id, createdAt: now(), ...SEED.demoAddress });
    return d;
  }

  const ready = (async () => {
    db = load();
    if (!db || !db.seeded) {
      db = await buildSeed();
      save();
    } else {
      db.settings = db.settings || { home: clone(SEED.home) };
      if (!db.settings.payments) db.settings.payments = { sdgPerUsd:null, banks:[{id:'bank_of_khartoum',name:'بنك الخرطوم (بنكك)',enabled:false},{id:'faisal_islamic',name:'بنك فيصل الإسلامي (فوري)',enabled:false},{id:'omdurman_national',name:'بنك أم درمان الوطني',enabled:false}], wallets:[], localGatewayEnabled:false, internationalCardsEnabled:false };
      save();
    }
  })();

  // ---------- router ----------
  const routes = [];
  const route = (method, pattern, handler) => {
    const keys = [];
    const re = new RegExp('^' + pattern.replace(/:(\w+)/g, (_, k) => (keys.push(k), '([^/]+)')) + '$');
    routes.push({ method, re, keys, handler });
  };

  async function handle(method, fullPath, body) {
    await ready;
    const [path, qs] = fullPath.split('?');
    const query = Object.fromEntries(new URLSearchParams(qs || ''));
    for (const r of routes) {
      if (r.method !== method) continue;
      const m = path.match(r.re);
      if (!m) continue;
      const params = Object.fromEntries(r.keys.map((k, i) => [k, decodeURIComponent(m[i + 1])]));
      try {
        const result = await r.handler({ params, query, body: body || {} });
        if (method !== 'GET') save();
        return clone(result);
      } catch (err) {
        if (method !== 'GET') db = load() || db; // roll back any partial changes
        throw err;
      }
    }
    throw missing(`Not found: ${path}`);
  }

  // ---------- auth helpers ----------
  const currentUser = () => {
    const token = localStorage.getItem('token');
    const id = token && db.sessions[token];
    const u = id && db.users.find((x) => x._id === id);
    return u && u.isActive ? u : null;
  };
  const needUser = () => {
    const u = currentUser();
    if (!u) throw new HttpError(401, 'Please log in to continue');
    return u;
  };
  const needAdmin = () => {
    const u = needUser();
    if (u.role !== 'admin') throw new HttpError(403, 'You do not have permission to do this');
    return u;
  };
  const publicUser = (u) => {
    const { passwordHash, salt, ...rest } = u;
    return rest;
  };
  const startSession = (user) => {
    const token = uid() + uid();
    db.sessions[token] = user._id;
    return token;
  };

  // ---------- shared helpers ----------
  const paginate = (list, q, def = 12, max = 60) => {
    const page = Math.max(parseInt(q.page, 10) || 1, 1);
    const limit = Math.min(Math.max(parseInt(q.limit, 10) || def, 1), max);
    return { data: list.slice((page - 1) * limit, page * limit), pagination: { page, limit, total: list.length, pages: Math.ceil(list.length / limit) } };
  };
  const catRef = (id) => {
    const c = db.categories.find((x) => x._id === id);
    return c ? { _id: c._id, name: c.name, slug: c.slug } : null;
  };
  const outProduct = (p) => ({ ...p, category: catRef(p.category), discountPercent: p.originalPrice && p.originalPrice > p.price ? Math.round((1 - p.price / p.originalPrice) * 100) : 0 });
  const findProduct = (key) => db.products.find((p) => p._id === key || p.slug === key);
  const SORTS = {
    price_asc: (a, b) => a.price - b.price,
    price_desc: (a, b) => b.price - a.price,
    rating: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount,
    popular: (a, b) => b.sold - a.sold,
    newest: (a, b) => b.createdAt.localeCompare(a.createdAt)
  };

  function recalcRating(productId) {
    const list = db.reviews.filter((r) => r.product === productId);
    const p = db.products.find((x) => x._id === productId);
    if (!p) return;
    p.ratingCount = list.length;
    p.ratingAvg = list.length ? Math.round((list.reduce((s, r) => s + r.rating, 0) / list.length) * 10) / 10 : 0;
  }

  function couponDiscount(c, subtotal) {
    if (!c.isActive) throw bad('Coupon is not active');
    if (c.expiresAt && new Date(c.expiresAt) < new Date()) throw bad('Coupon has expired');
    if (c.usageLimit && c.usedCount >= c.usageLimit) throw bad('Coupon usage limit reached');
    if (subtotal < (c.minOrderAmount || 0)) throw bad(`Minimum order amount is ${c.minOrderAmount}`);
    let d = c.discountType === 'percent' ? (subtotal * c.discountValue) / 100 : c.discountValue;
    if (c.maxDiscount) d = Math.min(d, c.maxDiscount);
    return r2(Math.min(d, subtotal));
  }

  function restockOrder(order) {
    order.items.forEach((i) => {
      const p = db.products.find((x) => x._id === i.product);
      if (p) { p.stock += i.quantity; p.sold = Math.max(0, p.sold - i.quantity); }
    });
    if (order.coupon) {
      const c = db.coupons.find((x) => x.code === order.coupon);
      if (c && c.usedCount > 0) c.usedCount -= 1;
    }
  }

  const getCart = (userId) => {
    let c = db.carts.find((x) => x.user === userId);
    if (!c) { c = { _id: uid(), user: userId, items: [] }; db.carts.push(c); }
    return c;
  };
  const cartResponse = (userId) => {
    const cart = getCart(userId);
    const items = cart.items
      .map((i) => ({ p: db.products.find((x) => x._id === i.product), quantity: i.quantity }))
      .filter((i) => i.p && i.p.isActive)
      .map((i) => ({ product: { _id: i.p._id, name: i.p.name, slug: i.p.slug, price: i.p.price, images: i.p.images, stock: i.p.stock, isActive: i.p.isActive }, quantity: i.quantity }));
    return { success: true, data: { items } };
  };
  const wishlistResponse = (userId) => {
    const wl = db.wishlists.find((x) => x.user === userId);
    return { success: true, data: wl ? wl.products.map((id) => db.products.find((p) => p._id === id)).filter((p) => p && p.isActive).map(outProduct) : [] };
  };

  // ===================== AUTH =====================
  route('POST', '/auth/register', async ({ body }) => {
    const name = str(body.name), email = str(body.email).toLowerCase();
    if (!name) throw bad('Name is required');
    if (!EMAIL_RE.test(email)) throw bad('Valid email is required');
    if (!PASS_RE.test(body.password || '')) throw bad('Password must be at least 8 characters and include a letter and a number');
    if (db.users.some((u) => u.email === email)) throw conflict('email already exists');
    const user = { _id: uid(), name, email, role: 'user', isActive: true, phone: '', createdAt: now(), updatedAt: now(), ...(await hashPassword(body.password)) };
    db.users.push(user);
    return { success: true, token: startSession(user), user: publicUser(user) };
  });

  route('POST', '/auth/login', async ({ body }) => {
    const user = db.users.find((u) => u.email === str(body.email).toLowerCase());
    if (!user || !(await checkPassword(user, body.password))) throw new HttpError(401, 'Incorrect email or password');
    if (!user.isActive) throw new HttpError(403, 'This account has been disabled');
    return { success: true, token: startSession(user), user: publicUser(user) };
  });

  route('GET', '/auth/me', () => ({ success: true, user: publicUser(needUser()) }));

  route('POST', '/auth/logout', () => {
    needUser();
    delete db.sessions[localStorage.getItem('token')];
    return { success: true, message: 'Logged out' };
  });

  // ===================== USERS =====================
  route('PATCH', '/users/me', ({ body }) => {
    const u = needUser();
    if (has(body, 'name')) { if (!str(body.name)) throw bad('Name cannot be empty'); u.name = str(body.name); }
    if (has(body, 'email')) {
      const email = str(body.email).toLowerCase();
      if (!EMAIL_RE.test(email)) throw bad('Valid email is required');
      if (db.users.some((x) => x.email === email && x._id !== u._id)) throw conflict('email already exists');
      u.email = email;
    }
    if (has(body, 'phone')) u.phone = str(body.phone);
    u.updatedAt = now();
    return { success: true, user: publicUser(u) };
  });

  route('PATCH', '/users/me/password', async ({ body }) => {
    const u = needUser();
    if (!body.currentPassword) throw bad('Current password is required');
    if (!PASS_RE.test(body.newPassword || '')) throw bad('Password must be at least 8 characters and include a letter and a number');
    if (!(await checkPassword(u, body.currentPassword))) throw bad('Current password is incorrect');
    Object.assign(u, await hashPassword(body.newPassword));
    return { success: true, message: 'Password updated' };
  });

  const ADDR_REQUIRED = [['fullName', 'Full name'], ['phone', 'Phone'], ['street', 'Street'], ['city', 'City'], ['country', 'Country']];
  const ADDR_FIELDS = ['label', 'fullName', 'phone', 'street', 'city', 'state', 'postalCode', 'country'];
  const mine = (u) => db.addresses.filter((a) => a.user === u._id);

  route('GET', '/users/me/addresses', () => {
    const u = needUser();
    return { success: true, data: mine(u).sort((a, b) => Number(b.isDefault) - Number(a.isDefault) || b.createdAt.localeCompare(a.createdAt)) };
  });

  route('POST', '/users/me/addresses', ({ body }) => {
    const u = needUser();
    for (const [k, label] of ADDR_REQUIRED) if (!str(body[k])) throw bad(`${label} is required`);
    const addr = { _id: uid(), user: u._id, isDefault: !!body.isDefault || mine(u).length === 0, createdAt: now() };
    ADDR_FIELDS.forEach((k) => (addr[k] = str(body[k])));
    if (addr.isDefault) mine(u).forEach((a) => (a.isDefault = false));
    db.addresses.push(addr);
    return { success: true, data: addr };
  });

  route('PUT', '/users/me/addresses/:id', ({ params, body }) => {
    const u = needUser();
    const addr = mine(u).find((a) => a._id === params.id);
    if (!addr) throw missing('Address not found');
    ADDR_FIELDS.forEach((k) => has(body, k) && (addr[k] = str(body[k])));
    for (const [k, label] of ADDR_REQUIRED) if (!addr[k]) throw bad(`${label} is required`);
    if (body.isDefault) { mine(u).forEach((a) => (a.isDefault = false)); addr.isDefault = true; }
    return { success: true, data: addr };
  });

  route('DELETE', '/users/me/addresses/:id', ({ params }) => {
    const u = needUser();
    const addr = mine(u).find((a) => a._id === params.id);
    if (!addr) throw missing('Address not found');
    db.addresses = db.addresses.filter((a) => a !== addr);
    if (addr.isDefault) {
      const next = mine(u).sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0];
      if (next) next.isDefault = true;
    }
    return { success: true, message: 'Address deleted' };
  });

  // ===================== CATEGORIES =====================
  const outCategory = (c) => ({ ...c, parent: c.parent ? catRef(c.parent) : null });
  const findCategory = (key) => db.categories.find((c) => c._id === key || c.slug === key);

  route('GET', '/categories', () => ({ success: true, data: db.categories.filter((c) => c.isActive).sort((a, b) => a.name.localeCompare(b.name)).map(outCategory) }));
  route('GET', '/categories/:key', ({ params }) => {
    const c = findCategory(params.key);
    if (!c) throw missing('Category not found');
    return { success: true, data: outCategory(c) };
  });

  const applyCategory = (c, body) => {
    if (has(body, 'name')) {
      const name = str(body.name);
      if (!name) throw bad('Category name is required');
      if (db.categories.some((x) => x.name.toLowerCase() === name.toLowerCase() && x._id !== c._id)) throw conflict('name already exists');
      c.name = name;
    }
    ['nameAr', 'description', 'descriptionAr', 'image'].forEach((k) => has(body, k) && (c[k] = str(body[k])));
    if (has(body, 'parent')) c.parent = body.parent && body.parent !== c._id ? body.parent : null;
    if (has(body, 'isActive')) c.isActive = !!body.isActive;
  };

  route('POST', '/categories', ({ body }) => {
    needAdmin();
    if (!str(body.name)) throw bad('Category name is required');
    const c = { _id: uid(), name: '', nameAr: '', slug: '', image: '', description: '', descriptionAr: '', parent: null, isActive: true, createdAt: now() };
    applyCategory(c, body);
    c.slug = slugify(c.name);
    if (db.categories.some((x) => x.slug === c.slug)) throw conflict('slug already exists');
    db.categories.push(c);
    return { success: true, data: c };
  });

  const updateCategory = ({ params, body }) => {
    needAdmin();
    const c = db.categories.find((x) => x._id === params.id);
    if (!c) throw missing('Category not found');
    applyCategory(c, body);
    return { success: true, data: c };
  };
  route('PUT', '/categories/:id', updateCategory);
  route('PATCH', '/categories/:id', updateCategory);

  route('DELETE', '/categories/:id', ({ params }) => {
    needAdmin();
    const c = db.categories.find((x) => x._id === params.id);
    if (!c) throw missing('Category not found');
    const inUse = db.products.filter((p) => p.category === c._id).length;
    if (inUse) throw bad(`Cannot delete: ${inUse} product(s) use this category`);
    db.categories = db.categories.filter((x) => x !== c);
    db.categories.forEach((x) => x.parent === c._id && (x.parent = null));
    return { success: true, message: 'Category deleted' };
  });

  // ===================== PRODUCTS =====================
  route('GET', '/products', ({ query: q }) => {
    let list = db.products.filter((p) => p.isActive);
    if (q.q && q.q.trim()) {
      const rx = new RegExp(escapeRegex(q.q.trim()), 'i');
      list = list.filter((p) => rx.test(p.name) || rx.test(p.brand) || p.tags.some((t) => rx.test(t)));
    }
    if (q.brand) { const b = q.brand.split(','); list = list.filter((p) => b.includes(p.brand)); }
    if (q.category) {
      const c = findCategory(q.category);
      const ids = c ? [c._id, ...db.categories.filter((x) => x.parent === c._id).map((x) => x._id)] : [];
      list = list.filter((p) => ids.includes(p.category));
    }
    if (q.minPrice) list = list.filter((p) => p.price >= Number(q.minPrice));
    if (q.maxPrice) list = list.filter((p) => p.price <= Number(q.maxPrice));
    if (q.rating) list = list.filter((p) => p.ratingAvg >= Number(q.rating));
    if (q.featured === 'true') list = list.filter((p) => p.isFeatured);
    if (q.onSale === 'true') list = list.filter((p) => p.originalPrice && p.originalPrice > p.price);
    if (q.new === 'true') list = list.filter((p) => new Date(p.createdAt).getTime() >= Date.now() - 30 * 86400000);
    if (q.inStock === 'true') list = list.filter((p) => p.stock > 0);
    list.sort(SORTS[q.sort] || SORTS.newest);
    const r = paginate(list, q);
    return { success: true, data: r.data.map(outProduct), pagination: r.pagination };
  });

  route('GET', '/products/suggest', ({ query }) => {
    const term = str(query.q);
    if (!term) return { success: true, products: [], categories: [], brands: [] };
    const rx = new RegExp(escapeRegex(term), 'i');
    const active = db.products.filter((p) => p.isActive);
    return {
      success: true,
      products: active.filter((p) => rx.test(p.name)).sort(SORTS.popular).slice(0, 6).map((p) => ({ _id: p._id, name: p.name, slug: p.slug, price: p.price, images: p.images })),
      categories: db.categories.filter((c) => c.isActive && rx.test(c.name)).slice(0, 3).map((c) => ({ _id: c._id, name: c.name, slug: c.slug })),
      brands: [...new Set(active.map((p) => p.brand))].filter((b) => rx.test(b)).slice(0, 3)
    };
  });

  route('GET', '/products/brands', () => ({ success: true, data: [...new Set(db.products.filter((p) => p.isActive).map((p) => p.brand))].sort() }));

  route('GET', '/products/:key', ({ params }) => {
    const p = findProduct(params.key);
    if (!p || !p.isActive) throw missing('Product not found');
    const similar = db.products.filter((x) => x.isActive && x.category === p.category && x._id !== p._id).sort((a, b) => b.ratingAvg - a.ratingAvg || b.sold - a.sold).slice(0, 8);
    return { success: true, data: outProduct(p), similar: similar.map(outProduct) };
  });

  const PRODUCT_FIELDS = ['name', 'nameAr', 'description', 'descriptionAr', 'brand', 'brandAr', 'price', 'originalPrice', 'images', 'category', 'stock', 'tags', 'isFeatured', 'isActive'];
  function applyProduct(p, body, isCreate) {
    const need = (k, msg) => { if ((isCreate || has(body, k)) && !str(body[k])) throw bad(msg); };
    need('name', 'Product name is required');
    need('description', 'Description is required');
    need('brand', 'Brand is required');
    if (isCreate || has(body, 'price')) { const n = Number(body.price); if (body.price === '' || body.price == null || !(n >= 0)) throw bad('Price must be a non-negative number'); }
    if (isCreate || has(body, 'stock')) { const n = Number(body.stock); if (!Number.isInteger(n) || n < 0) throw bad('Stock must be a non-negative integer'); }
    if ((isCreate || has(body, 'category')) && !db.categories.some((c) => c._id === body.category)) throw bad('Valid category id is required');
    if (has(body, 'images') && !Array.isArray(body.images)) throw bad('Images must be an array of URLs');
    PRODUCT_FIELDS.forEach((k) => {
      if (!has(body, k)) return;
      const v = body[k];
      if (['price', 'stock'].includes(k)) p[k] = Number(v);
      else if (k === 'originalPrice') p[k] = v === null || v === '' ? null : Number(v);
      else if (['images', 'tags'].includes(k)) p[k] = (v || []).map(str).filter(Boolean);
      else if (['isFeatured', 'isActive'].includes(k)) p[k] = !!v;
      else p[k] = k === 'category' ? v : str(v);
    });
    p.updatedAt = now();
  }

  route('POST', '/products', ({ body }) => {
    needAdmin();
    const p = { _id: uid(), name: '', nameAr: '', slug: '', description: '', descriptionAr: '', price: 0, originalPrice: null, images: [], category: null, brand: '', brandAr: '', stock: 0, tags: [], ratingAvg: 0, ratingCount: 0, sold: 0, isFeatured: false, isActive: true, createdAt: now() };
    applyProduct(p, body, true);
    p.slug = `${slugify(p.name)}-${uid().slice(0, 5)}`;
    db.products.push(p);
    return { success: true, data: outProduct(p) };
  });

  const updateProduct = ({ params, body }) => {
    needAdmin();
    const p = db.products.find((x) => x._id === params.id);
    if (!p) throw missing('Product not found');
    applyProduct(p, body, false);
    return { success: true, data: outProduct(p) };
  };
  route('PUT', '/products/:id', updateProduct);
  route('PATCH', '/products/:id', updateProduct);

  route('DELETE', '/products/:id', ({ params }) => {
    needAdmin();
    const p = db.products.find((x) => x._id === params.id);
    if (!p) throw missing('Product not found');
    db.products = db.products.filter((x) => x !== p);
    return { success: true, message: 'Product deleted' };
  });

  // ===================== CART =====================
  route('GET', '/cart', () => cartResponse(needUser()._id));

  route('POST', '/cart', ({ body }) => {
    const u = needUser();
    const quantity = parseInt(body.quantity, 10) || 1;
    if (quantity < 1 || quantity > 99) throw bad('Quantity must be between 1 and 99');
    const p = db.products.find((x) => x._id === body.productId && x.isActive);
    if (!p) throw missing('Product not found');
    if (p.stock < 1) throw bad('This product is out of stock');
    const cart = getCart(u._id);
    const item = cart.items.find((i) => i.product === p._id);
    const qty = Math.min((item ? item.quantity : 0) + quantity, p.stock);
    if (item) item.quantity = qty;
    else cart.items.push({ product: p._id, quantity: qty });
    return cartResponse(u._id);
  });

  route('PATCH', '/cart/items/:productId', ({ params, body }) => {
    const u = needUser();
    const quantity = parseInt(body.quantity, 10);
    if (!(quantity >= 1 && quantity <= 99)) throw bad('Quantity must be between 1 and 99');
    const item = getCart(u._id).items.find((i) => i.product === params.productId);
    if (!item) throw missing('Item is not in your cart');
    const p = db.products.find((x) => x._id === params.productId);
    if (!p || !p.isActive) throw missing('Product is no longer available');
    if (quantity > p.stock) throw bad(`Only ${p.stock} available in stock`);
    item.quantity = quantity;
    return cartResponse(u._id);
  });

  route('DELETE', '/cart/items/:productId', ({ params }) => {
    const u = needUser();
    const cart = getCart(u._id);
    cart.items = cart.items.filter((i) => i.product !== params.productId);
    return cartResponse(u._id);
  });

  route('DELETE', '/cart', () => {
    const u = needUser();
    getCart(u._id).items = [];
    return cartResponse(u._id);
  });

  // ===================== WISHLIST =====================
  route('GET', '/wishlist', () => wishlistResponse(needUser()._id));

  route('POST', '/wishlist/:productId', ({ params }) => {
    const u = needUser();
    const p = db.products.find((x) => x._id === params.productId && x.isActive);
    if (!p) throw missing('Product not found');
    let wl = db.wishlists.find((x) => x.user === u._id);
    if (!wl) { wl = { _id: uid(), user: u._id, products: [] }; db.wishlists.push(wl); }
    if (!wl.products.includes(p._id)) wl.products.push(p._id);
    return wishlistResponse(u._id);
  });

  route('DELETE', '/wishlist/:productId', ({ params }) => {
    const u = needUser();
    const wl = db.wishlists.find((x) => x.user === u._id);
    if (wl) wl.products = wl.products.filter((id) => id !== params.productId);
    return wishlistResponse(u._id);
  });

  // ===================== REVIEWS =====================
  route('GET', '/reviews', ({ query }) => {
    if (!query.product) throw bad('A valid product id is required');
    const data = db.reviews
      .filter((r) => r.product === query.product)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
      .slice(0, 100)
      .map((r) => { const u = db.users.find((x) => x._id === r.user); return { ...r, user: u ? { _id: u._id, name: u.name } : null }; });
    return { success: true, data };
  });

  route('POST', '/reviews', ({ body }) => {
    const u = needUser();
    const rating = Number(body.rating);
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw bad('Rating must be between 1 and 5');
    if (str(body.title).length > 120) throw bad('Title is too long');
    if (str(body.comment).length > 2000) throw bad('Comment is too long');
    if (!db.products.some((p) => p._id === body.product && p.isActive)) throw missing('Product not found');
    if (db.reviews.some((r) => r.user === u._id && r.product === body.product)) throw conflict('You have already reviewed this product');
    const review = { _id: uid(), user: u._id, product: body.product, rating, title: str(body.title), comment: str(body.comment), createdAt: now() };
    db.reviews.push(review);
    recalcRating(body.product);
    return { success: true, data: { ...review, user: { _id: u._id, name: u.name } } };
  });

  const updateReview = ({ params, body }) => {
    const u = needUser();
    const r = db.reviews.find((x) => x._id === params.id && x.user === u._id);
    if (!r) throw missing('Review not found');
    if (has(body, 'rating')) {
      const n = Number(body.rating);
      if (!Number.isInteger(n) || n < 1 || n > 5) throw bad('Rating must be between 1 and 5');
      r.rating = n;
    }
    ['title', 'comment'].forEach((k) => has(body, k) && (r[k] = str(body[k])));
    recalcRating(r.product);
    return { success: true, data: r };
  };
  route('PUT', '/reviews/:id', updateReview);
  route('PATCH', '/reviews/:id', updateReview);

  route('DELETE', '/reviews/:id', ({ params }) => {
    const u = needUser();
    const r = db.reviews.find((x) => x._id === params.id && (u.role === 'admin' || x.user === u._id));
    if (!r) throw missing('Review not found');
    db.reviews = db.reviews.filter((x) => x !== r);
    recalcRating(r.product);
    return { success: true, message: 'Review deleted' };
  });

  // ===================== COUPONS =====================
  route('POST', '/coupons/validate', ({ body }) => {
    const u = needUser();
    if (!str(body.code)) throw bad('Enter a coupon code');
    const c = db.coupons.find((x) => x.code === str(body.code).toUpperCase());
    if (!c || !c.isActive) throw missing('Invalid coupon code');
    const live = getCart(u._id).items.map((i) => ({ p: db.products.find((x) => x._id === i.product), q: i.quantity })).filter((i) => i.p && i.p.isActive);
    const subtotal = live.length ? r2(live.reduce((s, i) => s + i.p.price * i.q, 0)) : Number(body.subtotal) || 0;
    return { success: true, code: c.code, discount: couponDiscount(c, subtotal) };
  });

  const COUPON_FIELDS = ['code', 'discountType', 'discountValue', 'minOrderAmount', 'maxDiscount', 'expiresAt', 'usageLimit', 'isActive'];
  function applyCoupon(c, body, isCreate) {
    if ((isCreate || has(body, 'code')) && !str(body.code)) throw bad('Coupon code is required');
    if ((isCreate || has(body, 'discountType')) && !['percent', 'fixed'].includes(body.discountType)) throw bad('Discount type must be percent or fixed');
    if ((isCreate || has(body, 'discountValue')) && !(Number(body.discountValue) >= 0 && body.discountValue !== '' && body.discountValue != null)) throw bad('Discount value must be a non-negative number');
    COUPON_FIELDS.forEach((k) => {
      if (!has(body, k)) return;
      const v = body[k];
      if (k === 'code') c.code = str(v).toUpperCase();
      else if (k === 'discountType') c.discountType = v;
      else if (k === 'isActive') c.isActive = !!v;
      else if (k === 'expiresAt') c.expiresAt = v || null;
      else c[k] = v === null || v === '' ? null : Number(v);
    });
    if (db.coupons.some((x) => x.code === c.code && x._id !== c._id)) throw conflict('code already exists');
  }

  route('GET', '/coupons', () => { needAdmin(); return { success: true, data: [...db.coupons].sort((a, b) => b.createdAt.localeCompare(a.createdAt)) }; });
  route('POST', '/coupons', ({ body }) => {
    needAdmin();
    const c = { _id: uid(), code: '', discountType: 'percent', discountValue: 0, minOrderAmount: 0, maxDiscount: null, expiresAt: null, usageLimit: null, usedCount: 0, isActive: true, createdAt: now() };
    applyCoupon(c, body, true);
    db.coupons.push(c);
    return { success: true, data: c };
  });
  const updateCoupon = ({ params, body }) => {
    needAdmin();
    const c = db.coupons.find((x) => x._id === params.id);
    if (!c) throw missing('Coupon not found');
    applyCoupon(c, body, false);
    return { success: true, data: c };
  };
  route('PUT', '/coupons/:id', updateCoupon);
  route('PATCH', '/coupons/:id', updateCoupon);
  route('DELETE', '/coupons/:id', ({ params }) => {
    needAdmin();
    if (!db.coupons.some((x) => x._id === params.id)) throw missing('Coupon not found');
    db.coupons = db.coupons.filter((x) => x._id !== params.id);
    return { success: true, message: 'Coupon deleted' };
  });

  // ===================== ORDERS =====================
  route('POST', '/orders', async ({ body }) => {
    const u = needUser();
    const paymentMethod = body.paymentMethod || 'cod';
    if (!['cod', 'card_demo', 'bank_transfer', 'e_wallet', 'local_gateway', 'international_card'].includes(paymentMethod)) throw bad('Unsupported payment method');
    if (['local_gateway', 'international_card'].includes(paymentMethod)) throw bad('Online payment provider is not configured. Please choose bank transfer, wallet, or cash on delivery.');

    const items = getCart(u._id).items.map((i) => ({ p: db.products.find((x) => x._id === i.product), quantity: i.quantity })).filter((i) => i.p && i.p.isActive);
    if (!items.length) throw bad('Your cart is empty');
    for (const i of items) {
      if (i.p.stock < 1) throw conflict(`"${i.p.name}" is out of stock`);
      if (i.p.stock < i.quantity) throw conflict(`Only ${i.p.stock} of "${i.p.name}" left in stock`);
    }
    const address = db.addresses.find((a) => a._id === body.addressId && a.user === u._id);
    if (!address) throw bad('Delivery address not found');

    const itemsPrice = r2(items.reduce((s, i) => s + i.p.price * i.quantity, 0));
    const shippingPrice = shipFor(itemsPrice);
    let coupon = null, discount = 0;
    if (str(body.couponCode)) {
      coupon = db.coupons.find((c) => c.code === str(body.couponCode).toUpperCase());
      if (!coupon) throw bad('Invalid coupon code');
      discount = couponDiscount(coupon, itemsPrice);
    }
    const totalPrice = r2(itemsPrice - discount + shippingPrice);

    items.forEach((i) => { i.p.stock -= i.quantity; i.p.sold += i.quantity; });
    if (coupon) coupon.usedCount += 1;

    const order = {
      _id: uid(), user: u._id,
      items: items.map((i) => ({ product: i.p._id, name: i.p.name, image: i.p.images[0], price: i.p.price, quantity: i.quantity })),
      shippingAddress: { fullName: address.fullName, phone: address.phone, street: address.street, city: address.city, state: address.state, postalCode: address.postalCode, country: address.country },
      paymentMethod, currency: body.currency === 'SDG' ? 'SDG' : 'USD', exchangeRate: Number(body.exchangeRate) || null, displayTotal: Number(body.displayTotal) || totalPrice,
      paymentStatus: paymentMethod === 'card_demo' ? 'paid' : 'pending', // demo only: no card data is ever collected
      paymentReference: paymentMethod === 'card_demo' ? 'DEMO-' + uid().slice(0, 8).toUpperCase() : undefined,
      coupon: coupon ? coupon.code : undefined,
      itemsPrice, shippingPrice, discount, totalPrice,
      status: 'pending', statusHistory: [{ status: 'pending', at: now() }], createdAt: now(), updatedAt: now()
    };
    db.orders.push(order);
    getCart(u._id).items = [];
    return { success: true, data: order };
  });

  route('GET', '/orders/my', () => {
    const u = needUser();
    return { success: true, data: db.orders.filter((o) => o.user === u._id).sort((a, b) => b.createdAt.localeCompare(a.createdAt)) };
  });

  route('GET', '/orders/:id', ({ params }) => {
    const u = needUser();
    const o = db.orders.find((x) => x._id === params.id && (u.role === 'admin' || x.user === u._id));
    if (!o) throw missing('Order not found');
    return { success: true, data: o };
  });

  route('PATCH', '/orders/:id/cancel', ({ params }) => {
    const u = needUser();
    const o = db.orders.find((x) => x._id === params.id && x.user === u._id);
    if (!o) throw missing('Order not found');
    if (o.status !== 'pending') throw bad('Only pending orders can be cancelled');
    o.status = 'cancelled';
    o.statusHistory.push({ status: 'cancelled', at: now() });
    if (o.paymentStatus === 'paid') o.paymentStatus = 'refunded';
    o.updatedAt = now();
    restockOrder(o);
    return { success: true, data: o };
  });

  // ===================== CONTENT + ADMIN =====================
  route('GET', '/content/payment-settings', () => {
    const p = db.settings.payments || {};
    return { success: true, data: { sdgPerUsd: Number(p.sdgPerUsd) || null, banks: (p.banks || []).filter(x => x.enabled && x.accountNumber).map(({id,name,accountName,accountNumber,branch,instructions,qrImageUrl}) => ({id,name,accountName,accountNumber,branch,instructions,qrImageUrl})), wallets: (p.wallets || []).filter(x => x.enabled && x.number).map(({id,name,number,accountName,instructions}) => ({id,name,number,accountName,instructions})), localGatewayEnabled:false, internationalCardsEnabled:false } };
  });
  route('GET', '/admin/payment-settings', () => { needAdmin(); return { success:true, data: db.settings.payments || {} }; });
  route('PUT', '/admin/payment-settings', ({ body }) => {
    needAdmin();
    const cleanText = (v, max=180) => str(v).slice(0,max);
    const ids = ['bank_of_khartoum','faisal_islamic','omdurman_national'];
    if (!Array.isArray(body.banks) || body.banks.length !== 3) throw bad('All three bank records are required');
    const banks = ids.map(id => {
      const b = body.banks.find(x => x.id === id); if (!b) throw bad('Invalid bank configuration');
      return { id, name: cleanText(b.name,100), accountName: cleanText(b.accountName), accountNumber: cleanText(b.accountNumber,80), branch: cleanText(b.branch,100), instructions: cleanText(b.instructions,500), qrImageUrl: cleanText(b.qrImageUrl,500), enabled: b.enabled === true };
    });
    if (!Array.isArray(body.wallets) || body.wallets.length > 8) throw bad('Provide up to eight wallet records');
    const wallets = body.wallets.map((w,i) => ({ id:'wallet_'+(i+1), name:cleanText(w.name,80), number:cleanText(w.number,80), accountName:cleanText(w.accountName), instructions:cleanText(w.instructions,300), enabled:w.enabled === true }));
    const rate = Number(body.sdgPerUsd);
    if (body.sdgPerUsd !== '' && body.sdgPerUsd != null && (!Number.isFinite(rate) || rate <= 0)) throw bad('Exchange rate must be greater than zero');
    db.settings.payments = { sdgPerUsd: rate > 0 ? rate : null, banks, wallets, localGatewayEnabled:false, internationalCardsEnabled:false };
    return { success:true, data: db.settings.payments };
  });

  route('GET', '/content/home', () => ({ success: true, data: db.settings.home }));

  route('PUT', '/admin/content/home', ({ body }) => {
    needAdmin();
    const slides = body.slides;
    if (!Array.isArray(slides) || slides.length < 1 || slides.length > 6) throw bad('Provide between 1 and 6 slides');
    const clean = slides.map((s) => {
      if (!str(s.title)) throw bad('Every slide needs a title');
      if (str(s.title).length > 120) throw bad('Slide title is too long');
      if (!str(s.cta)) throw bad('Every slide needs a button label');
      if (str(s.cta).length > 40) throw bad('Button label is too long');
      if (str(s.text).length > 240) throw bad('Slide text is too long');
      if (!/^(?!\/\/)[\w\-./?=&%#]*$/.test(str(s.link))) throw bad('Slide links must be relative paths such as products.html?onSale=true');
      if (!THEMES.includes(s.theme)) throw bad('Invalid slide theme');
      return { theme: s.theme, title: str(s.title), text: str(s.text), link: str(s.link) || 'products.html', cta: str(s.cta) };
    });
    if (!body.sections || typeof body.sections !== 'object') throw bad('Sections must be an object');
    const sections = Object.fromEntries(SECTION_KEYS.map((k) => [k, body.sections[k] !== false]));
    db.settings.home = { slides: clean, sections };
    return { success: true, data: db.settings.home };
  });

  route('GET', '/admin/stats', () => {
    needAdmin();
    const active = db.orders.filter((o) => o.status !== 'cancelled');
    const since = new Date();
    since.setUTCHours(0, 0, 0, 0);
    since.setUTCDate(since.getUTCDate() - 13);
    const salesByDay = Array.from({ length: 14 }, (_, i) => {
      const date = new Date(since.getTime() + i * 86400000).toISOString().slice(0, 10);
      const day = active.filter((o) => o.createdAt.slice(0, 10) === date);
      return { date, revenue: r2(day.reduce((s, o) => s + o.totalPrice, 0)), orders: day.length };
    });
    const byProduct = new Map();
    active.forEach((o) => o.items.forEach((i) => {
      const e = byProduct.get(i.product) || { _id: i.product, name: i.name, units: 0, revenue: 0 };
      e.units += i.quantity;
      e.revenue += i.price * i.quantity;
      byProduct.set(i.product, e);
    }));
    const ordersByStatus = {};
    db.orders.forEach((o) => (ordersByStatus[o.status] = (ordersByStatus[o.status] || 0) + 1));
    const withUser = (o) => { const u = db.users.find((x) => x._id === o.user); return { ...o, user: u ? { _id: u._id, name: u.name, email: u.email } : null }; };
    return {
      success: true,
      data: {
        users: db.users.length, products: db.products.length, orders: db.orders.length,
        lowStock: db.products.filter((p) => p.isActive && p.stock <= 5).length,
        revenue: r2(active.reduce((s, o) => s + o.totalPrice, 0)),
        ordersByStatus, salesByDay,
        topProducts: [...byProduct.values()].sort((a, b) => b.units - a.units).slice(0, 5).map((e) => ({ ...e, revenue: r2(e.revenue) })),
        recentOrders: [...db.orders].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5).map(withUser)
      }
    };
  });

  route('GET', '/admin/products', ({ query: q }) => {
    needAdmin();
    let list = [...db.products];
    if (q.q && q.q.trim()) { const rx = new RegExp(escapeRegex(q.q.trim()), 'i'); list = list.filter((p) => rx.test(p.name) || rx.test(p.brand)); }
    list.sort(SORTS.newest);
    const r = paginate(list, q, 10, 100);
    return { success: true, data: r.data.map(outProduct), pagination: r.pagination };
  });

  route('GET', '/admin/orders', ({ query: q }) => {
    needAdmin();
    let list = [...db.orders];
    if (STATUSES.includes(q.status)) list = list.filter((o) => o.status === q.status);
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const r = paginate(list, q, 15, 100);
    const withUser = (o) => { const u = db.users.find((x) => x._id === o.user); return { ...o, user: u ? { _id: u._id, name: u.name, email: u.email } : null }; };
    return { success: true, data: r.data.map(withUser), pagination: r.pagination };
  });

  route('PATCH', '/admin/orders/:id/status', ({ params, body }) => {
    needAdmin();
    const o = db.orders.find((x) => x._id === params.id);
    if (!o) throw missing('Order not found');
    if (!['processing', 'shipped', 'delivered', 'cancelled'].includes(body.status)) throw bad('Invalid status');
    if (!(FLOW[o.status] || []).includes(body.status)) throw bad(`Cannot change an order from "${o.status}" to "${body.status}"`);
    if (body.status === 'delivered') {
      o.deliveredAt = now();
      if (o.paymentMethod === 'cod') o.paymentStatus = 'paid'; // cash collected on delivery
    }
    if (body.status === 'cancelled') {
      if (o.paymentStatus === 'paid') o.paymentStatus = 'refunded';
      restockOrder(o);
    }
    o.status = body.status;
    o.statusHistory.push({ status: body.status, at: now() });
    o.updatedAt = now();
    const u = db.users.find((x) => x._id === o.user);
    return { success: true, data: { ...o, user: u ? { _id: u._id, name: u.name, email: u.email } : null } };
  });

  route('GET', '/admin/users', ({ query: q }) => {
    needAdmin();
    let list = [...db.users];
    if (q.q && q.q.trim()) { const rx = new RegExp(escapeRegex(q.q.trim()), 'i'); list = list.filter((u) => rx.test(u.name) || rx.test(u.email)); }
    list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    const r = paginate(list, q, 15, 100);
    return { success: true, data: r.data.map(publicUser), pagination: r.pagination };
  });

  route('PATCH', '/admin/users/:id', ({ params, body }) => {
    const admin = needAdmin();
    const u = db.users.find((x) => x._id === params.id);
    if (!u) throw missing('User not found');
    if (has(body, 'role') && !['user', 'admin'].includes(body.role)) throw bad('Role must be user or admin');
    const self = u._id === admin._id;
    if (self && ((has(body, 'role') && body.role !== u.role) || body.isActive === false)) throw bad('You cannot change your own role or disable your own account');
    if (has(body, 'role')) u.role = body.role;
    if (has(body, 'isActive')) u.isActive = body.isActive === true || body.isActive === 'true';
    u.updatedAt = now();
    return { success: true, data: publicUser(u) };
  });

  function reset() {
    ['token', 'user', 'guestCart', KEY].forEach((k) => localStorage.removeItem(k));
    location.href = 'index.html';
  }

  return { handle, reset, HttpError };
})();
