(async function () {
  if (!requireLogin()) return;
  let addresses = [], editingId = null;

  function fillProfile(u) {
    const f = $('#profileForm');
    f.name.value = u.name || '';
    f.email.value = u.email || '';
    f.phone.value = u.phone || '';
  }
  try {
    const r = await api('/auth/me');
    Auth.setUser(r.user);
    fillProfile(r.user);
  } catch (e) {
    toast(e.message, 'error');
  }

  $('#profileForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    setLoading(btn, true);
    showFormError($('#profileErr'), '');
    try {
      const r = await api('/users/me', { method: 'PATCH', body: formToObject(e.target) });
      Auth.setUser(r.user);
      UI.renderHeader();
      UI.fillCategories(await Categories.load());
      CartStore.refreshBadge();
      toast('Profile updated', 'success');
    } catch (err) {
      showFormError($('#profileErr'), err.message);
    }
    setLoading(btn, false);
  });

  $('#passwordForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const btn = e.target.querySelector('button');
    setLoading(btn, true);
    showFormError($('#passwordErr'), '');
    try {
      await api('/users/me/password', { method: 'PATCH', body: formToObject(e.target) });
      e.target.reset();
      toast('Password updated', 'success');
    } catch (err) {
      showFormError($('#passwordErr'), err.message);
    }
    setLoading(btn, false);
  });

  function renderAddresses() {
    $('#addrList').innerHTML = addresses.length
      ? addresses.map((a) => `<div class="addr"><b>${esc(a.label || 'Address')}</b> ${a.isDefault ? '<span class="badge">Default</span>' : ''}<br>${esc(a.fullName)} · ${esc(a.phone)}<br>${esc(a.street)}, ${esc(a.city)}${a.state ? ', ' + esc(a.state) : ''} ${esc(a.postalCode || '')}, ${esc(a.country)}<br>
          <button class="link-btn" data-edit="${a._id}">Edit</button> · <button class="link-btn" data-del="${a._id}">Delete</button></div>`).join('')
      : '<p class="muted">You have no saved addresses.</p>';
  }

  async function loadAddresses() {
    try {
      addresses = (await api('/users/me/addresses')).data;
    } catch (e) {
      toast(e.message, 'error');
    }
    renderAddresses();
  }

  function openForm(a) {
    editingId = a ? a._id : null;
    $('#addrTitle').textContent = a ? 'Edit address' : 'New address';
    $('#addrFields').innerHTML = addressFormHtml(a || {});
    showFormError($('#addrErr'), '');
    $('#addrForm').hidden = false;
    $('#addrForm').scrollIntoView({ behavior: 'smooth', block: 'center' });
  }

  $('#addAddrBtn').onclick = () => openForm(null);
  $('#cancelAddr').onclick = () => ($('#addrForm').hidden = true);

  $('#addrList').addEventListener('click', async (e) => {
    const ed = e.target.dataset.edit, del = e.target.dataset.del;
    if (ed) openForm(addresses.find((a) => a._id === ed));
    if (del && confirm('Delete this address?')) {
      try {
        await api('/users/me/addresses/' + del, { method: 'DELETE' });
        await loadAddresses();
        toast('Address deleted', 'success');
      } catch (err) {
        toast(err.message, 'error');
      }
    }
  });

  $('#addrForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api(editingId ? '/users/me/addresses/' + editingId : '/users/me/addresses', { method: editingId ? 'PUT' : 'POST', body: formToObject(e.target) });
      $('#addrForm').hidden = true;
      await loadAddresses();
      toast('Address saved', 'success');
    } catch (err) {
      showFormError($('#addrErr'), err.message);
    }
  });

  loadAddresses();
})();
