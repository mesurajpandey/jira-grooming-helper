(function() {
  'use strict';

  const debugLog = [];
  const debugDiv = document.getElementById('debugLog');
  const debugInfo = document.getElementById('debugInfo');

  function addDebugLog(message) {
    console.log(message);
    debugLog.push(message);
    if (debugDiv) {
      debugDiv.innerHTML = debugLog.join('<br>');
      debugInfo.style.display = 'block';
    }
  }

  function showLoading(show = true) {
    const overlay = document.getElementById('loadingOverlay');
    if (overlay) {
      overlay.className = show ? 'loading-overlay' : 'loading-overlay hidden';
    }
  }

  addDebugLog('Settings page loading...');
  addDebugLog('Waiting for Atlassian Connect API...');

  // Wait for AP (Atlassian Connect) to be ready
  function waitForAP() {
    return new Promise((resolve, reject) => {
      let attempts = 0;
      const maxAttempts = 50;

      const check = () => {
        attempts++;
        addDebugLog(`Attempt ${attempts}: Checking for AP...`);

        if (typeof AP !== 'undefined' && AP.context) {
          addDebugLog('✓ Atlassian Connect API found!');
          addDebugLog('AP methods: ' + Object.keys(AP).join(', '));
          resolve(AP);
        } else if (attempts >= maxAttempts) {
          addDebugLog('✗ Atlassian Connect API not found after ' + attempts + ' attempts');
          reject(new Error('Atlassian Connect API not loaded'));
        } else {
          setTimeout(check, 100);
        }
      };

      // Start checking after a small delay to let scripts load
      setTimeout(check, 100);
    });
  }

  waitForAP().then((AP) => {
    addDebugLog('Initializing settings page...');

    // Get DOM elements
    const webhookUrlInput = document.getElementById('webhookUrl');
    const saveBtn = document.getElementById('saveBtn');
    const statusMessage = document.getElementById('statusMessage');

    // Load settings
    addDebugLog('Loading settings...');

    loadSettings();

    async function loadSettings() {
      try {
        // Use AP.context to get the addon key and make a request
        addDebugLog('Getting context...');

        const context = await AP.context.getContext();
        addDebugLog('Context: ' + JSON.stringify(context));

        // Use webtrigger to get settings
        const response = await fetch('/__webtrigger/get-settings', {
          method: 'GET',
          headers: {
            'Content-Type': 'application/json'
          }
        });

        addDebugLog('Settings response status: ' + response.status);

        if (response.ok) {
          const settings = await response.json();
          addDebugLog('Settings loaded: ' + JSON.stringify(settings));
          webhookUrlInput.value = settings.webhookUrl || '';
        } else {
          addDebugLog('Settings response not OK');
          webhookUrlInput.value = '';
        }

        showLoading(false);
      } catch (err) {
        addDebugLog('Error loading settings: ' + err.message);
        addDebugLog('Stack: ' + err.stack);
        showStatus('Could not load settings', 'error');
        showLoading(false);
      }
    }

    // Save button handler
    saveBtn.addEventListener('click', async function() {
      try {
        const webhookUrl = webhookUrlInput.value.trim();

        addDebugLog('Save button clicked');
        addDebugLog('Webhook URL: ' + webhookUrl);

        showStatus('Saving...', 'success');
        saveBtn.disabled = true;
        saveBtn.classList.add('loading');

        // Use webtrigger to save settings
        const response = await fetch('/__webtrigger/save-settings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({ webhookUrl })
        });

        addDebugLog('Save response status: ' + response.status);

        if (response.ok) {
          const result = await response.json();
          addDebugLog('Save result: ' + JSON.stringify(result));

          if (result.success) {
            showStatus('✓ Settings saved successfully!', 'success');
            setTimeout(() => {
              hideStatus();
            }, 3000);
          } else {
            showStatus('Error: ' + (result.error || 'Unknown error'), 'error');
          }
        } else {
          const errorText = await response.text();
          addDebugLog('Save error: ' + errorText);
          showStatus('Error saving settings', 'error');
        }
      } catch (err) {
        addDebugLog('Error saving: ' + err.message);
        addDebugLog('Stack: ' + err.stack);
        console.error('Failed to save settings:', err);
        showStatus('Error: ' + err.message, 'error');
      } finally {
        saveBtn.disabled = false;
        saveBtn.classList.remove('loading');
      }
    });

    function showStatus(message, type) {
      statusMessage.textContent = message;
      statusMessage.className = 'status-message ' + type;
    }

    function hideStatus() {
      statusMessage.className = 'status-message hidden';
    }

    addDebugLog('Settings page ready');

  }).catch((error) => {
    addDebugLog('Fatal error: ' + error.message);
    showLoading(false);
    document.getElementById('root').innerHTML =
      '<div style="padding: 30px; color: red;">' +
      '<h3>Error Loading Settings Page</h3>' +
      '<p>' + error.message + '</p>' +
      '<p>Please check the browser console for details.</p>' +
      '</div>';
  });
})();
