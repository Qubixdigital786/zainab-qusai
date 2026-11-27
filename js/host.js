const byId = id => document.getElementById(id);
const inviteForm = byId('invite-form');
const output = byId('final-url');
const result = byId('saved-link');
const statusLine = byId('host-status');

async function hostRequest(path, options = {}) {
  if (location.protocol === 'file:') throw Error('Open the hosted admin page to save invitations and send WhatsApp messages.');
  const response = await fetch('/api/host/' + path, {
    ...options,
    headers: {'Authorization': 'Bearer ' + byId('host-key').value, 'Content-Type': 'application/json'}
  });
  if (!response.ok) {
    const error = await response.json().catch(() => ({}));
    throw Error(error.error || 'The wedding service is unavailable.');
  }
  return response;
}

function preview() {
  const url = new URL('index.html', location.href);
  url.search = new URLSearchParams({to: byId('guest-name').value, g: byId('gents-count').value, l: byId('ladies-count').value});
  byId('test-link').href = url.href;
  result.hidden = true;
}
inviteForm.addEventListener('input', preview);
preview();

inviteForm.addEventListener('submit', async event => {
  event.preventDefault();
  const button = byId('create-invite');
  button.disabled = true;
  statusLine.textContent = 'Saving invitation…';
  try {
    const data = {name: byId('guest-name').value, phone: byId('guest-phone').value,
                  gents: Number(byId('gents-count').value), ladies: Number(byId('ladies-count').value)};
    const response = await hostRequest('invites', {method:'POST', body:JSON.stringify(data)});
    const saved = await response.json();
    output.value = saved.url;
    byId('test-link').href = saved.url;
    result.hidden = false;
    statusLine.textContent = 'Invitation saved. WhatsApp status: ' + saved.messageStatus + '.';
  } catch (error) { statusLine.textContent = error.message; }
  finally { button.disabled = false; }
});
byId('copy-btn').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(output.value); statusLine.textContent = 'Link copied.'; }
  catch { output.select(); statusLine.textContent = 'Select and copy the invitation link.'; }
});
byId('download-book').addEventListener('click', async () => {
  try {
    const response = await hostRequest('workbook');
    if (!response.headers.get('content-type')?.includes('spreadsheetml.sheet')) throw Error('The wedding service is unavailable.');
    const url = URL.createObjectURL(await response.blob());
    const link = document.createElement('a');
    link.href = url; link.download = 'Wedding-Guests.xlsx'; link.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  } catch (error) { statusLine.textContent = error.message; }
});
