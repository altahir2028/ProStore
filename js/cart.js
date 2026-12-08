(function () {
  const box = $('#cartBox');

  function row(i) {
    const p = i.product;
    return `<div class="cart-row" data-id="${p._id}">
      <a href="product-details.html?id=${encodeURIComponent(p.slug || p._id)}"><img src="${esc(imgOf(p))}" alt="${esc(p.name)}"></a>
      <div>
        <a href="product-details.html?id=${encodeURIComponent(p.slug || p._id)}"><b>${esc(p.name)}</b></a>
        <div class="stock ${p.stock < 1 ? 'out' : ''}">${p.stock < 1 ? 'Out of stock' : 'In stock'}</div>
        <p><span class="stepper"><button data-dec aria-label="Decrease">−</button><span>${i.quantity}</span><button data-inc aria-label="Increase">+</button></span>
        <button class="link-btn" data-remove>Delete</button></p>
        <span class="muted small">${money(p.price)} each</span>
      </div>
      <div class="line">${money(p.price * i.quantity)}</div>
    </div>`;
  }

  function view(cart) {
    if (!cart.items.length) {
      box.innerHTML = '<div class="card empty"><h2>Your cart is empty</h2><p class="muted">Add some products and they will show up here.</p><a class="btn btn-primary" href="products.html">Continue shopping</a></div>';
      return;
    }
    const need = SHIPPING.freeOver - cart.subtotal;
    box.innerHTML = `<div class="cart-layout">
      <section class="card">
        <div class="cart-head"><h1>Shopping cart</h1><button class="link-btn" data-clear>Clear cart</button></div>
        ${cart.items.map(row).join('')}
        <div class="cart-sub">Subtotal (${cart.count} item${cart.count > 1 ? 's' : ''}): <b>${money(cart.subtotal)}</b></div>
      </section>
      <aside class="card summary">
        ${need > 0 ? `<p class="small ok">Add ${money(need)} more to get FREE shipping.</p>` : '<p class="small ok">✓ Your order qualifies for FREE shipping.</p>'}
        <div class="sum-row"><span>Items (${cart.count})</span><span>${money(cart.subtotal)}</span></div>
        <div class="sum-row"><span>Shipping</span><span>${cart.shipping ? money(cart.shipping) : 'FREE'}</span></div>
        <div class="sum-row total"><span>Order total</span><span>${money(cart.total)}</span></div>
        <p></p><a class="btn btn-primary btn-block" href="checkout.html">Proceed to checkout</a>
        ${Auth.isLoggedIn() ? '' : '<p class="small muted">You will be asked to sign in at checkout.</p>'}
      </aside></div>`;
  }

  async function run(action) {
    try {
      view(await action());
    } catch (e) {
      toast(e.message, 'error');
    }
  }

  box.addEventListener('click', (e) => {
    const rowEl = e.target.closest('.cart-row');
    if (e.target.closest('[data-clear]')) {
      if (confirm('Remove all items from your cart?')) run(() => CartStore.clear());
      return;
    }
    if (!rowEl) return;
    const id = rowEl.dataset.id;
    const qty = parseInt($('.stepper span', rowEl).textContent, 10);
    if (e.target.closest('[data-remove]')) run(() => CartStore.remove(id));
    else if (e.target.closest('[data-dec]')) run(() => CartStore.setQty(id, qty - 1));
    else if (e.target.closest('[data-inc]')) run(() => CartStore.setQty(id, qty + 1));
  });

  (async function init() {
    try {
      view(await CartStore.load());
    } catch (e) {
      box.innerHTML = `<div class="error-box">${esc(e.message)}</div>`;
    }
    CartStore.refreshBadge();
  })();
})();
