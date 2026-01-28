import { invoke } from '@forge/bridge';

console.log('Config script loaded');

const webhookUrlInput = document.getElementById('webhookUrl');
const saveBtn = document.getElementById('saveBtn');
const statusMessage = document.getElementById('statusMessage');
const loadingOverlay = document.getElementById('loadingOverlay');

function showStatus(message, type) {
  statusMessage.textContent = message;
  statusMessage.className = 'status-message ' + type;
}

function hideStatus() {
  statusMessage.className = 'status-message hidden';
}

// Load settings
async function init() {
  try {
    console.log('Loading settings...');
    const settings = await invoke('getSettings');
    console.log('Settings loaded:', settings);
    webhookUrlInput.value = settings.webhookUrl || '';
    loadingOverlay.className = 'loading-overlay hidden';
  } catch (err) {
    console.error('Error loading settings:', err);
    webhookUrlInput.value = '';
    loadingOverlay.className = 'loading-overlay hidden';
  }
}

// Save button
saveBtn.addEventListener('click', async () => {
  try {
    const webhookUrl = webhookUrlInput.value.trim();
    console.log('Saving webhook URL:', webhookUrl);

    saveBtn.disabled = true;
    saveBtn.classList.add('loading');
    showStatus('Saving...', 'success');

    const result = await invoke('saveSettings', { webhookUrl });
    console.log('Save result:', result);

    showStatus('✓ Settings saved successfully!', 'success');
    setTimeout(() => hideStatus(), 3000);
  } catch (err) {
    console.error('Error saving:', err);
    showStatus('Error: ' + err.message, 'error');
  } finally {
    saveBtn.disabled = false;
    saveBtn.classList.remove('loading');
  }
});

init();
