// Host script for wedding admin
const byId = id => document.getElementById(id);
const inviteForm = byId('invite-form');
const output = byId('res-url') || byId('final-url');
const result = byId('invite-result-box') || byId('saved-link');
const statusLine = byId('form-alert') || byId('host-status');

async function hostRequest(path, options = {}) {
  const response = await fetch('/api/' + path, {
    ...options,
    headers: { 'Content-Type': 'application/json' }
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Error(error.error || 'The wedding service is unavailable.');
  }
  return response;
}
