// public/js/register.js
import { api, saveSession } from './api.js';
import { renderNav, showAlert } from './ui.js';

renderNav();

const form = document.getElementById('register-form');
const feedback = document.getElementById('form-alert');

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  feedback.replaceChildren();

  if (form.elements.password.value !== form.elements.confirm.value) {
    showAlert(feedback, 'The two passwords do not match. Type the same password in both boxes.');
    return;
  }

  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  try {
    const data = await api('/auth/register', {
      method: 'POST',
      body: {
        name: form.elements.name.value,
        email: form.elements.email.value,
        password: form.elements.password.value
      }
    });
    saveSession(data.token, data.user);
    location.href = '/dashboard.html';
  } catch (err) {
    showAlert(feedback, err.message);
    button.disabled = false;
  }
});
