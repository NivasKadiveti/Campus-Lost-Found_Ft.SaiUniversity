// public/js/browse.js - keyword search, filters, sorting and pagination
import { api, getConfig } from './api.js';
import { renderNav, itemCard, showAlert, locationControl, el } from './ui.js';

renderNav();

const form = document.getElementById('filter-form');
const results = document.getElementById('results');
const summary = document.getElementById('summary');
const pager = document.getElementById('pager');
const FIELDS = ['q', 'category', 'location', 'type', 'sort'];

async function init() {
  let config;
  try {
    config = await getConfig();
  } catch {
    config = { customFeature: 'date-sorting', categories: [], buildings: [] };
  }
  config.categories.forEach((c) => form.elements.category.append(el('option', { value: c, text: c })));
  document.getElementById('location-field').append(locationControl(config));
  // Sorting controls only appear when the date-sorting feature is switched on
  document.getElementById('sort-field').hidden = config.customFeature !== 'date-sorting';

  const params = new URLSearchParams(location.search);
  fillForm(params);
  await search(params);
}

function fillForm(params) {
  for (const name of FIELDS) {
    const field = form.elements[name];
    if (field && params.has(name)) field.value = params.get(name);
  }
}

function formParams() {
  const params = new URLSearchParams();
  for (const name of FIELDS) {
    const field = form.elements[name];
    const value = field ? field.value.trim() : '';
    if (value) params.set(name, value);
  }
  return params;
}

// Updates the address bar (so results can be bookmarked/shared) and runs the search
function go(params) {
  history.pushState(null, '', params.toString() ? `?${params}` : location.pathname);
  search(params);
}

async function search(params) {
  results.setAttribute('aria-busy', 'true');
  summary.textContent = 'Searching...';
  try {
    const query = new URLSearchParams(params);
    query.set('limit', '12');
    const data = await api(`/items?${query}`);
    results.replaceChildren(...data.items.map(itemCard));
    summary.textContent = data.total === 0
      ? 'No items match your search. Try fewer filters or a different keyword.'
      : `${data.total} item${data.total === 1 ? '' : 's'} found.`;
    renderPager(data, params);
  } catch (err) {
    results.replaceChildren();
    pager.replaceChildren();
    showAlert(summary, `Search failed. ${err.message}`);
  } finally {
    results.removeAttribute('aria-busy');
  }
}

function renderPager(data, params) {
  pager.replaceChildren();
  if (data.pages <= 1) return;
  const goToPage = (n) => {
    const next = new URLSearchParams(params);
    if (n > 1) next.set('page', String(n));
    else next.delete('page');
    go(next);
    window.scrollTo({ top: 0 });
  };
  pager.append(
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', disabled: data.page <= 1, onclick: () => goToPage(data.page - 1), text: 'Previous' }),
    el('span', { class: 'muted', text: `Page ${data.page} of ${data.pages}` }),
    el('button', { class: 'btn btn-outline btn-sm', type: 'button', disabled: data.page >= data.pages, onclick: () => goToPage(data.page + 1), text: 'Next' })
  );
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  go(formParams());
});
form.addEventListener('reset', () => setTimeout(() => go(new URLSearchParams()), 0));
window.addEventListener('popstate', () => {
  const params = new URLSearchParams(location.search);
  form.reset();
  fillForm(params);
  search(params);
});

init();
