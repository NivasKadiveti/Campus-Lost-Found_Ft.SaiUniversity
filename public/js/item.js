// public/js/item.js - item details, claim form, owner/admin tools and claim review
import { api, getUser } from './api.js';
import { renderNav, el, badge, formatDate, showAlert, claimCard, reviewClaim } from './ui.js';

renderNav();

const id = new URLSearchParams(location.search).get('id');
const user = getUser();
const alertBox = document.getElementById('item-alert');
const detail = document.getElementById('item-detail');
const ownerActions = document.getElementById('owner-actions');
const reviewArea = document.getElementById('claims-review');
const claimArea = document.getElementById('claim-area');

async function load() {
  alertBox.replaceChildren();
  if (!id) {
    detail.replaceChildren();
    showAlert(alertBox, 'No item selected. Go back to Browse and choose an item.');
    return;
  }
  try {
    const { item } = await api(`/items/${id}`);
    document.title = `${item.title} | Campus Lost & Found`;
    renderDetail(item);

    const isOwner = Boolean(user) && Boolean(item.createdBy) && user.id === item.createdBy._id;
    const isAdmin = Boolean(user) && user.role === 'admin';
    if (isOwner || isAdmin) await renderOwnerTools(item);
    if (!isOwner) await renderClaimArea(item);
  } catch (err) {
    detail.replaceChildren();
    showAlert(alertBox, err.status === 404 ? 'This item could not be found. It may have been removed.' : err.message);
  }
}

function renderDetail(item) {
  const verb = item.listingType === 'lost' ? 'lost' : 'found';
  detail.replaceChildren(
    el('div', { class: 'detail-media' },
      item.imageUrl
        ? el('img', { src: item.imageUrl, alt: `Photo of ${item.title}` })
        : el('div', { class: 'thumb-placeholder large', text: item.category })
    ),
    el('div', { class: 'detail-body' },
      el('div', { class: 'badges' }, badge(item.listingType), badge(item.status), el('span', { class: 'badge', text: item.category })),
      el('h1', { text: item.title }),
      el('p', { class: 'description', text: item.description }),
      el('dl', { class: 'facts' },
        el('dt', { text: `Where it was ${verb}` }), el('dd', { text: item.location }),
        el('dt', { text: `Date ${verb}` }), el('dd', { text: formatDate(item.date) }),
        el('dt', { text: 'Reported by' }), el('dd', { text: item.createdBy ? item.createdBy.name : 'Unknown' }),
        el('dt', { text: 'Reported on' }), el('dd', { text: formatDate(item.createdAt) })
      )
    )
  );
}

async function renderOwnerTools(item) {
  ownerActions.hidden = false;
  ownerActions.replaceChildren(
    el('h2', { text: 'Manage this listing' }),
    el('div', { class: 'row' },
      el('a', { class: 'btn btn-outline btn-sm', href: `/report.html?edit=${item._id}`, text: 'Edit listing' }),
      item.status !== 'resolved' ? el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => markResolved(), text: 'Mark as resolved' }) : null,
      el('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => removeItem(), text: 'Delete listing' })
    )
  );

  const { claims } = await api(`/items/${item._id}/claims`);
  reviewArea.hidden = false;
  reviewArea.replaceChildren(
    el('h2', { text: `Claims on this item (${claims.length})` }),
    claims.length
      ? claims.map((c) => claimCard(c, { reviewable: true, onReview: handleReview, showItem: false }))
      : el('p', { class: 'muted', text: 'No claims yet.' })
  );
}

async function renderClaimArea(item) {
  claimArea.hidden = false;
  claimArea.replaceChildren();
  const isFound = item.listingType === 'found';
  const heading = isFound ? 'Claim this item' : 'I found this item';

  if (item.status === 'resolved') {
    claimArea.append(el('p', { class: 'muted', text: 'This item has been resolved, so new claims are closed.' }));
    return;
  }
  if (!user) {
    const next = encodeURIComponent(location.pathname + location.search);
    claimArea.append(el('h2', { text: heading }), el('p', {}, el('a', { href: `/login.html?next=${next}`, text: 'Log in' }), ' or ', el('a', { href: '/register.html', text: 'create an account' }), ' to send a claim.'));
    return;
  }

  const { claims } = await api('/claims/my');
  const mine = claims.find((c) => c.item && c.item._id === item._id);
  if (mine) {
    claimArea.append(el('h2', { text: 'Your claim' }), claimCard(mine, { showItem: false }));
    return;
  }

  const message = el('textarea', {
    id: 'claim-message', name: 'message', rows: '4', required: true, minlength: '10', maxlength: '1000',
    placeholder: isFound
      ? 'Describe details only the owner would know: colour, marks, contents, where you lost it.'
      : 'Tell the owner where and when you found it, and how you can hand it over.'
  });
  const feedback = el('div', { 'aria-live': 'polite' });
  const submit = el('button', { class: 'btn', type: 'submit', text: 'Send claim' });
  const form = el('form', { class: 'stack' },
    el('div', { class: 'field' }, el('label', { for: 'claim-message', text: isFound ? 'Proof that this is yours' : 'Details about how you found it' }), message),
    feedback,
    submit
  );
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submit.disabled = true;
    try {
      await api(`/items/${item._id}/claims`, { method: 'POST', body: { message: message.value.trim() } });
      await load();
    } catch (err) {
      showAlert(feedback, err.message);
      submit.disabled = false;
    }
  });
  claimArea.append(el('h2', { text: heading }), form);
}

async function handleReview(claim, decision) {
  try {
    if (await reviewClaim(claim, decision)) await load();
  } catch (err) {
    showAlert(alertBox, err.message);
    window.scrollTo({ top: 0 });
  }
}

async function markResolved() {
  if (!window.confirm('Mark this listing as resolved? Pending claims will be closed.')) return;
  try {
    await api(`/items/${id}`, { method: 'PATCH', body: { status: 'resolved' } });
    await load();
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

async function removeItem() {
  if (!window.confirm('Delete this listing and all its claims? This cannot be undone.')) return;
  try {
    await api(`/items/${id}`, { method: 'DELETE' });
    location.href = '/dashboard.html';
  } catch (err) {
    showAlert(alertBox, err.message);
  }
}

load();
