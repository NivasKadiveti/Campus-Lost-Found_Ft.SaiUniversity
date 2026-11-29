// public/js/admin.js - admin dashboard (the server also enforces admin-only access on every API call)
import { api, getUser } from './api.js';
import { renderNav, requireLogin, el, badge, LABELS, formatDate, showAlert, claimCard, reviewClaim, setupTabs } from './ui.js';

renderNav();

const alertBox = document.getElementById('admin-alert');
const statsBox = document.getElementById('stats');
const itemsPanel = document.getElementById('panel-items');
const claimsList = document.getElementById('claims-list');
const claimFilter = document.getElementById('claim-filter');

async function loadStats() {
  const { stats } = await api('/admin/stats');
  const cards = [
    ['Registered users', stats.users],
    ['Total listings', stats.items.total],
    ['Lost reports', stats.items.lost],
    ['Found reports', stats.items.found],
    ['Open items', stats.items.open],
    ['Claim pending', stats.items.claimPending],
    ['Resolved items', stats.items.resolved],
    ['Pending claims', stats.claims.pending]
  ];
  statsBox.replaceChildren(...cards.map(([label, value]) => el('div', { class: 'stat' }, el('strong', { text: String(value) }), el('span', { text: label }))));
}

async function loadItems() {
  const { items, total } = await api('/items?limit=100');
  const header = el('tr', {}, ['Item', 'Type', 'Category', 'Status', 'Reported by', 'Date', 'Actions'].map((h) => el('th', { scope: 'col', text: h })));
  const rows = items.map((item) => {
    const select = el('select', { 'aria-label': `Status for ${item.title}` },
      ['open', 'claim_pending', 'resolved'].map((s) => el('option', { value: s, text: LABELS[s], selected: s === item.status }))
    );
    select.addEventListener('change', async () => {
      try {
        await api(`/items/${item._id}`, { method: 'PATCH', body: { status: select.value } });
        showAlert(alertBox, `Status of "${item.title}" updated.`, 'success');
        await Promise.all([loadStats(), loadClaims()]);
      } catch (err) {
        showAlert(alertBox, err.message);
        await loadItems();
      }
    });
    return el('tr', {},
      el('td', {}, el('a', { href: `/item.html?id=${item._id}`, text: item.title })),
      el('td', {}, badge(item.listingType)),
      el('td', { text: item.category }),
      el('td', {}, select),
      el('td', { text: item.createdBy ? item.createdBy.name : 'Unknown' }),
      el('td', { text: formatDate(item.date) }),
      el('td', {}, el('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => deleteItem(item), text: 'Delete' }))
    );
  });
  itemsPanel.replaceChildren(
    el('p', { class: 'muted', text: total > 100 ? `Showing the latest 100 of ${total} listings.` : `${total} listings.` }),
    el('div', { class: 'table-wrap' }, el('table', {}, el('thead', {}, header), el('tbody', {}, rows)))
  );
}

async function loadClaims() {
  const query = claimFilter.value ? `?status=${encodeURIComponent(claimFilter.value)}` : '';
  const { claims } = await api(`/admin/claims${query}`);
  claimsList.replaceChildren(
    ...(claims.length ? claims.map((c) => claimCard(c, { reviewable: true, onReview: handleReview })) : [el('p', { class: 'muted', text: 'No claims match this filter.' })])
  );
}

async function handleReview(claim, decision) {
  try {
    if (await reviewClaim(claim, decision)) {
      showAlert(alertBox, `Claim ${decision}.`, 'success');
      await Promise.all([loadStats(), loadItems(), loadClaims()]);
    }
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function deleteItem(item) {
  if (!window.confirm(`Delete "${item.title}" and all its claims?`)) return;
  try {
    await api(`/items/${item._id}`, { method: 'DELETE' });
    await Promise.all([loadStats(), loadItems(), loadClaims()]);
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function init() {
  if (!requireLogin()) return;
  if (getUser().role !== 'admin') {
    document.querySelector('main').replaceChildren(el('h1', { text: 'Admin area' }), el('div', { class: 'alert alert-error', role: 'alert', text: 'This page is only for administrators. Your account does not have access.' }));
    return;
  }
  setupTabs();
  claimFilter.addEventListener('change', loadClaims);
  try {
    await Promise.all([loadStats(), loadItems(), loadClaims()]);
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

init();
