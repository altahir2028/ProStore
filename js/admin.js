(async function () {
  const root = $('#adminRoot');
  if (!requireLogin()) return;
  if (!Auth.isAdmin()) {
    root.innerHTML = '<div class="card empty"><h2>Access denied</h2><p class="muted">This area is for administrators only.</p><a class="btn btn-primary" href="index.html">Back to store</a></div>';
    return;
  }

  const TABS = [['overview', '📊 Overview'], ['products', '📦 Products'], ['categories', '🗂 Categories'], ['orders', '🧾 Orders'], ['users', '👥 Users'], ['coupons', '🏷 Coupons'], ['home', '🏠 Home page'], ['payments', '🏦 Payment accounts']];
  const FLOW = { pending: ['processing', 'cancelled'], processing: ['shipped', 'cancelled'], shipped: ['delivered'] };
  const S = { products: { page: 1, q: '' }, orders: { page: 1, status: '' }, users: { page: 1, q: '' } };
  let tab = 'overview', categories = [], rows = [], reload = () => {}, homeSlides = [];

  root.innerHTML = `<div class="admin"><nav class="card admin-nav"><h3>Admin</h3>${TABS.map(([k, l]) => `<button data-tab="${k}">${l}</button>`).join('')}</nav><section id="tabContent"></section></div>`;
  const content = $('#tabContent');

  // ---------- helpers ----------
  const report = (e) => toast(e.message, 'error');
  const spinner = () => (content.innerHTML = '<div class="skeleton" style="height:240px"></div>');
  const pagerHtml = (pg) =>
    pg.pages > 1 ? `<div class="pager"><button class="btn btn-sm" data-page="${pg.page - 1}" ${pg.page === 1 ? 'disabled' : ''}>‹ Prev</button><span class="muted">Page ${pg.page} of ${pg.pages}</span><button class="btn btn-sm" data-page="${pg.page + 1}" ${pg.page === pg.pages ? 'disabled' : ''}>Next ›</button></div>` : '';
  const table = (head, body, empty) => `<div class="table-wrap"><table><thead><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr></thead><tbody>${body || `<tr><td colspan="${head.length}" class="muted">${empty}</td></tr>`}</tbody></table></div>`;
  const catOptions = (sel) => categories.map((c) => `<option value="${c._id}" ${c._id === sel ? 'selected' : ''}>${esc(c.name)}</option>`).join('');
  const shortId = (id) => String(id).slice(-8).toUpperCase();

  function closeModal() { $('#modal').innerHTML = ''; }
  function modalShell(title, inner) {
    const m = $('#modal');
    m.innerHTML = `<div class="modal-bg"><div class="modal card"><div class="modal-head"><h3>${esc(title)}</h3><button type="button" class="link-btn" data-close>✕</button></div>${inner}</div></div>`;
    m.onclick = (e) => { if (e.target.matches('[data-close]') || e.target.classList.contains('modal-bg')) closeModal(); };
  }
  function openInfo(title, html) { modalShell(title, html + '<div class="modal-actions"><button type="button" class="btn" data-close>Close</button></div>'); }
  function openModal(title, html, onSubmit) {
    modalShell(title, `<form id="modalForm">${html}<div class="form-error" id="modalErr" hidden></div><div class="modal-actions"><button type="button" class="btn" data-close>Cancel</button><button class="btn btn-primary" type="submit">Save</button></div></form>`);
    $('#modalForm').onsubmit = async (e) => {
      e.preventDefault();
      const btn = e.target.querySelector('button[type=submit]');
      setLoading(btn, true);
      try { await onSubmit(formToObject(e.target)); closeModal(); }
      catch (err) { showFormError($('#modalErr'), err.message); setLoading(btn, false); }
    };
  }

  // ---------- overview ----------
  async function showOverview() {
    spinner();
    try {
      const d = (await api('/admin/stats')).data;
      const max = Math.max(...d.salesByDay.map((x) => x.revenue), 1);
      const st = d.ordersByStatus;
      content.innerHTML = `
        <div class="stats">
          <div class="stat"><b>${money(d.revenue)}</b><span>Revenue (excl. cancelled)</span></div>
          <div class="stat"><b>${d.orders}</b><span>Orders</span></div>
          <div class="stat"><b>${st.pending || 0}</b><span>Pending orders</span></div>
          <div class="stat"><b>${d.users}</b><span>Users</span></div>
          <div class="stat"><b>${d.products}</b><span>Products</span></div>
          <div class="stat"><b>${d.lowStock}</b><span>Low stock (≤5)</span></div>
        </div>
        <div class="card" style="margin-bottom:16px"><h3>Sales, last 14 days</h3>
          <div class="bars">${d.salesByDay.map((x) => `<div class="bar" title="${x.date}: ${money(x.revenue)} (${x.orders} orders)"><i style="height:${Math.round((x.revenue / max) * 100)}%"></i>${x.date.slice(8)}</div>`).join('')}</div></div>
        <div class="two-col">
          <div class="card"><h3>Top products</h3>${table(['Product', 'Units', 'Revenue'], d.topProducts.map((p) => `<tr><td>${esc(p.name)}</td><td>${p.units}</td><td>${money(p.revenue)}</td></tr>`).join(''), 'No sales yet.')}</div>
          <div class="card"><h3>Recent orders</h3>${table(['Order', 'Customer', 'Total', 'Status'], d.recentOrders.map((o) => `<tr><td>#${shortId(o._id)}</td><td>${esc(o.user ? o.user.name : '—')}</td><td>${money(o.totalPrice)}</td><td><span class="badge ${o.status}">${o.status}</span></td></tr>`).join(''), 'No orders yet.')}</div>
        </div>`;
    } catch (e) { content.innerHTML = `<div class="error-box">${esc(e.message)}</div>`; }
  }

  // ---------- products ----------
  async function showProducts() {
    content.innerHTML = `<div class="card"><div class="toolbar"><h2>Products</h2><div style="display:flex;gap:8px"><input id="aq" placeholder="Search products" value="${esc(S.products.q)}" style="width:220px"><button class="btn btn-primary" id="newProduct">+ New product</button></div></div><div id="ptable"></div></div>`;
    $('#aq').oninput = debounce((e) => { S.products = { page: 1, q: e.target.value.trim() }; loadProducts(); }, 350);
    $('#newProduct').onclick = () => productForm();
    reload = loadProducts;
    loadProducts();
  }

  async function loadProducts() {
    const t = $('#ptable');
    try {
      const r = await api(`/admin/products?limit=10&page=${S.products.page}&q=${encodeURIComponent(S.products.q)}`);
      rows = r.data;
      t.innerHTML = table(['', 'Name', 'Brand', 'Category', 'Price', 'Stock', 'Status', ''],
        rows.map((p) => `<tr><td><img src="${esc(imgOf(p))}" alt=""></td><td>${esc(p.name)}</td><td>${esc(p.brand)}</td><td>${esc(p.category ? p.category.name : '')}</td><td>${money(p.price)}</td><td>${p.stock}</td><td>${p.isActive ? '<span class="badge delivered">Active</span>' : '<span class="badge cancelled">Hidden</span>'}</td>
          <td style="white-space:nowrap"><button class="link-btn" data-edit="${p._id}">Edit</button> · <button class="link-btn" data-del="${p._id}">Delete</button></td></tr>`).join(''), 'No products found.') + pagerHtml(r.pagination);
    } catch (e) { t.innerHTML = `<div class="error-box">${esc(e.message)}</div>`; }
  }

  function productForm(p) {
    const v = (k) => esc(p && p[k] != null ? p[k] : '');
    openModal(p ? 'Edit product' : 'New product', `
      <div class="admin-language-fields">
        <div class="field"><label>Product name (English) *</label><input name="name" dir="ltr" value="${v('name')}" required></div>
        <div class="field"><label>Product name (Arabic)</label><input name="nameAr" dir="rtl" lang="ar" value="${v('nameAr')}" placeholder="اسم المنتج بالعربية"></div>
      </div>
      <div class="row2"><div class="field"><label>Brand (English) *</label><input name="brand" dir="ltr" value="${v('brand')}" required></div>
        <div class="field"><label>Brand (Arabic)</label><input name="brandAr" dir="rtl" lang="ar" value="${v('brandAr')}" placeholder="العلامة التجارية بالعربية"></div></div>
      <div class="field"><label>Category *</label><select name="category" required>${catOptions(p && p.category && p.category._id)}</select></div>
      <div class="row2"><div class="field"><label>Price *</label><input name="price" type="number" step="0.01" min="0" value="${v('price')}" required></div>
        <div class="field"><label>Original price (for sale badge)</label><input name="originalPrice" type="number" step="0.01" min="0" value="${v('originalPrice')}"></div></div>
      <div class="field"><label>Stock *</label><input name="stock" type="number" min="0" step="1" value="${v('stock') || 0}" required></div>
      <div class="field"><label>Image URLs (one per line)</label><textarea name="images" rows="3">${esc((p && p.images || []).join('\n'))}</textarea></div>
      <div class="field"><label>Tags (comma separated)</label><input name="tags" value="${esc((p && p.tags || []).join(', '))}"></div>
      <div class="admin-language-fields">
        <div class="field"><label>Description (English) *</label><textarea name="description" dir="ltr" rows="4" required>${v('description')}</textarea></div>
        <div class="field"><label>Description (Arabic)</label><textarea name="descriptionAr" dir="rtl" lang="ar" rows="4" placeholder="وصف المنتج باللغة العربية">${v('descriptionAr')}</textarea></div>
      </div>
      <label class="check"><input type="checkbox" name="isFeatured" ${p && p.isFeatured ? 'checked' : ''}> Featured (shown in "Recommended")</label>
      <label class="check"><input type="checkbox" name="isActive" ${!p || p.isActive ? 'checked' : ''}> Visible in the store</label>`,
      async (f) => {
        const body = {
          name: f.name, nameAr: f.nameAr, brand: f.brand, brandAr: f.brandAr, category: f.category, description: f.description, descriptionAr: f.descriptionAr,
          price: Number(f.price), originalPrice: f.originalPrice === '' ? null : Number(f.originalPrice), stock: parseInt(f.stock, 10),
          images: f.images.split('\n').map((s) => s.trim()).filter(Boolean),
          tags: f.tags.split(',').map((s) => s.trim()).filter(Boolean), isFeatured: f.isFeatured, isActive: f.isActive
        };
        await api(p ? '/products/' + p._id : '/products', { method: p ? 'PUT' : 'POST', body });
        toast('Product saved', 'success');
        loadProducts();
      });
  }

  // ---------- categories ----------
  async function showCategories() {
    content.innerHTML = '<div class="card"><div class="toolbar"><h2>Categories</h2><button class="btn btn-primary" id="newCat">+ New category</button></div><div id="ctable"></div></div>';
    $('#newCat').onclick = () => categoryForm();
    reload = renderCategories;
    await renderCategories();
  }

  async function renderCategories() {
    Categories.promise = null;
    categories = await Categories.load();
    $('#ctable').innerHTML = table(['Name', 'Slug', 'Parent', ''], categories.map((c) => `<tr><td>${esc(c.name)}</td><td class="muted">${esc(c.slug)}</td><td>${esc(c.parent ? c.parent.name : '—')}</td>
      <td style="white-space:nowrap"><button class="link-btn" data-edit="${c._id}">Edit</button> · <button class="link-btn" data-del="${c._id}">Delete</button></td></tr>`).join(''), 'No categories.');
  }

  function categoryForm(c) {
    const others = categories.filter((x) => !c || x._id !== c._id);
    openModal(c ? 'Edit category' : 'New category', `
      <div class="admin-language-fields">
        <div class="field"><label>Category name (English) *</label><input name="name" dir="ltr" value="${esc(c ? c.name : '')}" required></div>
        <div class="field"><label>Category name (Arabic)</label><input name="nameAr" dir="rtl" lang="ar" value="${esc(c ? c.nameAr || '' : '')}" placeholder="اسم الفئة بالعربية"></div>
      </div>
      <div class="field"><label>Parent category</label><select name="parent"><option value="">None</option>${others.map((x) => `<option value="${x._id}" ${c && c.parent && c.parent._id === x._id ? 'selected' : ''}>${esc(x.name)}</option>`).join('')}</select></div>
      <div class="field"><label>Image URL</label><input name="image" value="${esc(c ? c.image || '' : '')}"></div>
      <div class="admin-language-fields">
        <div class="field"><label>Description (English)</label><textarea name="description" dir="ltr" rows="3">${esc(c ? c.description || '' : '')}</textarea></div>
        <div class="field"><label>Description (Arabic)</label><textarea name="descriptionAr" dir="rtl" lang="ar" rows="3" placeholder="وصف الفئة باللغة العربية">${esc(c ? c.descriptionAr || '' : '')}</textarea></div>
      </div>`,
      async (f) => {
        await api(c ? '/categories/' + c._id : '/categories', { method: c ? 'PUT' : 'POST', body: { name: f.name, nameAr: f.nameAr, parent: f.parent || null, image: f.image, description: f.description, descriptionAr: f.descriptionAr } });
        toast('Category saved', 'success');
        await renderCategories();
      });
  }

  // ---------- orders ----------
  async function showOrders() {
    content.innerHTML = `<div class="card"><div class="toolbar"><h2>Orders</h2><select id="statusFilter" class="inline"><option value="">All statuses</option>${['pending', 'processing', 'shipped', 'delivered', 'cancelled'].map((s) => `<option value="${s}" ${S.orders.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select></div><div id="otable"></div></div>`;
    $('#statusFilter').onchange = (e) => { S.orders = { page: 1, status: e.target.value }; loadOrders(); };
    reload = loadOrders;
    loadOrders();
  }

  async function loadOrders() {
    const t = $('#otable');
    try {
      const r = await api(`/admin/orders?limit=10&page=${S.orders.page}&status=${S.orders.status}`);
      rows = r.data;
      t.innerHTML = table(['Order', 'Customer', 'Date', 'Total', 'Payment', 'Status', ''],
        rows.map((o) => {
          const next = FLOW[o.status] || [];
          return `<tr><td>#${shortId(o._id)}</td><td>${esc(o.user ? o.user.name : '—')}<br><span class="muted small">${esc(o.user ? o.user.email : '')}</span></td><td>${fmtDate(o.createdAt)}</td><td>${money(o.totalPrice)}</td>
            <td>${o.paymentMethod === 'cod' ? 'COD' : 'Demo'} · ${esc(o.paymentStatus)}</td>
            <td>${next.length ? `<select class="inline" data-status="${o._id}"><option value="">${o.status}</option>${next.map((s) => `<option value="${s}">→ ${s}</option>`).join('')}</select>` : `<span class="badge ${o.status}">${o.status}</span>`}</td>
            <td><button class="link-btn" data-view="${o._id}">Details</button></td></tr>`;
        }).join(''), 'No orders found.') + pagerHtml(r.pagination);
    } catch (e) { t.innerHTML = `<div class="error-box">${esc(e.message)}</div>`; }
  }

  function orderDetails(o) {
    const a = o.shippingAddress || {};
    openInfo(`Order #${shortId(o._id)}`, `
      <p><span class="badge ${o.status}">${o.status}</span> · placed ${fmtDate(o.createdAt)}</p>
      <p><b>Ship to:</b> ${esc(a.fullName)}, ${esc(a.street)}, ${esc(a.city)} ${esc(a.postalCode || '')}, ${esc(a.country)} · ${esc(a.phone)}</p>
      ${o.items.map((i) => `<div class="mini-item"><img src="${esc(i.image || PLACEHOLDER_IMG)}" alt=""><span style="flex:1">${esc(i.name)}<br><span class="muted small">Qty ${i.quantity} × ${money(i.price)}</span></span><b>${money(i.price * i.quantity)}</b></div>`).join('')}
      <p class="small muted">Items ${money(o.itemsPrice)} · Shipping ${money(o.shippingPrice)}${o.discount ? ` · Discount -${money(o.discount)} (${esc(o.coupon || '')})` : ''}</p>
      <p><b>Total ${money(o.totalPrice)}</b> · ${o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Demo card'} (${esc(o.paymentStatus)})${o.paymentReference ? ' · ref ' + esc(o.paymentReference) : ''}</p>
      <p class="small muted">History: ${(o.statusHistory || []).map((h) => `${esc(h.status)} (${fmtDate(h.at)})`).join(' → ')}</p>`);
  }

  // ---------- users ----------
  async function showUsers() {
    content.innerHTML = `<div class="card"><div class="toolbar"><h2>Users</h2><input id="uq" placeholder="Search name or email" value="${esc(S.users.q)}" style="width:240px"></div><div id="utable"></div></div>`;
    $('#uq').oninput = debounce((e) => { S.users = { page: 1, q: e.target.value.trim() }; loadUsers(); }, 350);
    reload = loadUsers;
    loadUsers();
  }

  async function loadUsers() {
    const t = $('#utable');
    try {
      const r = await api(`/admin/users?limit=10&page=${S.users.page}&q=${encodeURIComponent(S.users.q)}`);
      t.innerHTML = table(['Name', 'Email', 'Role', 'Status', 'Joined', ''],
        r.data.map((u) => {
          const self = u._id === Auth.user._id;
          return `<tr><td>${esc(u.name)}${self ? ' <span class="muted small">(you)</span>' : ''}</td><td>${esc(u.email)}</td>
            <td><select class="inline" data-role="${u._id}" ${self ? 'disabled' : ''}><option value="user" ${u.role === 'user' ? 'selected' : ''}>user</option><option value="admin" ${u.role === 'admin' ? 'selected' : ''}>admin</option></select></td>
            <td>${u.isActive ? '<span class="badge delivered">Active</span>' : '<span class="badge cancelled">Disabled</span>'}</td><td>${fmtDate(u.createdAt)}</td>
            <td>${self ? '' : `<button class="link-btn" data-toggle="${u._id}" data-active="${u.isActive}">${u.isActive ? 'Disable' : 'Enable'}</button>`}</td></tr>`;
        }).join(''), 'No users found.') + pagerHtml(r.pagination);
    } catch (e) { t.innerHTML = `<div class="error-box">${esc(e.message)}</div>`; }
  }

  // ---------- coupons ----------
  async function showCoupons() {
    content.innerHTML = '<div class="card"><div class="toolbar"><h2>Coupons</h2><button class="btn btn-primary" id="newCoupon">+ New coupon</button></div><div id="kt"></div></div>';
    $('#newCoupon').onclick = () => couponForm();
    reload = loadCoupons;
    loadCoupons();
  }

  async function loadCoupons() {
    const t = $('#kt');
    try {
      rows = (await api('/coupons')).data;
      t.innerHTML = table(['Code', 'Discount', 'Min order', 'Used', 'Expires', 'Status', ''],
        rows.map((c) => `<tr><td><b>${esc(c.code)}</b></td><td>${c.discountType === 'percent' ? c.discountValue + '%' : money(c.discountValue)}${c.maxDiscount ? ` <span class="muted small">(max ${money(c.maxDiscount)})</span>` : ''}</td><td>${money(c.minOrderAmount)}</td>
          <td>${c.usedCount}${c.usageLimit ? ' / ' + c.usageLimit : ''}</td><td>${c.expiresAt ? fmtDate(c.expiresAt) : '—'}</td><td>${c.isActive ? '<span class="badge delivered">Active</span>' : '<span class="badge cancelled">Off</span>'}</td>
          <td style="white-space:nowrap"><button class="link-btn" data-edit="${c._id}">Edit</button> · <button class="link-btn" data-del="${c._id}">Delete</button></td></tr>`).join(''), 'No coupons yet.');
    } catch (e) { t.innerHTML = `<div class="error-box">${esc(e.message)}</div>`; }
  }

  function couponForm(c) {
    const v = (k) => esc(c && c[k] != null ? c[k] : '');
    openModal(c ? 'Edit coupon' : 'New coupon', `
      <div class="row2"><div class="field"><label>Code *</label><input name="code" value="${v('code')}" required></div>
        <div class="field"><label>Type *</label><select name="discountType"><option value="percent" ${c && c.discountType === 'percent' ? 'selected' : ''}>Percent (%)</option><option value="fixed" ${c && c.discountType === 'fixed' ? 'selected' : ''}>Fixed amount</option></select></div></div>
      <div class="row2"><div class="field"><label>Value *</label><input name="discountValue" type="number" step="0.01" min="0" value="${v('discountValue')}" required></div>
        <div class="field"><label>Max discount</label><input name="maxDiscount" type="number" step="0.01" min="0" value="${v('maxDiscount')}"></div></div>
      <div class="row2"><div class="field"><label>Minimum order</label><input name="minOrderAmount" type="number" step="0.01" min="0" value="${v('minOrderAmount') || 0}"></div>
        <div class="field"><label>Usage limit (blank = unlimited)</label><input name="usageLimit" type="number" min="0" step="1" value="${v('usageLimit')}"></div></div>
      <div class="field"><label>Expires on</label><input name="expiresAt" type="date" value="${c && c.expiresAt ? c.expiresAt.slice(0, 10) : ''}"></div>
      <label class="check"><input type="checkbox" name="isActive" ${!c || c.isActive ? 'checked' : ''}> Active</label>`,
      async (f) => {
        const num = (x) => (x === '' ? null : Number(x));
        const body = { code: f.code, discountType: f.discountType, discountValue: Number(f.discountValue), maxDiscount: num(f.maxDiscount), minOrderAmount: num(f.minOrderAmount) || 0, usageLimit: num(f.usageLimit), expiresAt: f.expiresAt ? new Date(f.expiresAt + 'T23:59:59').toISOString() : null, isActive: f.isActive };
        await api(c ? '/coupons/' + c._id : '/coupons', { method: c ? 'PUT' : 'POST', body });
        toast('Coupon saved', 'success');
        loadCoupons();
      });
  }

  // ---------- home page content ----------
  const SECTION_LABELS = { categories: 'Category tiles', bestSellers: 'Best sellers', deals: 'Deals & discounts', newArrivals: 'New arrivals', recommended: 'Recommended for you', trending: 'Trending now', categoryRows: 'Product rows per category', brands: 'Top brands' };

  function slidesHtml() {
    return homeSlides.map((s, i) => `<div class="slide-edit" data-slide="${i}">
      <div class="row2"><div class="field"><label>Title</label><input data-k="title" value="${esc(s.title)}" maxlength="120"></div>
        <div class="field"><label>Button label</label><input data-k="cta" value="${esc(s.cta)}" maxlength="40"></div></div>
      <div class="field"><label>Text</label><input data-k="text" value="${esc(s.text)}" maxlength="240"></div>
      <div class="row2"><div class="field"><label>Link (relative)</label><input data-k="link" value="${esc(s.link)}"></div>
        <div class="field"><label>Color</label><select data-k="theme"><option value="s1" ${s.theme === 's1' ? 'selected' : ''}>Navy blue</option><option value="s2" ${s.theme === 's2' ? 'selected' : ''}>Sunset</option><option value="s3" ${s.theme === 's3' ? 'selected' : ''}>Green</option></select></div></div>
      <button type="button" class="link-btn" data-rmslide="${i}" ${homeSlides.length < 2 ? 'hidden' : ''}>Remove slide</button></div>`).join('');
  }

  function syncSlides() {
    homeSlides = $$('.slide-edit', content).map((el) => Object.fromEntries($$('[data-k]', el).map((f) => [f.dataset.k, f.value.trim()])));
  }

  async function showHome() {
    spinner();
    try {
      const d = (await api('/content/home', { auth: false })).data;
      homeSlides = d.slides;
      content.innerHTML = `<div class="card"><h2>Home page content</h2><form id="homeForm">
        <h3>Hero slides</h3><div id="slidesBox">${slidesHtml()}</div>
        <button type="button" class="btn btn-sm" id="addSlide">+ Add slide</button>
        <h3 style="margin-top:20px">Visible sections</h3>
        ${Object.entries(SECTION_LABELS).map(([k, l]) => `<label class="check"><input type="checkbox" name="${k}" ${d.sections[k] !== false ? 'checked' : ''}> ${l}</label>`).join('')}
        <div class="form-error" id="homeErr" hidden></div>
        <p><button class="btn btn-primary" type="submit">Save changes</button> <a class="btn" href="index.html" target="_blank" rel="noopener">View store</a></p></form></div>`;
      $('#addSlide').onclick = () => {
        if (homeSlides.length >= 6) return toast('Maximum 6 slides', 'error');
        syncSlides();
        homeSlides.push({ theme: 's1', title: 'New slide', text: '', link: 'products.html', cta: 'Shop now' });
        $('#slidesBox').innerHTML = slidesHtml();
      };
      $('#homeForm').onsubmit = async (e) => {
        e.preventDefault();
        syncSlides();
        const sections = Object.fromEntries(Object.keys(SECTION_LABELS).map((k) => [k, e.target.elements[k].checked]));
        const btn = e.target.querySelector('button[type=submit]');
        setLoading(btn, true);
        showFormError($('#homeErr'), '');
        try { await api('/admin/content/home', { method: 'PUT', body: { slides: homeSlides, sections } }); toast('Home page updated', 'success'); }
        catch (err) { showFormError($('#homeErr'), err.message); }
        setLoading(btn, false);
      };
    } catch (e) { content.innerHTML = `<div class="error-box">${esc(e.message)}</div>`; }
  }

  // ---------- payment account settings ----------
  async function showPayments() {
    spinner();
    try {
      const p = (await api('/admin/payment-settings')).data;
      const banks = p.banks || [];
      const bankFields = [
        ['bank_of_khartoum','بنك الخرطوم (بنكك)'],['faisal_islamic','بنك فيصل الإسلامي (فوري)'],['omdurman_national','بنك أم درمان الوطني']
      ].map(([id,label]) => { const b=banks.find(x=>x.id===id)||{}; const v=k=>esc(b[k]||''); return `<div class="card" style="box-shadow:none;border:1px solid var(--border);margin:12px 0"><h3>${label}</h3><input type="hidden" name="${id}_id" value="${id}"><label class="check"><input type="checkbox" name="${id}_enabled" ${b.enabled!==false?'checked':''}> إظهار وسيلة التحويل للعملاء</label><div class="row2"><div class="field"><label>اسم صاحب الحساب</label><input name="${id}_accountName" value="${v('accountName')}"></div><div class="field"><label>رقم الحساب / رقم الهاتف</label><input name="${id}_accountNumber" value="${v('accountNumber')}" inputmode="text" autocomplete="off"></div></div><div class="row2"><div class="field"><label>الفرع (اختياري)</label><input name="${id}_branch" value="${v('branch')}"></div><div class="field"><label>رابط صورة QR (اختياري)</label><input name="${id}_qrImageUrl" value="${v('qrImageUrl')}" placeholder="https://..."></div></div><div class="field"><label>تعليمات التحويل للعميل</label><textarea name="${id}_instructions" rows="2">${v('instructions')}</textarea></div></div>`; }).join('');
      const wallets=(p.wallets||[]).slice(0,8);
      const walletRows=Array.from({length:3},(_,i)=>{const w=wallets[i]||{};return `<div class="card" style="box-shadow:none;border:1px solid var(--border);margin:10px 0"><h4>محفظة إلكترونية ${i+1}</h4><label class="check"><input type="checkbox" name="wallet${i}_enabled" ${w.enabled?'checked':''}> مفعلة</label><div class="row2"><div class="field"><label>اسم المحفظة</label><input name="wallet${i}_name" value="${esc(w.name||'')}"></div><div class="field"><label>رقم المحفظة</label><input name="wallet${i}_number" value="${esc(w.number||'')}"></div></div><div class="field"><label>اسم صاحب المحفظة</label><input name="wallet${i}_accountName" value="${esc(w.accountName||'')}"></div><div class="field"><label>تعليمات</label><input name="wallet${i}_instructions" value="${esc(w.instructions||'')}"></div></div>`;}).join('');
      content.innerHTML=`<div class="card"><h2>إعدادات حسابات الدفع</h2><p class="muted">أدخل بيانات الاستلام التي تريد عرضها في صفحة Checkout. لا تدخل الرقم السري أو رمز OTP أو كلمة مرور تطبيق البنك.</p><form id="paymentSettingsForm"><div class="field"><label>سعر الصرف: 1 USD يساوي كم SDG؟</label><input name="sdgPerUsd" type="number" min="0" step="0.01" value="${esc(p.sdgPerUsd||'')}" placeholder="اتركه فارغاً لتعطيل SDG"></div><h3>الحسابات البنكية</h3>${bankFields}<h3>المحافظ الإلكترونية</h3>${walletRows}<div class="form-error" id="paymentSettingsErr" hidden></div><button class="btn btn-primary" type="submit">حفظ إعدادات الدفع</button></form><p class="small muted" style="margin-top:14px">ملاحظة: نسخة LocalAPI التجريبية تحفظ الإعدادات في متصفح المسؤول فقط. يلزم ربط قاعدة بيانات وخادم موثوق حتى تظهر الإعدادات نفسها لكل العملاء في النشر الفعلي.</p></div>`;
      $('#paymentSettingsForm').onsubmit=async e=>{e.preventDefault();const f=e.target;const banks=['bank_of_khartoum','faisal_islamic','omdurman_national'].map(id=>({id,name:({'bank_of_khartoum':'بنك الخرطوم (بنكك)','faisal_islamic':'بنك فيصل الإسلامي (فوري)','omdurman_national':'بنك أم درمان الوطني'})[id],enabled:f.elements[id+'_enabled'].checked,accountName:f.elements[id+'_accountName'].value,accountNumber:f.elements[id+'_accountNumber'].value,branch:f.elements[id+'_branch'].value,qrImageUrl:f.elements[id+'_qrImageUrl'].value,instructions:f.elements[id+'_instructions'].value}));const wallets=[0,1,2].map(i=>({enabled:f.elements['wallet'+i+'_enabled'].checked,name:f.elements['wallet'+i+'_name'].value,number:f.elements['wallet'+i+'_number'].value,accountName:f.elements['wallet'+i+'_accountName'].value,instructions:f.elements['wallet'+i+'_instructions'].value}));const btn=f.querySelector('button[type=submit]');setLoading(btn,true);try{await api('/admin/payment-settings',{method:'PUT',body:{sdgPerUsd:f.elements.sdgPerUsd.value,banks,wallets}});toast('تم حفظ إعدادات الدفع','success');}catch(err){showFormError($('#paymentSettingsErr'),err.message);}setLoading(btn,false);};
    } catch(e) { content.innerHTML=`<div class="error-box">${esc(e.message)}</div>`; }
  }

  // ---------- events ----------
  root.addEventListener('click', async (e) => {
    const t = e.target.dataset;
    if (t.tab) return switchTab(t.tab);
    if (t.rmslide !== undefined) {
      syncSlides();
      homeSlides.splice(+t.rmslide, 1);
      $('#slidesBox').innerHTML = slidesHtml();
      return;
    }
    if (t.page) { S[tab].page = parseInt(t.page, 10); return reload(); }
    if (t.view) return orderDetails(rows.find((o) => o._id === t.view));
    if (t.toggle) {
      const on = t.active === 'true';
      if (!confirm(on ? 'Disable this account? The user will not be able to sign in.' : 'Enable this account?')) return;
      try { await api('/admin/users/' + t.toggle, { method: 'PATCH', body: { isActive: !on } }); toast('User updated', 'success'); loadUsers(); } catch (err) { report(err); }
      return;
    }
    if (t.edit) {
      if (tab === 'products') productForm(rows.find((p) => p._id === t.edit));
      else if (tab === 'categories') categoryForm(categories.find((c) => c._id === t.edit));
      else if (tab === 'coupons') couponForm(rows.find((c) => c._id === t.edit));
    }
    if (t.del && confirm('Delete this item? This cannot be undone.')) {
      const base = { products: '/products/', categories: '/categories/', coupons: '/coupons/' }[tab];
      try { await api(base + t.del, { method: 'DELETE' }); toast('Deleted', 'success'); reload(); } catch (err) { report(err); }
    }
  });

  root.addEventListener('change', async (e) => {
    const el = e.target;
    if (el.dataset.status !== undefined && el.value) {
      if (!confirm(`Change order status to "${el.value}"?${el.value === 'cancelled' ? ' Stock will be restored.' : ''}`)) return loadOrders();
      try { await api(`/admin/orders/${el.dataset.status}/status`, { method: 'PATCH', body: { status: el.value } }); toast('Order updated', 'success'); } catch (err) { report(err); }
      loadOrders();
    }
    if (el.dataset.role !== undefined) {
      if (!confirm(`Change this user's role to "${el.value}"?`)) return loadUsers();
      try { await api('/admin/users/' + el.dataset.role, { method: 'PATCH', body: { role: el.value } }); toast('Role updated', 'success'); } catch (err) { report(err); }
      loadUsers();
    }
  });

  async function switchTab(name) {
    tab = name;
    $$('.admin-nav button').forEach((b) => b.classList.toggle('active', b.dataset.tab === name));
    categories = await Categories.load();
    ({ overview: showOverview, products: showProducts, categories: showCategories, orders: showOrders, users: showUsers, coupons: showCoupons, home: showHome, payments: showPayments })[name]();
  }

  switchTab('overview');
})();
