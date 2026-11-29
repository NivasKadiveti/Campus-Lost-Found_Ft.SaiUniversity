// public/js/report.js - create a listing (POST) or edit one (PATCH when the URL has ?edit=<id>)
import { api, getConfig, getUser } from './api.js';
import { renderNav, requireLogin, showAlert, locationControl, todayISO, el } from './ui.js';

renderNav();

const form = document.getElementById('report-form');
const feedback = document.getElementById('form-alert');
const submitBtn = document.getElementById('submit-btn');
const editId = new URLSearchParams(location.search).get('edit');
const MAX_IMAGE_BYTES = 2 * 1024 * 1024;
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];

async function main() {
  if (!requireLogin()) return;

  let config;
  try {
    config = await getConfig();
  } catch {
    config = { customFeature: 'date-sorting', categories: [], buildings: [] };
  }
  config.categories.forEach((c) => form.elements.category.append(el('option', { value: c, text: c })));
  document.getElementById('location-field').append(locationControl(config, { required: true }));

  form.elements.date.max = todayISO();
  if (!editId) form.elements.date.value = todayISO();

  // Custom feature: duplicate-item alert
  if (config.customFeature === 'duplicate-alert') setupDuplicateAlert();

  if (editId) await enterEditMode();
  form.addEventListener('submit', onSubmit);
}

async function enterEditMode() {
  document.getElementById('page-title').textContent = 'Edit your listing';
  document.title = 'Edit listing | Campus Lost & Found';
  submitBtn.textContent = 'Save changes';
  document.getElementById('image-field').hidden = true;
  try {
    const { item } = await api(`/items/${editId}`);
    const user = getUser();
    if (user.id !== item.createdBy._id && user.role !== 'admin') {
      throw new Error('You can only edit your own listings.');
    }
    form.elements.listingType.value = item.listingType;
    form.elements.title.value = item.title;
    form.elements.category.value = item.category;
    form.elements.description.value = item.description;
    form.elements.location.value = item.location;
    form.elements.date.value = item.date.slice(0, 10);
  } catch (err) {
    form.hidden = true;
    showAlert(feedback, err.message);
  }
}

async function onSubmit(e) {
  e.preventDefault();
  feedback.replaceChildren();

  const file = form.elements.image.files[0];
  if (file && !editId) {
    if (!IMAGE_TYPES.includes(file.type)) {
      showAlert(feedback, 'The photo must be a JPG, PNG or WebP image.');
      return;
    }
    if (file.size > MAX_IMAGE_BYTES) {
      showAlert(feedback, 'The photo is larger than 2 MB. Choose a smaller image.');
      return;
    }
  }

  submitBtn.disabled = true;
  try {
    let data;
    if (editId) {
      const fields = ['listingType', 'title', 'category', 'description', 'location', 'date'];
      const body = Object.fromEntries(fields.map((name) => [name, form.elements[name].value.trim()]));
      data = await api(`/items/${editId}`, { method: 'PATCH', body });
    } else {
      const formData = new FormData(form);
      if (!file) formData.delete('image');
      data = await api('/items', { method: 'POST', formData });
    }
    location.href = `/item.html?id=${data.item._id}`;
  } catch (err) {
    showAlert(feedback, err.message);
    submitBtn.disabled = false;
  }
}

function setupDuplicateAlert() {
  const box = document.getElementById('duplicate-box');
  let timer;

  const check = async () => {
    const category = form.elements.category.value;
    const location = form.elements.location.value.trim();
    if (!category || location.length < 2) {
      box.replaceChildren();
      return;
    }
    try {
      const { items } = await api(`/items/similar?${new URLSearchParams({ category, location })}`);
      const others = items.filter((i) => i._id !== editId);
      if (!others.length) {
        box.replaceChildren();
        return;
      }
      box.replaceChildren(
        el('div', { class: 'alert alert-warn', role: 'status' },
          el('strong', { text: 'Similar listings already exist.' }),
          ' Check them before you post a new one:',
          el('ul', {}, others.map((i) =>
            el('li', {}, el('a', { href: `/item.html?id=${i._id}`, target: '_blank', rel: 'noopener', text: `${i.title} (${i.listingType}, ${i.location})` }))
          ))
        )
      );
    } catch {
      box.replaceChildren();
    }
  };

  const schedule = () => {
    clearTimeout(timer);
    timer = setTimeout(check, 400);
  };
  form.elements.category.addEventListener('change', schedule);
  form.elements.location.addEventListener('input', schedule);
}

main();
