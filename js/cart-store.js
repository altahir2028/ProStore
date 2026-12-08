/* Cart: server cart when logged in, localStorage cart for guests (merged on login). */
const CartStore = {
  KEY: 'guestCart',

  readGuest() {
    try {
      return JSON.parse(localStorage.getItem(this.KEY)) || [];
    } catch {
      return [];
    }
  },
  writeGuest(items) {
    localStorage.setItem(this.KEY, JSON.stringify(items));
  },

  summarize(items) {
    const count = items.reduce((n, i) => n + i.quantity, 0);
    const subtotal = items.reduce((s, i) => s + i.product.price * i.quantity, 0);
    const shipping = shippingFor(subtotal);
    return { items, count, subtotal, shipping, total: subtotal + shipping };
  },

  async load() {
    if (Auth.isLoggedIn()) {
      const r = await api('/cart');
      return this.summarize((r.data.items || []).filter((i) => i.product));
    }
    return this.summarize(this.readGuest());
  },

  async refreshBadge() {
    let cart;
    try {
      cart = await this.load();
    } catch {
      cart = this.summarize([]);
    }
    $$('.cart-count').forEach((el) => (el.textContent = cart.count));
    return cart;
  },

  async add(product, quantity = 1) {
    if (product.stock !== undefined && product.stock < 1) throw new Error('This product is out of stock');
    if (Auth.isLoggedIn()) {
      await api('/cart', { method: 'POST', body: { productId: product._id, quantity } });
    } else {
      const items = this.readGuest();
      const max = product.stock ?? 99;
      const existing = items.find((i) => i.product._id === product._id);
      if (existing) existing.quantity = Math.min(existing.quantity + quantity, max);
      else
        items.push({
          product: { _id: product._id, name: product.name, slug: product.slug, price: product.price, images: (product.images || []).slice(0, 1), stock: product.stock },
          quantity: Math.min(quantity, max)
        });
      this.writeGuest(items);
    }
    return this.refreshBadge();
  },

  async setQty(productId, quantity) {
    if (quantity < 1) return this.remove(productId);
    if (Auth.isLoggedIn()) {
      await api(`/cart/items/${productId}`, { method: 'PATCH', body: { quantity } });
    } else {
      const items = this.readGuest();
      const it = items.find((i) => i.product._id === productId);
      if (it) it.quantity = Math.min(quantity, it.product.stock ?? 99);
      this.writeGuest(items);
    }
    return this.refreshBadge();
  },

  async remove(productId) {
    if (Auth.isLoggedIn()) await api(`/cart/items/${productId}`, { method: 'DELETE' });
    else this.writeGuest(this.readGuest().filter((i) => i.product._id !== productId));
    return this.refreshBadge();
  },

  async clear() {
    if (Auth.isLoggedIn()) await api('/cart', { method: 'DELETE' });
    else localStorage.removeItem(this.KEY);
    return this.refreshBadge();
  },

  // Called right after login/register: moves the guest cart into the account cart.
  async mergeGuest() {
    const items = this.readGuest();
    if (!items.length) return;
    for (const it of items) {
      try {
        await api('/cart', { method: 'POST', body: { productId: it.product._id, quantity: it.quantity } });
      } catch {
        /* skip items that can no longer be added */
      }
    }
    localStorage.removeItem(this.KEY);
  }
};
