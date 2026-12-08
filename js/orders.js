(async function () {
  if (!requireLogin()) return;
  const box = $('#ordersBox');
  const FLOW = ['pending', 'processing', 'shipped', 'delivered'];

  if (param('placed')) $('#placedBanner').innerHTML = '<div class="banner-ok">✓ Order placed successfully. Thank you for shopping with us!</div>';

  function card(o) {
    const idx = FLOW.indexOf(o.status);
    const addr = o.shippingAddress || {};
    return `<article class="card order" data-id="${o._id}">
      <div class="order-head">
        <div>ORDER PLACED<b>${fmtDate(o.createdAt)}</b></div>
        <div>TOTAL<b>${money(o.totalPrice)}</b></div>
        <div>SHIP TO<b>${esc(addr.fullName || '')}</b></div>
        <div>PAYMENT<b>${o.paymentMethod === 'cod' ? 'Cash on delivery' : 'Demo card'} · ${esc(o.paymentStatus)}</b></div>
        <div style="margin-left:auto">ORDER # <b>${esc(String(o._id).slice(-8).toUpperCase())}</b></div>
      </div>
      <div class="order-body">
        <p><span class="badge ${o.status}">${o.status}</span></p>
        ${o.status === 'cancelled' ? '' : `<div class="steps">${FLOW.map((s, i) => `<div class="${i <= idx ? 'done' : ''}">${s}</div>`).join('')}</div>`}
        ${o.items.map((i) => `<div class="mini-item"><img src="${esc(i.image || PLACEHOLDER_IMG)}" alt=""><span style="flex:1"><a href="product-details.html?id=${i.product}">${esc(i.name)}</a><br><span class="muted small">Qty ${i.quantity} · ${money(i.price)} each</span></span><b>${money(i.price * i.quantity)}</b></div>`).join('')}
        <div class="small muted" style="margin-top:8px">Items ${money(o.itemsPrice)} · Shipping ${money(o.shippingPrice)}${o.discount ? ` · Discount -${money(o.discount)}` : ''}</div>
        ${o.status === 'pending' ? '<p><button class="btn btn-danger btn-sm" data-cancel>Cancel order</button></p>' : ''}
      </div></article>`;
  }

  async function load() {
    try {
      const r = await api('/orders/my');
      box.innerHTML = r.data.length ? r.data.map(card).join('') : '<div class="card empty"><h2>No orders yet</h2><p class="muted">When you place an order it will appear here.</p><a class="btn btn-primary" href="products.html">Start shopping</a></div>';
    } catch (e) {
      box.innerHTML = `<div class="error-box">${esc(e.message)}</div>`;
    }
  }

  box.addEventListener('click', async (e) => {
    if (!e.target.matches('[data-cancel]')) return;
    if (!confirm('Cancel this order?')) return;
    const id = e.target.closest('.order').dataset.id;
    try {
      await api(`/orders/${id}/cancel`, { method: 'PATCH' });
      toast('Order cancelled', 'success');
      load();
    } catch (err) {
      toast(err.message, 'error');
    }
  });

  load();
})();
