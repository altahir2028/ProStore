(async function () {
  if (!requireLogin()) return;
  const grid = $('#wishGrid');
  let items = [];

  function render() {
    if (!items.length) {
      grid.style.display = 'block';
      grid.innerHTML = '<div class="card empty"><h2>Your wishlist is empty</h2><p class="muted">Tap the heart on any product to save it here.</p><a class="btn btn-primary" href="products.html">Browse products</a></div>';
      return;
    }
    grid.style.display = '';
    grid.innerHTML = items
      .map((p) => productCard(p, { wish: false, cart: false, extra: `<button class="btn btn-primary btn-sm btn-block" data-move="${p._id}" ${p.stock < 1 ? 'disabled' : ''}>Move to cart</button><button class="btn btn-sm btn-block" data-unwish="${p._id}">Remove</button>` }))
      .join('');
  }

  UI.skeleton(grid, 4);
  try {
    items = (await api('/wishlist')).data;
    Wishlist.ids = new Set(items.map((p) => p._id));
  } catch (e) {
    grid.style.display = 'block';
    grid.innerHTML = `<div class="error-box">${esc(e.message)}</div>`;
    return;
  }
  render();

  grid.addEventListener('click', async (e) => {
    const move = e.target.dataset.move, rm = e.target.dataset.unwish;
    const id = move || rm;
    if (!id) return;
    setLoading(e.target, true);
    try {
      if (move) await CartStore.add(ProductCache[id], 1);
      await api('/wishlist/' + id, { method: 'DELETE' });
      Wishlist.ids.delete(id);
      items = items.filter((p) => p._id !== id);
      toast(move ? 'Moved to cart' : 'Removed from wishlist', 'success');
      render();
    } catch (err) {
      toast(err.message, 'error');
      setLoading(e.target, false);
    }
  });
})();
