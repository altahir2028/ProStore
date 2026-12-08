(function () {
  const loginForm = $('#loginForm'), regForm = $('#registerForm');
  const err = $('#formError');

  function nextUrl() {
    const n = param('next');
    return n && /^\/?[\w\-./?=&%]+$/.test(n) && !n.startsWith('//') ? n : 'index.html';
  }

  // Keep the "next" target when switching between login and register.
  const next = param('next');
  if (next) {
    const toReg = $('#toRegister'), toLogin = $('#toLogin');
    if (toReg) toReg.href = 'register.html?next=' + encodeURIComponent(next);
    if (toLogin) toLogin.href = 'login.html?next=' + encodeURIComponent(next);
  }

  if (Auth.isLoggedIn()) {
    location.replace(nextUrl());
    return;
  }

  async function finish(r) {
    Auth.set(r.token, r.user);
    await CartStore.mergeGuest();
    location.href = nextUrl();
  }

  async function submit(form, path, body) {
    const btn = form.querySelector('button[type=submit]');
    showFormError(err, '');
    setLoading(btn, true);
    try {
      await finish(await api(path, { method: 'POST', body, auth: false }));
    } catch (e) {
      showFormError(err, e.message);
      setLoading(btn, false);
    }
  }

  if (loginForm) {
    loginForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = formToObject(loginForm);
      if (!f.email || !f.password) return showFormError(err, 'Enter your email and password');
      submit(loginForm, '/auth/login', { email: f.email, password: f.password });
    });
  }

  if (regForm) {
    regForm.addEventListener('submit', (e) => {
      e.preventDefault();
      const f = formToObject(regForm);
      if (!f.name) return showFormError(err, 'Enter your name');
      if (!/^\S+@\S+\.\S+$/.test(f.email)) return showFormError(err, 'Enter a valid email address');
      if (!/^(?=.*[A-Za-z])(?=.*\d).{8,}$/.test(f.password)) return showFormError(err, 'Password must be at least 8 characters and include a letter and a number');
      if (f.password !== f.confirm) return showFormError(err, 'Passwords do not match');
      submit(regForm, '/auth/register', { name: f.name, email: f.email, password: f.password });
    });
  }
})();
