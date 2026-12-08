(function () {
  let SLIDES = [
    { cls: 's1', title: 'Big deals on top electronics', text: 'Headphones, smart watches, cameras and more at unbeatable prices.', link: 'products.html?onSale=true', cta: 'Shop deals' },
    { cls: 's2', title: 'New season, new style', text: 'Fresh arrivals in fashion, home and outdoor gear.', link: 'products.html?new=true', cta: 'See what\'s new' },
    { cls: 's3', title: 'Free shipping over $50', text: 'Stock up on your favorites and ship for free.', link: 'products.html?sort=popular', cta: 'Shop best sellers' }
  ];

  function initHero() {
    const hero = $('#hero');
    hero.innerHTML =
      SLIDES.map((s, i) => `<div class="slide ${s.cls} ${i === 0 ? 'active' : ''}"><h2>${esc(s.title)}</h2><p>${esc(s.text)}</p><a class="btn btn-primary" href="${s.link}">${esc(s.cta)}</a></div>`).join('') +
      '<button class="hero-btn prev" aria-label="Previous">‹</button><button class="hero-btn next" aria-label="Next">›</button><div class="dots">' +
      SLIDES.map((_, i) => `<button data-i="${i}" aria-label="Slide ${i + 1}" class="${i === 0 ? 'active' : ''}"></button>`).join('') +
      '</div>';
    const slides = $$('.slide', hero), dots = $$('.dots button', hero);
    let cur = 0, timer;
    const go = (n) => {
      cur = (n + slides.length) % slides.length;
      slides.forEach((s, i) => s.classList.toggle('active', i === cur));
      dots.forEach((d, i) => d.classList.toggle('active', i === cur));
    };
    const start = () => (timer = setInterval(() => go(cur + 1), 5000));
    $('.prev', hero).onclick = () => { go(cur - 1); clearInterval(timer); start(); };
    $('.next', hero).onclick = () => { go(cur + 1); clearInterval(timer); start(); };
    dots.forEach((d) => (d.onclick = () => { go(+d.dataset.i); clearInterval(timer); start(); }));
    start();
  }

  async function fillRow(sel, query) {
    const el = $(sel);
    UI.skeleton(el, 5);
    try {
      const r = await api('/products?' + query, { auth: false });
      if (!r.data.length) return el.closest('section').remove();
      UI.renderProducts(el, r.data);
    } catch (e) {
      el.innerHTML = `<div class="error-box">${esc(e.message)}</div>`;
    }
  }

  async function categorySections(cats) {
    const host = $('#categorySections');
    for (const c of cats.slice(0, 3)) {
      const sec = document.createElement('section');
      sec.className = 'block';
      sec.innerHTML = `<div class="block-head"><h2>Shop ${esc(c.name)}</h2><a href="products.html?category=${encodeURIComponent(c.slug)}">See all</a></div><div class="scroller"></div>`;
      host.appendChild(sec);
      const row = $('.scroller', sec);
      UI.skeleton(row, 4);
      try {
        const r = await api(`/products?category=${encodeURIComponent(c.slug)}&sort=popular&limit=8`, { auth: false });
        if (r.data.length) UI.renderProducts(row, r.data);
        else sec.remove();
      } catch (e) {
        row.innerHTML = `<div class="error-box">${esc(e.message)}</div>`;
      }
    }
  }

  async function init() {
    let sections = {};
    try {
      const c = (await api('/content/home', { auth: false })).data;
      if (c.slides && c.slides.length) SLIDES = c.slides;
      sections = c.sections || {};
    } catch {
      /* fall back to the built-in slides and show every section */
    }
    const on = (k) => sections[k] !== false;
    const drop = (sel) => { const el = $(sel); if (el) el.closest('section').remove(); };

    initHero();
    const cats = await Categories.load();
    if (on('categories')) {
      $('#catTiles').innerHTML = cats.length
        ? cats.map((c) => `<a class="tile" href="products.html?category=${encodeURIComponent(c.slug)}"><img loading="lazy" src="${esc(c.image || PLACEHOLDER_IMG)}" alt=""><span>${esc(c.name)}</span></a>`).join('')
        : '<p class="muted">No categories yet.</p>';
    } else drop('#catTiles');

    [['bestSellers', '#bestSellers', 'sort=popular&limit=10'], ['deals', '#deals', 'onSale=true&limit=10'], ['newArrivals', '#newArrivals', 'new=true&sort=newest&limit=10'], ['recommended', '#recommended', 'featured=true&limit=10'], ['trending', '#trending', 'sort=rating&limit=10']]
      .forEach(([key, sel, q]) => (on(key) ? fillRow(sel, q) : drop(sel)));

    if (on('categoryRows')) categorySections(cats);

    if (on('brands')) {
      try {
        const b = await api('/products/brands', { auth: false });
        $('#brands').innerHTML = b.data.map((n) => `<a class="chip" href="products.html?brand=${encodeURIComponent(n)}">${esc(n)}</a>`).join('') || '<span class="muted">No brands yet.</span>';
      } catch {
        $('#brands').innerHTML = '';
      }
    } else drop('#brands');
  }

  init();
})();
