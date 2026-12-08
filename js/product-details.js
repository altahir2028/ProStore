(function () {
  const root = $('#pdRoot');
  let product;

  function notFound(msg) {
    root.innerHTML = `<div class="card empty"><h2>${esc(msg || 'Product not found')}</h2><a class="btn btn-primary" href="products.html">Browse products</a></div>`;
  }

  function stockHtml(p) {
    if (p.stock < 1) return '<div class="stock out"><b>Out of stock</b></div>';
    if (p.stock <= 10) return `<div class="stock low"><b>Only ${p.stock} left in stock</b></div>`;
    return '<div class="stock"><b>In stock</b></div>';
  }

  function render(p, similar) {
    product = p;
    ProductCache[p._id] = p;
    document.title = p.name + ' | ShopZone';
    const images = p.images && p.images.length ? p.images : [PLACEHOLDER_IMG];
    const maxQty = Math.min(p.stock, 10);
    root.innerHTML = `
      <div class="crumbs"><a href="index.html">Home</a> › ${p.category ? `<a href="products.html?category=${encodeURIComponent(p.category.slug)}">${esc(p.category.name)}</a> › ` : ''}${esc(p.name)}</div>
      <div class="pd">
        <div class="gallery card">
          <div class="main-img"><img id="mainImg" src="${esc(images[0])}" alt="${esc(p.name)}"></div>
          <div class="thumbs">${images.map((src, i) => `<img src="${esc(src)}" alt="" data-i="${i}" class="${i === 0 ? 'active' : ''}">`).join('')}</div>
        </div>
        <div class="info">
          <h1>${esc(p.name)}</h1>
          <p class="muted">Brand: <a href="products.html?brand=${encodeURIComponent(p.brand)}">${esc(p.brand)}</a></p>
          ${stars(p.ratingAvg, p.ratingCount)} <span class="muted small">${p.ratingAvg || 0} out of 5 · ${p.sold} sold</span>
          <hr>
          ${priceHtml(p)}
          <h3>About this item</h3>
          <p>${esc(p.description)}</p>
          ${p.tags && p.tags.length ? `<p class="chips">${p.tags.map((t) => `<a class="chip" href="products.html?q=${encodeURIComponent(t)}">${esc(t)}</a>`).join('')}</p>` : ''}
        </div>
        <aside class="card buybox">
          ${priceHtml(p)}
          <p class="small muted">${shippingFor(p.price) === 0 ? 'FREE shipping' : `Shipping ${money(SHIPPING.flat)} · free over ${money(SHIPPING.freeOver)}`}</p>
          ${stockHtml(p)}
          ${p.stock > 0 ? `<select class="qty-select" id="qty" aria-label="Quantity">${Array.from({ length: maxQty }, (_, i) => `<option>${i + 1}</option>`).join('')}</select>
          <button class="btn btn-primary btn-block" id="addBtn">Add to cart</button>
          <p></p><button class="btn btn-cart btn-block" id="buyBtn">Buy now</button>` : ''}
          <p></p><button class="btn btn-block" data-wish="${p._id}" data-label="1">♡ Add to wishlist</button>
        </aside>
      </div>
      <section class="card reviews" id="reviews"><h2>Customer reviews</h2><div id="reviewList" class="muted">Loading reviews…</div><div id="reviewForm"></div></section>
      ${similar.length ? '<section class="block" style="margin-top:16px"><h2>Similar products</h2><div class="scroller" id="similar"></div></section>' : ''}`;

    $$('.thumbs img', root).forEach((t) => (t.onclick = () => {
      $('#mainImg').src = images[+t.dataset.i];
      $$('.thumbs img', root).forEach((x) => x.classList.toggle('active', x === t));
    }));

    const qty = () => parseInt(($('#qty') || { value: 1 }).value, 10);
    if ($('#addBtn')) {
      $('#addBtn').onclick = async (e) => {
        setLoading(e.currentTarget, true);
        try {
          await CartStore.add(p, qty());
          toast('Added to cart', 'success');
        } catch (err) {
          toast(err.message, 'error');
        }
        setLoading($('#addBtn'), false);
      };
      $('#buyBtn').onclick = async () => {
        try {
          await CartStore.add(p, qty());
          location.href = 'checkout.html';
        } catch (err) {
          toast(err.message, 'error');
        }
      };
    }
    if (similar.length) UI.renderProducts($('#similar'), similar);
    Wishlist.load().then(() => Wishlist.mark(root));
    loadReviews();
  }

  async function loadReviews() {
    const list = $('#reviewList');
    try {
      const r = await api('/reviews?product=' + product._id, { auth: false });
      list.className = '';
      list.innerHTML = r.data.length
        ? r.data.map((v) => `<div class="review">${stars(v.rating)} ${v.title ? `<h5>${esc(v.title)}</h5>` : ''}<div class="small muted">${esc(v.user ? v.user.name : 'Customer')} · ${fmtDate(v.createdAt)}</div><p>${esc(v.comment || '')}</p></div>`).join('')
        : '<p class="muted">No reviews yet. Be the first to review this product.</p>';
    } catch {
      list.innerHTML = '<p class="muted">Reviews are unavailable right now.</p>';
    }
    renderReviewForm();
  }

  function renderReviewForm() {
    const box = $('#reviewForm');
    if (!Auth.isLoggedIn()) {
      box.innerHTML = `<p><a href="${loginUrl()}">Sign in</a> to write a review.</p>`;
      return;
    }
    box.innerHTML = `<h3>Write a review</h3><form id="rvForm">
      <div class="row2"><div class="field"><label>Rating</label><select name="rating"><option value="5">5 - Excellent</option><option value="4">4 - Good</option><option value="3">3 - Average</option><option value="2">2 - Poor</option><option value="1">1 - Terrible</option></select></div>
      <div class="field"><label>Title</label><input name="title" maxlength="120"></div></div>
      <div class="field"><label>Your review</label><textarea name="comment" rows="3" maxlength="2000"></textarea></div>
      <div class="form-error" id="rvErr" hidden></div>
      <button class="btn btn-primary" type="submit">Submit review</button></form>`;
    $('#rvForm').onsubmit = async (e) => {
      e.preventDefault();
      const f = formToObject(e.target);
      const btn = e.target.querySelector('button');
      setLoading(btn, true);
      try {
        await api('/reviews', { method: 'POST', body: { product: product._id, rating: Number(f.rating), title: f.title, comment: f.comment } });
        toast('Thanks for your review!', 'success');
        loadReviews();
      } catch (err) {
        showFormError($('#rvErr'), err.message);
      }
      setLoading(btn, false);
    };
  }

  (async function init() {
    const id = param('id');
    if (!id) return notFound();
    try {
      const r = await api('/products/' + encodeURIComponent(id), { auth: false });
      render(r.data, r.similar || []);
    } catch (e) {
      notFound(e.message);
    }
  })();
})();
