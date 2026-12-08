(function () {
  const PAGE_SIZE = 12;
  const state = { q: '', category: '', brand: [], minPrice: '', maxPrice: '', rating: '', sort: 'newest', page: 1, onSale: false, new: false, featured: false, inStock: false };
  let categories = [], brands = [];
  const sidebar = $('#filters'), results = $('#results');

  function readUrl() {
    const p = new URLSearchParams(location.search);
    state.q = p.get('q') || '';
    state.category = p.get('category') || '';
    state.brand = p.get('brand') ? p.get('brand').split(',') : [];
    state.minPrice = p.get('minPrice') || '';
    state.maxPrice = p.get('maxPrice') || '';
    state.rating = p.get('rating') || '';
    state.sort = p.get('sort') || 'newest';
    state.page = parseInt(p.get('page'), 10) || 1;
    ['onSale', 'new', 'featured', 'inStock'].forEach((k) => (state[k] = p.get(k) === 'true'));
  }

  function toQuery() {
    const p = new URLSearchParams();
    if (state.q) p.set('q', state.q);
    if (state.category) p.set('category', state.category);
    if (state.brand.length) p.set('brand', state.brand.join(','));
    if (state.minPrice) p.set('minPrice', state.minPrice);
    if (state.maxPrice) p.set('maxPrice', state.maxPrice);
    if (state.rating) p.set('rating', state.rating);
    if (state.sort !== 'newest') p.set('sort', state.sort);
    if (state.page > 1) p.set('page', state.page);
    ['onSale', 'new', 'featured', 'inStock'].forEach((k) => state[k] && p.set(k, 'true'));
    return p;
  }

  function renderSidebar() {
    const radio = (name, val, label, checked) => `<label class="check"><input type="radio" name="${name}" data-f="${name}" value="${esc(val)}" ${checked ? 'checked' : ''}> ${label}</label>`;
    sidebar.innerHTML = `
      <h4>Category</h4>
      ${radio('category', '', 'All categories', !state.category)}
      ${categories.map((c) => radio('category', c.slug, esc(c.name), state.category === c.slug)).join('')}
      <h4>Brand</h4>
      ${brands.map((b) => `<label class="check"><input type="checkbox" data-f="brand" value="${esc(b)}" ${state.brand.includes(b) ? 'checked' : ''}> ${esc(b)}</label>`).join('') || '<span class="muted small">No brands</span>'}
      <h4>Price</h4>
      <div class="price-row"><input type="number" min="0" id="minP" placeholder="Min" value="${esc(state.minPrice)}"><span>–</span><input type="number" min="0" id="maxP" placeholder="Max" value="${esc(state.maxPrice)}"><button class="btn btn-sm" data-act="price">Go</button></div>
      <h4>Customer rating</h4>
      ${radio('rating', '4', '4★ &amp; up', state.rating === '4')}${radio('rating', '3', '3★ &amp; up', state.rating === '3')}${radio('rating', '', 'Any rating', !state.rating)}
      <h4>More</h4>
      <label class="check"><input type="checkbox" data-f="inStock" ${state.inStock ? 'checked' : ''}> In stock only</label>
      <label class="check"><input type="checkbox" data-f="onSale" ${state.onSale ? 'checked' : ''}> On sale</label>
      <p><button class="btn btn-sm btn-block" data-act="clear">Clear all filters</button></p>`;
  }

  function renderPager(pages) {
    const pager = $('#pager');
    if (pages <= 1) return (pager.innerHTML = '');
    let html = `<button class="btn btn-sm" data-page="${state.page - 1}" ${state.page === 1 ? 'disabled' : ''}>‹ Prev</button>`;
    for (let i = 1; i <= pages; i++) {
      if (i === 1 || i === pages || Math.abs(i - state.page) <= 1) html += `<button class="btn btn-sm ${i === state.page ? 'active' : ''}" data-page="${i}">${i}</button>`;
      else if (Math.abs(i - state.page) === 2) html += '<span>…</span>';
    }
    pager.innerHTML = html + `<button class="btn btn-sm" data-page="${state.page + 1}" ${state.page === pages ? 'disabled' : ''}>Next ›</button>`;
  }

  async function load() {
    UI.skeleton(results, 8);
    $('#sortSel').value = state.sort;
    const cat = categories.find((c) => c.slug === state.category);
    $('#resultTitle').textContent = state.q ? `Results for "${state.q}"` : cat ? cat.name : state.onSale ? 'Deals & discounts' : state.new ? 'New releases' : 'All products';
    document.title = $('#resultTitle').textContent + ' | ShopZone';
    try {
      const r = await api(`/products?${toQuery()}&limit=${PAGE_SIZE}`, { auth: false });
      const { total, pages } = r.pagination;
      $('#resultCount').textContent = `(${total} result${total === 1 ? '' : 's'})`;
      if (!r.data.length) {
        results.innerHTML = '<div class="card empty" style="grid-column:1/-1"><h3>No products found</h3><p class="muted">Try different keywords or clear some filters.</p></div>';
      } else {
        UI.renderProducts(results, r.data);
      }
      renderPager(pages);
    } catch (e) {
      results.innerHTML = `<div class="error-box" style="grid-column:1/-1">${esc(e.message)}</div>`;
    }
  }

  function apply(push = true) {
    if (push) history.pushState(null, '', 'products.html' + (toQuery().toString() ? '?' + toQuery() : ''));
    renderSidebar();
    load();
  }

  sidebar.addEventListener('change', (e) => {
    const f = e.target.dataset.f;
    if (!f) return;
    if (f === 'brand') state.brand = $$('[data-f=brand]:checked', sidebar).map((i) => i.value);
    else if (e.target.type === 'checkbox') state[f] = e.target.checked;
    else state[f] = e.target.value;
    state.page = 1;
    apply();
  });

  sidebar.addEventListener('click', (e) => {
    const act = e.target.dataset.act;
    if (act === 'price') {
      state.minPrice = $('#minP').value;
      state.maxPrice = $('#maxP').value;
      state.page = 1;
      apply();
    } else if (act === 'clear') {
      Object.assign(state, { q: '', category: '', brand: [], minPrice: '', maxPrice: '', rating: '', sort: 'newest', page: 1, onSale: false, new: false, featured: false, inStock: false });
      apply();
    }
  });

  $('#sortSel').onchange = (e) => {
    state.sort = e.target.value;
    state.page = 1;
    apply();
  };
  $('#pager').onclick = (e) => {
    const n = parseInt(e.target.dataset.page, 10);
    if (!n || n < 1) return;
    state.page = n;
    apply();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  $('#filterToggle').onclick = () => sidebar.classList.toggle('open');
  window.addEventListener('popstate', () => {
    readUrl();
    apply(false);
  });

  (async function init() {
    readUrl();
    categories = await Categories.load();
    try {
      brands = (await api('/products/brands', { auth: false })).data;
    } catch {
      brands = [];
    }
    apply(false);
  })();
})();
