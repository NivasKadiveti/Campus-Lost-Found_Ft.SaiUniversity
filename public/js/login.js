// public/js/login.js
import { api, saveSession } from './api.js';
import { renderNav, showAlert, safeNext } from './ui.js';

renderNav();

const form = document.getElementById('login-form');
const feedback = document.getElementById('form-alert');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  feedback.replaceChildren();
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = await api('/auth/login', {
      method: 'POST',
      body: { email: form.elements.email.value, password: form.elements.password.value }
    });
    saveSession(data.token, data.user);
    const fallback = data.user.role === 'admin' ? '/admin.html' : '/dashboard.html';
    location.href = safeNext(new URLSearchParams(location.search).get('next'), fallback);
  } catch (err) {
    showAlert(feedback, err.message);
    button.disabled = false;
  }
});
