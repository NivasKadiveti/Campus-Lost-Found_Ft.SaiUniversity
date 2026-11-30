// public/js/ui.js - shared helpers: safe DOM building, navigation, cards, tabs
// Everything is built with textContent (never innerHTML) so user-entered text cannot inject HTML/JS (XSS).
import { api, getUser, clearSession } from './api.js';

export function el(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (value === null || value === undefined || value === false) continue;
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else node.setAttribute(key, value === true ? '' : value);
  }
  for (const child of children.flat()) {
    if (child === null || child === undefined || child === false) continue;
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

export const LABELS = {
  open: 'Open', claim_pending: 'Claim pending', resolved: 'Resolved',
  pending: 'Pending', approved: 'Approved', rejected: 'Rejected', lost: 'Lost', found: 'Found'
};

export const badge = (key) => el('span', { class: `badge badge-${key}`, text: LABELS[key] || key });

export function formatDate(value) {
  return new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

export function todayISO() {
  const d = new Date();
  d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
  return d.toISOString().slice(0, 10);
}

export function showAlert(container, message, type = 'error') {
  container.replaceChildren(el('div', { class: `alert alert-${type}`, role: type === 'error' ? 'alert' : 'status', text: message }));
}

// ---------- navigation ----------
async function logout() {
  try {
    await api('/auth/logout', { method: 'POST' });
  } catch {
    /* token may already be invalid - we still log out locally */
  }
  clearSession();
  location.href = '/index.html';
}

export function renderNav() {
  const nav = document.getElementById('site-nav');
  if (!nav) return;
  const user = getUser();
  const here = location.pathname === '/' ? '/index.html' : location.pathname;

  const links = [['/index.html', 'Home'], ['/browse.html', 'Browse'], ['/report.html', 'Report an item']];
  if (user) links.push(['/dashboard.html', 'My dashboard']);
  if (user && user.role === 'admin') links.push(['/admin.html', 'Admin']);

  const list = el('ul', { class: 'nav-links', id: 'nav-links' },
    links.map(([href, label]) => el('li', {}, el('a', { href, text: label, 'aria-current': href === here ? 'page' : null }))),
    user
      ? el('li', {}, el('button', { class: 'btn btn-outline btn-sm', type: 'button', onclick: logout, text: `Log out (${user.name.split(' ')[0]})` }))
      : [
          el('li', {}, el('a', { href: '/login.html', text: 'Log in', 'aria-current': here === '/login.html' ? 'page' : null })),
          el('li', {}, el('a', { class: 'btn btn-primary btn-sm', href: '/register.html', text: 'Sign up' }))
        ]
  );

  const toggle = el('button', { class: 'nav-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'nav-links', text: 'Menu' });
  toggle.addEventListener('click', () => {
    const open = list.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  const brand = el('a', { class: 'brand', href: '/index.html' },
    el('img', { src: '/Images/logo.png', alt: '', width: '36', height: '36' }),
    el('span', { text: 'Campus Lost & Found' })
  );
  nav.replaceChildren(brand, toggle, list);
}

// Sends visitors to the login page when a page needs an account
export function requireLogin() {
  if (getUser()) return true;
  location.href = `/login.html?next=${encodeURIComponent(location.pathname + location.search)}`;
  return false;
}

// Only allow redirects to paths on this same site (prevents open-redirect abuse)
export function safeNext(value, fallback = '/dashboard.html') {
  return value && value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\') ? value : fallback;
}

// ---------- cards ----------
export function itemCard(item) {
  const media = item.imageUrl
    ? el('img', { src: item.imageUrl, alt: `Photo of ${item.title}`, loading: 'lazy' })
    : el('div', { class: 'thumb-placeholder', text: item.category });

  return el('article', { class: 'card', 'data-type': item.listingType },
    media,
    el('div', { class: 'card-body' },
      el('div', { class: 'badges' }, badge(item.listingType), badge(item.status)),
      el('h3', {}, el('a', { href: `/item.html?id=${item._id}`, text: item.title })),
      el('div', { class: 'card-meta' },
        el('span', { text: item.location }),
        el('span', { text: formatDate(item.date) })
      )
    )
  );
}

export function claimCard(claim, { reviewable = false, onReview, showItem = true } = {}) {
  const item = claim.item && typeof claim.item === 'object' ? claim.item : null;
  const claimant = claim.claimant && typeof claim.claimant === 'object' ? claim.claimant : null;

  const card = el('article', { class: 'claim' },
    el('div', { class: 'claim-head' },
      showItem ? (item ? el('a', { href: `/item.html?id=${item._id}`, text: item.title }) : el('span', { text: 'Item no longer available' })) : el('span', { text: 'Claim' }),
      badge(claim.status)
    ),
    claimant ? el('p', { class: 'muted small', text: `From ${claimant.name} (${claimant.email})` }) : null,
    el('p', { text: claim.message }),
    el('p', { class: 'muted small', text: `Submitted ${formatDate(claim.createdAt)}` })
  );

  if (reviewable && claim.status === 'pending') {
    card.append(
      el('div', { class: 'row' },
        el('button', { class: 'btn btn-primary btn-sm', type: 'button', onclick: () => onReview(claim, 'approved'), text: 'Approve claim' }),
        el('button', { class: 'btn btn-danger btn-sm', type: 'button', onclick: () => onReview(claim, 'rejected'), text: 'Reject claim' })
      )
    );
  }
  return card;
}

// Asks for confirmation, then approves/rejects. Returns true if the review was sent.
export async function reviewClaim(claim, decision) {
  const verb = decision === 'approved' ? 'approve' : 'reject';
  if (!window.confirm(`Are you sure you want to ${verb} this claim?`)) return false;
  await api(`/claims/${claim._id}/review`, { method: 'PATCH', body: { status: decision } });
  return true;
}

// ---------- LOCATION DROPDOWN (this is the part that changed) ----------
// Normally the location is a free-text box.
// When CUSTOM_FEATURE=building-filter it becomes a dropdown built from config.locationGroups
// (AB1, AB2, Other locations). Each group is an <optgroup> heading with its places underneath.
export function locationControl(config, { id = 'location', required = false } = {}) {
  if (config.customFeature === 'building-filter') {
    return el('select', { id, name: 'location', required },
      el('option', { value: '', text: required ? 'Select a location' : 'Any location' }),
      Object.entries(config.locationGroups).map(([group, places]) =>
        el('optgroup', { label: group },
          places.map((place) => {
            // "AB1 - Library" and "AB2 - Library" are saved as two different locations
            const value = group === 'Other locations' ? place : `${group} - ${place}`;
            return el('option', { value, text: place });
          })
        )
      )
    );
  }
  return el('input', {
    id, name: 'location', type: 'text', required, maxlength: '100', minlength: required ? '2' : null,
    autocomplete: 'off', placeholder: 'For example: Central Library, second floor'
  });
}

// Tabs: <button data-tab="panel-id"> shows <section id="panel-id">
export function setupTabs() {
  const buttons = [...document.querySelectorAll('[data-tab]')];
  const show = (name) => {
    for (const button of buttons) {
      const active = button.dataset.tab === name;
      button.setAttribute('aria-selected', String(active));
      document.getElementById(button.dataset.tab).hidden = !active;
    }
  };
  buttons.forEach((button) => button.addEventListener('click', () => show(button.dataset.tab)));
  show(buttons[0].dataset.tab);
}