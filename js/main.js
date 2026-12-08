/* Shared UI: header, footer, product cards, wishlist state, global click handlers */
const ProductCache = {};

const Categories = {
  promise: null,
  load() {
    if (!this.promise) {
      this.promise = api('/categories', { auth: false }).then((r) => r.data).catch(() => []);
    }
    return this.promise;
  }
};

const Wishlist = {
  ids: new Set(),
  loaded: null,
  load() {
    if (!Auth.isLoggedIn()) return Promise.resolve();
    if (!this.loaded) {
      this.loaded = api('/wishlist')
        .then((r) => {
          this.ids = new Set((r.data || []).map((p) => p._id));
        })
        .catch(() => {});
    }
    return this.loaded;
  },
  mark(root = document) {
    $$('[data-wish]', root).forEach((b) => {
      const on = this.ids.has(b.dataset.wish);
      b.classList.toggle('active', on);
      b.setAttribute('aria-pressed', on);
      b.textContent = b.dataset.label ? (on ? '♥ In your wishlist' : '♡ Add to wishlist') : on ? '♥' : '♡';
    });
  },
  async toggle(id) {
    if (!requireLogin()) return;
    await this.load();
    const on = this.ids.has(id);
    await api('/wishlist/' + id, { method: on ? 'DELETE' : 'POST' });
    if (on) this.ids.delete(id);
    else this.ids.add(id);
    this.mark();
    toast(on ? 'Removed from wishlist' : 'Added to wishlist', 'success');
  }
};

function productCard(p, { wish = true, cart = true, extra = '' } = {}) {
  ProductCache[p._id] = p;
  const href = 'product-details.html?id=' + encodeURIComponent(p.slug || p._id);
  const out = p.stock < 1;
  return `<article class="card product-card">
    ${wish ? `<button class="wish-btn" data-wish="${p._id}" aria-label="Toggle wishlist">♡</button>` : ''}
    <a class="pc-img" href="${href}"><img loading="lazy" src="${esc(imgOf(p))}" alt="${esc(p.name)}"></a>
    <div class="pc-body">
      <a class="pc-title" href="${href}">${esc(p.name)}</a>
      <div class="pc-brand">${esc(p.brand)}</div>
      ${stars(p.ratingAvg, p.ratingCount)}
      ${priceHtml(p)}
      ${out ? '<div class="stock out">Out of stock</div>' : ''}
      ${cart ? `<button class="btn btn-primary btn-sm btn-block" data-add="${p._id}" ${out ? 'disabled' : ''}>Add to cart</button>` : ''}
      ${extra}
    </div>
  </article>`;
}

function addressFormHtml(a = {}) {
  const v = (k) => esc(a[k] || '');
  return `<div class="row2"><div class="field"><label>Label</label><input name="label" value="${v('label') || 'Home'}"></div>
    <div class="field"><label>Full name *</label><input name="fullName" value="${v('fullName')}" required></div></div>
    <div class="row2"><div class="field"><label>Phone *</label><input name="phone" value="${v('phone')}" required></div>
    <div class="field"><label>Street address *</label><input name="street" value="${v('street')}" required></div></div>
    <div class="row2"><div class="field"><label>City *</label><input name="city" value="${v('city')}" required></div>
    <div class="field"><label>State / Region</label><input name="state" value="${v('state')}"></div></div>
    <div class="row2"><div class="field"><label>Postal code</label><input name="postalCode" value="${v('postalCode')}"></div>
    <div class="field"><label>Country *</label><input name="country" value="${v('country')}" required></div></div>
    <label class="check"><input type="checkbox" name="isDefault" ${a.isDefault ? 'checked' : ''}> Set as default address</label>`;
}

const UI = {
  renderProducts(el, list) {
    el.innerHTML = list.map((p) => productCard(p)).join('');
    Wishlist.load().then(() => Wishlist.mark(el));
  },

  skeleton(el, n = 5) {
    el.innerHTML = Array.from({ length: n }, () => '<div class="skeleton"></div>').join('');
  },

  async init() {
    UI.renderHeader();
    UI.renderFooter();
    CartStore.refreshBadge();
    Wishlist.load();
    const cats = await Categories.load();
    UI.fillCategories(cats);
  },

  renderHeader() {
    const user = Auth.user;
    const first = user ? esc(String(user.name).split(' ')[0]) : 'sign in';
    $('#site-header').innerHTML = `<header class="site-header">
      <div class="nav-top">
        <button class="menu-btn" id="menuBtn" aria-label="Menu">☰</button>
        <a class="logo" href="index.html">Shop<span>Zone</span></a>
        <form class="search" id="searchForm" autocomplete="off">
          <select id="searchCat" aria-label="Category"><option value="">All</option></select>
          <input id="searchInput" type="search" placeholder="Search products, brands and more" aria-label="Search">
          <button type="submit" aria-label="Search">🔍</button>
          <div class="suggest" id="suggest" hidden></div>
        </form>
        <div class="nav-actions">
          <button class="language-toggle" id="languageToggle" type="button" aria-label="Change language">العربية</button>
          <div class="account">
            <a class="nav-link" href="${user ? 'profile.html' : 'login.html'}"><small>Hello, ${first}</small><strong>Account ▾</strong></a>
            <div class="dropdown">${
              user
                ? `<a href="profile.html">Your profile</a><a href="orders.html">Your orders</a><a href="wishlist.html">Your wishlist</a>${
                    user.role === 'admin' ? '<a href="admin.html">Admin dashboard</a>' : ''
                  }<button class="link-btn" id="logoutBtn" type="button">Sign out</button>`
                : '<a class="btn btn-primary btn-block" href="login.html">Sign in</a><p class="small muted">New customer? <a href="register.html">Start here</a></p>'
            }</div>
          </div>
          <a class="nav-link hide-m" href="orders.html"><small>Returns</small><strong>&amp; Orders</strong></a>
          <a class="nav-link hide-m" href="wishlist.html"><small>Your</small><strong>♡ Wishlist</strong></a>
          <a class="nav-link cart-link" href="cart.html" aria-label="Cart">🛒<span class="cart-count">0</span><strong class="hide-m">Cart</strong></a>
        </div>
      </div>
      <nav class="nav-sub" id="navSub"></nav>
    </header>`;

    const langBtn = $('#languageToggle');
    if (langBtn) {
      langBtn.textContent = I18N.getLang() === 'ar' ? 'English' : 'العربية';
      langBtn.onclick = () => I18N.set(I18N.getLang() === 'ar' ? 'en' : 'ar');
    }
    $('#menuBtn').onclick = () => $('#navSub').classList.toggle('open');
    const lo = $('#logoutBtn');
    if (lo) {
      lo.onclick = async () => {
        try {
          await api('/auth/logout', { method: 'POST' });
        } catch {
          /* ignore */
        }
        Auth.clear();
        location.href = 'index.html';
      };
    }
    UI.initSearch();
    if (window.I18N) I18N.apply($('#site-header'));
  },

  fillCategories(cats) {
    const sel = $('#searchCat');
    if (sel) sel.insertAdjacentHTML('beforeend', cats.map((c) => `<option value="${esc(c.slug)}">${esc(c.name)}</option>`).join(''));
    const nav = $('#navSub');
    if (nav) {
      nav.innerHTML =
        '<a href="products.html"><b>☰ All</b></a><a href="products.html?onSale=true">Today\'s Deals</a><a href="products.html?sort=popular">Best Sellers</a><a href="products.html?new=true">New Releases</a>' +
        cats.map((c) => `<a href="products.html?category=${encodeURIComponent(c.slug)}">${esc(c.name)}</a>`).join('') +
        (Auth.isAdmin() ? '<a href="admin.html">Admin</a>' : '') +
        // On phones the account dropdown cannot open (no hover), so these live in the ☰ menu instead.
        (Auth.isLoggedIn()
          ? '<a class="only-m" href="orders.html">Your orders</a><a class="only-m" href="wishlist.html">Your wishlist</a><a class="only-m" href="profile.html">Your profile</a><a class="only-m" href="#" id="logoutLink">Sign out</a>'
          : '<a class="only-m" href="login.html">Sign in</a><a class="only-m" href="register.html">Create account</a>');
      const out = $('#logoutLink');
      if (out) out.onclick = (e) => { e.preventDefault(); $('#logoutBtn').click(); };
    }
  },

  initSearch() {
    const form = $('#searchForm'), input = $('#searchInput'), box = $('#suggest');
    if (param('q') && location.pathname.endsWith('products.html')) input.value = param('q');

    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const p = new URLSearchParams();
      if (input.value.trim()) p.set('q', input.value.trim());
      if ($('#searchCat').value) p.set('category', $('#searchCat').value);
      location.href = 'products.html' + (p.toString() ? '?' + p : '');
    });

    input.addEventListener(
      'input',
      debounce(async () => {
        const q = input.value.trim();
        if (!q) {
          box.hidden = true;
          return;
        }
        try {
          const r = await api('/products/suggest?q=' + encodeURIComponent(q), { auth: false });
          let html = '';
          if (r.products.length)
            html += '<div class="sg-title">Products</div>' + r.products.map((p) => `<a href="product-details.html?id=${encodeURIComponent(p.slug)}"><img src="${esc(imgOf(p))}" alt=""><span>${esc(p.name)}</span><span class="sg-price">${money(p.price)}</span></a>`).join('');
          if (r.categories.length)
            html += '<div class="sg-title">Categories</div>' + r.categories.map((c) => `<a href="products.html?category=${encodeURIComponent(c.slug)}">in ${esc(c.name)}</a>`).join('');
          if (r.brands.length)
            html += '<div class="sg-title">Brands</div>' + r.brands.map((b) => `<a href="products.html?brand=${encodeURIComponent(b)}">${esc(b)}</a>`).join('');
          box.innerHTML = html || '<div class="sg-title">No suggestions</div>';
          box.hidden = false;
        } catch {
          box.hidden = true;
        }
      })
    );
    input.addEventListener('keydown', (e) => e.key === 'Escape' && (box.hidden = true));
    document.addEventListener('click', (e) => {
      if (!form.contains(e.target)) box.hidden = true;
    });
  },

  renderFooter() {
    $('#site-footer').innerHTML = `<footer class="footer">
      <div class="footer-top" id="toTop">Back to top ↑</div>
      <div class="footer-cols">
        <div><h4>Get to know us</h4><a href="index.html">About ShopZone</a><a href="products.html?new=true">New releases</a></div>
        <div><h4>Shop</h4><a href="products.html?sort=popular">Best sellers</a><a href="products.html?onSale=true">Deals</a><a href="products.html">All products</a></div>
        <div><h4>Your account</h4><a href="profile.html">Profile</a><a href="orders.html">Orders</a><a href="wishlist.html">Wishlist</a></div>
        <div><h4>Help</h4><a href="cart.html">Shopping cart</a><a href="login.html">Sign in</a><a href="register.html">Create account</a></div>
      </div>
      <div class="footer-bottom"><b>Shop<span style="color:var(--orange)">Zone</span></b> &nbsp;·&nbsp; Demo store &copy; ${new Date().getFullYear()} &nbsp;·&nbsp; <a href="#" id="resetDemo" style="display:inline">Reset demo data</a> &nbsp;·&nbsp; <a href="#" id="installApp" hidden style="display:inline">📲 Install app</a></div>
    </footer>`;
    $('#toTop').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
    if (deferredInstall || isIOS) showInstall();
  }
};

// Add-to-cart and wishlist buttons work anywhere a product card is rendered.
document.addEventListener('click', async (e) => {
  const add = e.target.closest('[data-add]');
  if (add) {
    const p = ProductCache[add.dataset.add];
    if (!p) return;
    setLoading(add, true);
    try {
      await CartStore.add(p, 1);
      toast('Added to cart', 'success');
    } catch (err) {
      toast(err.message, 'error');
    }
    setLoading(add, false);
    return;
  }
  const w = e.target.closest('[data-wish]');
  if (w) {
    try {
      await Wishlist.toggle(w.dataset.wish);
    } catch (err) {
      toast(err.message, 'error');
    }
  }
});

// ---- PWA: offline support and the "Install app" link ----
if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}
let deferredInstall = null;
const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent);
function showInstall() {
  const el = $('#installApp');
  if (el && !isStandalone()) el.hidden = false;
}
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault(); // keep the browser's mini-bar away; we offer our own link
  deferredInstall = e;
  showInstall();
});
window.addEventListener('appinstalled', () => {
  deferredInstall = null;
  const el = $('#installApp');
  if (el) el.hidden = true;
  toast('App installed', 'success');
});
document.addEventListener('click', async (e) => {
  if (e.target.id !== 'installApp') return;
  e.preventDefault();
  if (deferredInstall) {
    deferredInstall.prompt();
    await deferredInstall.userChoice;
    deferredInstall = null;
    e.target.hidden = true;
  } else if (isIOS) {
    toast('Tap the Share button, then "Add to Home Screen".', 'info', 7000);
  }
});

document.addEventListener('click', (e) => {
  if (e.target.id !== 'resetDemo') return;
  e.preventDefault();
  if (confirm('Reset all demo data (accounts, carts, orders) stored in this browser?')) LocalAPI.reset();
});

UI.init();
