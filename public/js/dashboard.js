// public/js/dashboard.js - the signed-in user's listings, claims and claims received
import { api, getUser } from './api.js';
import { renderNav, requireLogin, el, badge, formatDate, showAlert, claimCard, reviewClaim, setupTabs } from './ui.js';

renderNav();

const alertBox = document.getElementById('dash-alert');
const listingsPanel = document.getElementById('panel-listings');
const claimsPanel = document.getElementById('panel-claims');
const receivedPanel = document.getElementById('panel-received');

async function loadAll() {
  try {
    const [mine, myClaims, received] = await Promise.all([
      api('/items/mine'), api('/claims/my'), api('/claims/received')
    ]);
    renderListings(mine.items);
    renderMyClaims(myClaims.claims);
    renderReceived(received.claims);
  } catch (err) {
    showAlert(alertBox, err.status === 401 ? 'Your session has expired. Please log in again.' : err.message);
  }
}

function setTabLabel(id, label, count) {
  document.getElementById(id).textContent = `${label} (${count})`;
}

function renderListings(items) {
  setTabLabel('tab-listings', 'My listings', items.length);
  if (!items.length) {
    listingsPanel.replaceChildren(el('p', {}, 'You have not reported anything yet. ', el('a', { href: '/report.html', text: 'Report an item' }), '.'));
    return;
  }
  listingsPanel.replaceChildren(...items.map((item) =>
    el('article', { class: 'row-card' },
      el('div', {},
        el('h3', {}, el('a', { href: `/item.html?id=${item._id}`, text: item.title })),
        el('div', { class: 'badges' }, badge(item.listingType), badge(item.status)),
        el('p', { class: 'muted small', text: `${item.location}, ${formatDate(item.date)}` })
      ),
      el('div', { class: 'row' },
        el('a', { class: 'btn btn-outline btn-sm', href: `/report.html?edit=${item._id}`, text: 'Edit' }),
        item.status !== 'resolved' ? el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => resolveItem(item), text: 'Mark resolved' }) : null,
        el('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => deleteItem(item), text: 'Delete' })
      )
    )
  ));
}

function renderMyClaims(claims) {
  setTabLabel('tab-claims', 'My claims', claims.length);
  claimsPanel.replaceChildren(
    ...(claims.length
      ? claims.map((c) => claimCard(c))
      : [el('p', {}, 'You have not sent any claims. ', el('a', { href: '/browse.html', text: 'Browse listings' }), ' to find your item.')])
  );
}

function renderReceived(claims) {
  const pending = claims.filter((c) => c.status === 'pending').length;
  setTabLabel('tab-received', 'Claims on my items', pending ? `${pending} pending` : claims.length);
  receivedPanel.replaceChildren(
    ...(claims.length
      ? claims.map((c) => claimCard(c, { reviewable: true, onReview: handleReview }))
      : [el('p', { class: 'muted', text: 'Nobody has claimed your items yet.' })])
  );
}

async function handleReview(claim, decision) {
  try {
    if (await reviewClaim(claim, decision)) {
      showAlert(alertBox, `Claim ${decision}.`, 'success');
      await loadAll();
    }
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function resolveItem(item) {
  if (!window.confirm(`Mark "${item.title}" as resolved?`)) return;
  try {
    await api(`/items/${item._id}`, { method: 'PATCH', body: { status: 'resolved' } });
    await loadAll();
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function deleteItem(item) {
  if (!window.confirm(`Delete "${item.title}" and its claims? This cannot be undone.`)) return;
  try {
    await api(`/items/${item._id}`, { method: 'DELETE' });
    await loadAll();
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

if (requireLogin()) {
  document.getElementById('welcome').textContent = `Hello, ${getUser().name}`;
  setupTabs();
  loadAll();
}
