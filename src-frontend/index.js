import { view, invoke } from '@forge/bridge';

console.log('Voice Recorder: Script loaded - VERSION 7.0.0 (bundled)');

(async function() {
    'use strict';

    let isGrooming = false;
    let issueKey = null;

    // DOM elements
    const startBtn = document.getElementById('startBtn');
    const statusDiv = document.getElementById('status');

    console.log('Voice Recorder: Initializing with Forge Bridge...');

    // Get issue key using Forge Bridge
    async function getIssueKeyFromBridge() {
        try {
            console.log('Getting context from Forge Bridge...');
            const context = await view.getContext();
            console.log('Got context from Forge Bridge:', context);

            if (context && context.extension && context.extension.issue) {
                const key = context.extension.issue.key;
                console.log('Found issue key from Forge Bridge:', key);
                return key;
            } else {
                console.warn('No issue key in Forge Bridge context');
                return null;
            }
        } catch (error) {
            console.error('Error getting context from Forge Bridge:', error);
            return null;
        }
    }

    // Initialize - get issue context
    try {
        const key = await getIssueKeyFromBridge();
        if (key) {
            issueKey = key;
            console.log('Initialized with issue key:', key);
        } else {
            console.warn('Could not auto-detect issue key');
        }
    } catch (error) {
        console.error('Error during initialization:', error);
    }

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

    async function startGrooming() {
        console.log('startGrooming called');

        // Always get the latest issue key from Bridge
        issueKey = await getIssueKeyFromBridge();
        if (!issueKey) {
            showStatus('Error: Could not determine issue key', 'error');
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

        try {
            const result = await invoke('sendGroomMessage', payload);
            console.log('Start grooming response:', result);
            if (result.success) {
                isGrooming = true;
                showStatus('✓ Grooming session started', 'success');
                updateButtonUI('Stop Grooming', 'danger', getStopIconPath());
            } else {
                showStatus('Error: ' + (result.error || 'Failed to start grooming'), 'error');
            }
        } catch (error) {
            console.error('Error starting grooming:', error);
            showStatus('Error: ' + error.message, 'error');
        }
    }

    async function stopGrooming() {
        console.log('stopGrooming called');

        // Always get the latest issue key from Bridge
        issueKey = await getIssueKeyFromBridge();
        if (!issueKey) {
            showStatus('Error: Could not determine issue key', 'error');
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

        try {
            const result = await invoke('sendGroomMessage', payload);
            console.log('Stop grooming response:', result);
            if (result.success) {
                isGrooming = false;
                showStatus('✓ Grooming session stopped', 'success');
                updateButtonUI('Start Grooming', 'success', getPlayIconPath());
                setTimeout(hideStatus, 3000);
            } else {
                showStatus('Error: ' + (result.error || 'Failed to stop grooming'), 'error');
            }
        } catch (error) {
            console.error('Error stopping grooming:', error);
            showStatus('Error: ' + error.message, 'error');
        }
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
