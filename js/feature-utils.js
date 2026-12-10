export const $ = (selector, root = document) => root.querySelector(selector);
export const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
export const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, ch => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
export const makeId = (prefix = 'fa') => `${prefix}-${globalThis.crypto?.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`}`;
export const currentPage = () => location.pathname.split('/').pop() || 'index.html';
export function featureRoot() {
  const wrap = $('.page-wrap');
  if (!wrap) return null;
  let root = $('#featureRoot', wrap);
  if (!root) {
    root = document.createElement('div');
    root.id = 'featureRoot';
    root.className = 'feature-root';
    wrap.append(root);
  }
  return root;
}
export function replaceFeature(title, body) {
  const wrap = $('.page-wrap');
  if (!wrap) return null;
  const heading = $('.page-heading', wrap);
  wrap.querySelectorAll(':scope > :not(.page-heading)').forEach(node => node.remove());
  const root = document.createElement('div');
  root.id = 'featureRoot';
  root.className = 'feature-root';
  root.innerHTML = body;
  wrap.append(root);
  return root;
}
export function showStatus(node, message, kind = 'info') {
  if (!node) return;
  node.textContent = message;
  node.dataset.kind = kind;
  node.setAttribute('role', 'status');
}
export function getLocalJSON(key, fallback) {
  try { const value = JSON.parse(localStorage.getItem(key)); return value ?? fallback; }
  catch { return fallback; }
}
export function setLocalJSON(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
export async function requestJSON(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { 'Content-Type': 'application/json', ...(options.headers || {}) } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || `অনুরোধ ব্যর্থ হয়েছে (${response.status})`);
  return data;
}
