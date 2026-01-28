console.log('Voice Recorder: Script loaded - VERSION 5.8.0');

(function() {
    'use strict';

    let isGrooming = false;
    let issueKey = null;

    // DOM elements
    const startBtn = document.getElementById('startBtn');
    const statusDiv = document.getElementById('status');
    const issueInfo = document.getElementById('issue-info');
    const issueKeyInput = document.getElementById('issueKeyInput');

    console.log('Voice Recorder: Initializing...');

    // Use postMessage to get context from Forge Bridge
    function getIssueKeyFromBridge() {
        return new Promise(function(resolve) {
            console.log('Attempting to get context via postMessage...');

            let resolved = false;
            const timeout = setTimeout(function() {
                if (!resolved) {
                    resolved = true;
                    console.log('Timeout waiting for context response');
                    resolve(null);
                }
            }, 2000);

            // Listen for response
            function handleMessage(event) {
                console.log('Received message:', event.data);

                if (event.data && event.data.type === 'forge:context:response') {
                    clearTimeout(timeout);
                    if (!resolved) {
                        resolved = true;
                        window.removeEventListener('message', handleMessage);

                        const context = event.data.context;
                        console.log('Got context from bridge:', context);

                        if (context && context.extension && context.extension.issue) {
                            const issueKey = context.extension.issue.key;
                            console.log('Found issue key from bridge:', issueKey);
                            resolve(issueKey);
                        } else {
                            console.log('No issue key in bridge context');
                            resolve(null);
                        }
                    }
                }
            }

            window.addEventListener('message', handleMessage);

            // Request context
            console.log('Sending context request to parent...');
            window.parent.postMessage({
                type: 'forge:context:request'
            }, '*');
        });
    }

    // Get issue key from URL context
    function getIssueKeyFromURL() {
        return getIssueKeyFromBridge();
    }

    // Get issue context from URL or manual input (async)
    async function getIssueContext() {
        // First try manual input
        if (issueKeyInput && issueKeyInput.value.trim()) {
            const manualKey = issueKeyInput.value.trim();
            console.log('Using manually entered issue key:', manualKey);
            return manualKey;
        }

        // Try to get from URL
        const urlKey = await getIssueKeyFromURL();
        if (urlKey) {
            return urlKey;
        }

        console.log('No issue key available');
        return null;
    }

    // Initialize - try to detect issue key from URL (async)
    getIssueKeyFromURL().then(function(detectedKey) {
        if (detectedKey) {
            issueKey = detectedKey;
            issueKeyInput.value = detectedKey;
            issueInfo.textContent = 'Issue: ' + detectedKey + ' (auto-detected)';
            console.log('Auto-detected issue key from context:', detectedKey);
        } else {
            issueInfo.textContent = 'Please enter the issue key above';
        }
    }).catch(function(error) {
        console.error('Error during initialization:', error);
        issueInfo.textContent = 'Please enter the issue key above';
    });

    function showStatus(message, type) {
        statusDiv.className = 'status status-' + type;
        statusDiv.textContent = message;
        statusDiv.style.display = 'block';
    }

    function hideStatus() {
        statusDiv.style.display = 'none';
    }

    function updateButtonUI(text, className, icon) {
        console.log('Updating button UI:', text, className);
        const btnText = document.getElementById('btnText');
        const iconSvg = startBtn.querySelector('.icon');

        if (btnText) {
            btnText.textContent = text;
        }
        if (iconSvg && icon) {
            iconSvg.innerHTML = icon;
        }
        startBtn.className = 'record-button ' + className;
    }

    function getPlayIconPath() {
        return '<path d="M8 5v14l11-7z"/>';
    }

    function getStopIconPath() {
        return '<rect x="6" y="6" width="12" height="12"/>';
    }

    function startGrooming() {
        console.log('startGrooming called');

        // Get the issue key from manual input
        issueKey = getIssueContext();
        if (!issueKey) {
            showStatus('Error: Please enter the issue key above (e.g., DEV-2)', 'error');
            return;
        }

        console.log('Starting grooming for issue:', issueKey);
        showStatus('Starting grooming session...', 'info');

        const payload = {
            action: 'start',
            issueKey: issueKey,
            message: 'start ' + issueKey + ' grooming'
        };

        console.log('Sending payload:', payload);

        // Call web trigger directly using fetch
        fetch('/__webtrigger/send-groom-message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
        .then(function(response) {
            console.log('Response status:', response.status);
            return response.json();
        })
        .then(function(result) {
            console.log('Start grooming response:', result);
            if (result.success) {
                isGrooming = true;
                showStatus('✓ Grooming session started', 'success');
                updateButtonUI('Stop Grooming', 'danger', getStopIconPath());
            } else {
                showStatus('Error: ' + (result.error || 'Failed to start grooming'), 'error');
            }
        })
        .catch(function(error) {
            console.error('Error starting grooming:', error);
            showStatus('Error: ' + error.message, 'error');
        });
    }

    function stopGrooming() {
        console.log('stopGrooming called');

        // Get the issue key from manual input
        issueKey = getIssueContext();
        if (!issueKey) {
            showStatus('Error: Please enter the issue key above (e.g., DEV-2)', 'error');
            return;
        }

        console.log('Stopping grooming for issue:', issueKey);
        showStatus('Stopping grooming session...', 'info');

        const payload = {
            action: 'stop',
            issueKey: issueKey,
            message: 'stop ' + issueKey + ' grooming'
        };

        console.log('Sending payload:', payload);

        fetch('/__webtrigger/send-groom-message', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify(payload)
        })
        .then(function(response) {
            console.log('Response status:', response.status);
            return response.json();
        })
        .then(function(result) {
            console.log('Stop grooming response:', result);
            if (result.success) {
                isGrooming = false;
                showStatus('✓ Grooming session stopped', 'success');
                updateButtonUI('Start Grooming', 'success', getPlayIconPath());
                setTimeout(hideStatus, 3000);
            } else {
                showStatus('Error: ' + (result.error || 'Failed to stop grooming'), 'error');
            }
        })
        .catch(function(error) {
            console.error('Error stopping grooming:', error);
            showStatus('Error: ' + error.message, 'error');
        });
    }

    // Button click handler
    if (startBtn) {
        console.log('Voice Recorder: Attaching click handler to button');
        startBtn.addEventListener('click', function() {
            console.log('Voice Recorder: Button clicked!', {
                isGrooming: isGrooming,
                issueKey: issueKey
            });
            if (!isGrooming) {
                startGrooming();
            } else {
                stopGrooming();
            }
        });
        console.log('Voice Recorder: Click handler attached successfully');
    } else {
        console.error('Voice Recorder: startBtn element not found!');
    }

    console.log('Voice Recorder: Initialization complete');
})();
