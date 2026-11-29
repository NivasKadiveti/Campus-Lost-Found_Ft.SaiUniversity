// public/js/home.js - home page: shows the 6 most recently reported items
import { api } from './api.js';
import { renderNav, itemCard, showAlert } from './ui.js';

renderNav();

const grid = document.getElementById('recent-items');
const status = document.getElementById('recent-status');

async function loadRecent() {
  status.textContent = 'Loading recent items...';
  try {
    const { items } = await api('/items?limit=6');
    grid.replaceChildren(...items.map(itemCard));
    status.textContent = items.length ? '' : 'No items have been reported yet. Be the first to report one.';
  } catch (err) {
    showAlert(status, `Could not load recent items. ${err.message}`);
  }
}

loadRecent();
