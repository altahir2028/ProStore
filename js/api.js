/* Core helpers: API client, auth state, formatting utilities */
const SHIPPING = { freeOver: 50, flat: 5.99 }; // must match the server rule (Phase 6)
const PLACEHOLDER_IMG =
  'data:image/svg+xml;utf8,' +
  encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="400" height="400"><rect width="100%" height="100%" fill="#f0f2f2"/><text x="50%" y="50%" fill="#999" font-family="Arial" font-size="20" text-anchor="middle">No image</text></svg>');

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = (n) => '$' + (Number(n) || 0).toFixed(2);
const param = (name) => new URLSearchParams(location.search).get(name);
const shippingFor = (subtotal) => (subtotal <= 0 || subtotal >= SHIPPING.freeOver ? 0 : SHIPPING.flat);
const imgOf = (p) => (p && p.images && p.images[0]) || PLACEHOLDER_IMG;
const fmtDate = (d) => new Date(d).toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' });
const debounce = (fn, ms = 250) => {
  let t;
  return (...a) => {
    clearTimeout(t);
    t = setTimeout(() => fn(...a), ms);
  };
};

// Broken images fall back to a placeholder.
document.addEventListener(
  'error',
  (e) => {
    const el = e.target;
    if (el.tagName === 'IMG' && !el.dataset.fallback) {
      el.dataset.fallback = '1';
      el.src = PLACEHOLDER_IMG;
    }
  },
  true
);

const Auth = {
  get token() {
    return localStorage.getItem('token');
  },
  get user() {
    try {
      return JSON.parse(localStorage.getItem('user'));
    } catch {
      return null;
    }
  },
  set(token, user) {
    localStorage.setItem('token', token);
    localStorage.setItem('user', JSON.stringify(user));
  },
  setUser(user) {
    localStorage.setItem('user', JSON.stringify(user));
  },
  clear() {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
  },
  isLoggedIn() {
    return !!this.token;
  },
  isAdmin() {
    return !!this.user && this.user.role === 'admin';
  }
};

function loginUrl() {
  return 'login.html?next=' + encodeURIComponent(location.pathname + location.search);
}

function requireLogin() {
  if (Auth.isLoggedIn()) return true;
  location.href = loginUrl();
  return false;
}

// Static mode: requests are answered by LocalAPI (js/local-api.js) inside the browser.
async function api(path, { method = 'GET', body, auth = true } = {}) {
  const hadToken = auth && Auth.token;
  try {
    return await LocalAPI.handle(method, path, body !== undefined ? JSON.parse(JSON.stringify(body)) : undefined);
  } catch (err) {
    if (err.status === 401 && hadToken) {
      Auth.clear();
      location.href = loginUrl();
    }
    throw err;
  }
}

function toast(message, type = 'info', ms = 3000) {
  let box = $('#toasts');
  if (!box) {
    box = document.createElement('div');
    box.id = 'toasts';
    document.body.appendChild(box);
  }
  const t = document.createElement('div');
  t.className = 'toast ' + type;
  t.textContent = message;
  box.appendChild(t);
  setTimeout(() => {
    t.classList.add('hide');
    setTimeout(() => t.remove(), 300);
  }, ms);
}

function setLoading(btn, on) {
  if (!btn) return;
  btn.disabled = on;
  btn.classList.toggle('loading', on);
}

function stars(avg, count) {
  const a = Math.max(0, Math.min(5, Number(avg) || 0));
  return `<span class="rating"><span class="stars" style="--r:${(a / 5) * 100}%" title="${a} out of 5">★★★★★</span>${
    count != null ? ` <span class="rating-count">(${count})</span>` : ''
  }</span>`;
}

function priceHtml(p) {
  const off = p.originalPrice && p.originalPrice > p.price;
  return `<div class="price"><span class="now">${money(p.price)}</span>${
    off ? `<span class="old">${money(p.originalPrice)}</span><span class="off">-${p.discountPercent || Math.round((1 - p.price / p.originalPrice) * 100)}%</span>` : ''
  }</div>`;
}

function formToObject(form) {
  const o = {};
  new FormData(form).forEach((v, k) => (o[k] = typeof v === 'string' ? v.trim() : v));
  $$('input[type=checkbox]', form).forEach((c) => (o[c.name] = c.checked));
  return o;
}

function showFormError(box, msg) {
  if (!box) return;
  box.textContent = msg || '';
  box.hidden = !msg;
}
