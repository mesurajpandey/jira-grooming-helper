import Resolver from '@forge/resolver';
import api, { route, fetch, storage } from '@forge/api';

const resolver = new Resolver();

/**
 * Process audio recording and update Jira issue description
 */
resolver.define('processAudio', async (req) => {
  const { audioData, mimeType, issueKey, issueId } = req.payload;

  try {
    console.log(`Processing audio for issue: ${issueKey}`);

    // Step 1: Get app configuration for LLM endpoint
    const llmEndpoint = await storage.get('llm-endpoint') || 'https://api.openai.com/v1/audio/transcriptions';
    const llmApiKey = await storage.get('llm-api-key');
    const llmModel = await storage.get('llm-model') || 'whisper-1';

    if (!llmApiKey) {
      return {
        success: false,
        error: 'LLM API Key not configured. Please configure in app settings.'
      };
    }

    // Step 2: Convert base64 audio to buffer
    const audioBuffer = Buffer.from(audioData, 'base64');

    // Step 3: Send audio to LLM for transcription/analysis
    console.log(`Sending audio to LLM endpoint: ${llmEndpoint}`);

    const transcription = await transcribeAudio(
      llmEndpoint,
      llmApiKey,
      llmModel,
      audioBuffer,
      mimeType
    );

    if (!transcription) {
      return {
        success: false,
        error: 'Failed to get transcription from LLM'
      };
    }

    console.log('Transcription received:', transcription.substring(0, 100) + '...');

    // Step 4: Get current issue description
    const issueResponse = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=description`
    );

    if (!issueResponse.ok) {
      return {
        success: false,
        error: 'Failed to fetch current issue details'
      };
    }

    const issue = await issueResponse.json();
    const currentDescription = issue.fields.description;

    // Step 5: Format new description (append transcription)
    const newDescription = formatDescription(currentDescription, transcription);

    // Step 6: Update Jira issue
    const updateResponse = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}`,
      {
        method: 'PUT',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fields: {
            description: newDescription
          }
        })
      }
    );

    if (!updateResponse.ok) {
      const errorText = await updateResponse.text();
      return {
        success: false,
        error: `Failed to update issue: ${errorText}`
      };
    }

    return {
      success: true,
      transcription: transcription
    };

  } catch (error) {
    console.error('Error processing audio:', error);
    return {
      success: false,
      error: error.message || 'Unknown error occurred'
    };
  }
});

/**
 * Transcribe audio using the configured LLM endpoint
 */
async function transcribeAudio(endpoint, apiKey, model, audioBuffer, mimeType) {
  try {
    // Create FormData for multipart/form-data request
    const formData = new FormData();

    // Convert buffer to blob
    const audioBlob = new Blob([audioBuffer], { type: mimeType });
    formData.append('file', audioBlob, 'audio.webm');
    formData.append('model', model);
    formData.append('response_format', 'text');

    // Add prompt to guide the transcription for Jira story grooming
    formData.append('prompt', 'This is a Jira story grooming session. Please transcribe the discussion about the story requirements, acceptance criteria, and technical details.');

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${apiKey}`
      },
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('LLM API Error:', errorText);
      throw new Error(`LLM API returned ${response.status}: ${errorText}`);
    }

    // Handle different response formats
    const contentType = response.headers.get('content-type');
    if (contentType?.includes('application/json')) {
      const data = await response.json();
      return data.text || data.transcription || JSON.stringify(data);
    } else {
      return await response.text();
    }

  } catch (error) {
    console.error('Transcription error:', error);
    throw error;
  }
}

/**
 * Format the description by appending transcription
 */
function formatDescription(currentDescription, transcription) {
  // Convert Jira ADF format to text or handle appropriately
  const separator = '\n\n---\n\n**Voice Grooming Session:**\n\n';

  // If using Jira's new Atlassian Document Format (ADF)
  if (currentDescription && typeof currentDescription === 'object') {
    // Append as new paragraph in ADF
    return {
      version: 1,
      type: 'doc',
      content: [
        ...(currentDescription.content || []),
        {
          type: 'rule'
        },
        {
          type: 'heading',
          attrs: { level: 3 },
          content: [
            {
              type: 'text',
              text: 'Voice Grooming Session'
            }
          ]
        },
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: transcription
            }
          ]
        }
      ]
    };
  } else {
    // Plain text format (legacy)
    const existingText = currentDescription || '';
    return existingText + separator + transcription;
  }
}

/**
 * Get issue context for Custom UI
 */
resolver.define('getIssueContext', async (req) => {
  try {
    const context = req.context;
    console.log('getIssueContext called, context:', JSON.stringify(context));

    if (context && context.extension && context.extension.issue) {
      return {
        success: true,
        issueKey: context.extension.issue.key,
        issueId: context.extension.issue.id
      };
    }

    return {
      success: false,
      error: 'No issue context available'
    };
  } catch (error) {
    console.error('Error getting issue context:', error);
    return {
      success: false,
      error: error.message
    };
  }
});

/**
 * Get current settings
 */
resolver.define('getSettings', async () => {
  try {
    const webhookUrl = await storage.get('webhook-url') || '';

    return {
      webhookUrl
    };
  } catch (error) {
    console.error('Error getting settings:', error);
    return {
      webhookUrl: ''
    };
  }
});

/**
 * Save settings
 */
resolver.define('saveSettings', async (req) => {
  try {
    const { webhookUrl } = req.payload;

    if (webhookUrl) {
      await storage.set('webhook-url', webhookUrl);
    }

    return { success: true };
  } catch (error) {
    console.error('Error saving settings:', error);
    throw error;
  }
});

/**
 * Send grooming message to webhook
 */
resolver.define('sendGroomMessage', async (req) => {
  try {
    const { action, issueKey, message } = req.payload;

    console.log(`Sending ${action} groom message for issue: ${issueKey}`);

    // Get webhook URL from storage
    const webhookUrl = await storage.get('webhook-url');

    if (!webhookUrl) {
      return {
        success: false,
        error: 'Webhook URL not configured. Please configure in app settings.'
      };
    }

    console.log(`Sending message to webhook: ${webhookUrl}`);
    console.log(`Message: ${message}`);

    // Send POST request to webhook URL
    // Format for Microsoft Teams Incoming Webhook
    const teamsPayload = {
      "@type": "MessageCard",
      "@context": "https://schema.org/extensions",
      "summary": `Grooming ${action}ed for ${issueKey}`,
      "themeColor": action === 'start' ? "00875A" : "DE350B",
      "title": `Grooming Session ${action === 'start' ? 'Started' : 'Stopped'}`,
      "sections": [
        {
          "activityTitle": issueKey,
          "activitySubtitle": new Date().toLocaleString(),
          "facts": [
            {
              "name": "Action:",
              "value": action.toUpperCase()
            },
            {
              "name": "Issue:",
              "value": issueKey
            }
          ],
          "text": message
        }
      ]
    };

    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(teamsPayload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Webhook error:', errorText);
      return {
        success: false,
        error: `Webhook returned ${response.status}: ${errorText}`
      };
    }

    console.log('Webhook called successfully');

    return {
      success: true,
      action: action,
      issueKey: issueKey
    };

  } catch (error) {
    console.error('Error sending groom message:', error);
    return {
      success: false,
      error: error.message || 'Unknown error occurred'
    };
  }
});

// Web trigger to get issue context
exports.getIssueContextWeb = async (req) => {
  try {
    const context = req.context;
    console.log('getIssueContextWeb - full context:', JSON.stringify(context));

    // Try different context paths
    let issueKey = null;

    if (context && context.extension && context.extension.issue) {
      issueKey = context.extension.issue.key;
      console.log('Found issue in context.extension.issue:', issueKey);
    } else if (context && context.extension && context.extension.issueKey) {
      issueKey = context.extension.issueKey;
      console.log('Found issue in context.extension.issueKey:', issueKey);
    }

    if (issueKey) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          issueKey: issueKey
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: false,
        error: 'No issue context found',
        contextKeys: context ? Object.keys(context) : []
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  } catch (error) {
    console.error('Error in getIssueContextWeb:', error);
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: false,
        error: error.message
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  }
};

// Web trigger handler for sending groom messages
exports.sendGroomMessageWeb = async (req) => {
  try {
    const body = JSON.parse(req.body);
    const { action, issueKey, message } = body;

    console.log(`Sending ${action} groom message for issue: ${issueKey}`);

    // Get webhook URL from storage
    const webhookUrl = await storage.get('webhook-url');

    if (!webhookUrl) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          error: 'Webhook URL not configured. Please configure in app settings.'
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    console.log(`Sending message to webhook: ${webhookUrl}`);
    console.log(`Message: ${message}`);

    // Send POST request to webhook URL
    const response = await fetch(webhookUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        action: action,
        issueKey: issueKey,
        message: message,
        timestamp: new Date().toISOString()
      })
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('Webhook error:', errorText);
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          error: `Webhook returned ${response.status}: ${errorText}`
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    console.log('Webhook called successfully');

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        action: action,
        issueKey: issueKey
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };

  } catch (error) {
    console.error('Error sending groom message:', error);
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: false,
        error: error.message || 'Unknown error occurred'
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  }
};

// Web trigger handlers
exports.processAudioWeb = async (req) => {
  try {
    const body = JSON.parse(req.body);
    const { audioData, mimeType, issueKey, issueId } = body;

    // Use the same logic as resolver
    const llmEndpoint = await storage.get('llm-endpoint') || 'https://api.openai.com/v1/audio/transcriptions';
    const llmApiKey = await storage.get('llm-api-key');
    const llmModel = await storage.get('llm-model') || 'whisper-1';

    if (!llmApiKey) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          error: 'LLM API Key not configured. Please configure in app settings.'
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    const audioBuffer = Buffer.from(audioData, 'base64');

    const FormData = require('form-data');
    const formData = new FormData();
    formData.append('file', audioBuffer, {
      filename: 'audio.webm',
      contentType: mimeType
    });
    formData.append('model', llmModel);
    formData.append('response_format', 'text');
    formData.append('prompt', 'This is a Jira story grooming session. Please transcribe the discussion about the story requirements, acceptance criteria, and technical details.');

    const response = await fetch(llmEndpoint, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${llmApiKey}`,
        ...formData.getHeaders()
      },
      body: formData
    });

    if (!response.ok) {
      const errorText = await response.text();
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          error: `LLM API error: ${errorText}`
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    const contentType = response.headers.get('content-type');
    let transcription;
    if (contentType?.includes('application/json')) {
      const data = await response.json();
      transcription = data.text || data.transcription || JSON.stringify(data);
    } else {
      transcription = await response.text();
    }

    // Get current issue description
    const issueResponse = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}?fields=description`
    );

    if (!issueResponse.ok) {
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          error: 'Failed to fetch current issue details'
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    const issue = await issueResponse.json();
    const currentDescription = issue.fields.description;

    // Format new description
    let newDescription;
    if (currentDescription && typeof currentDescription === 'object') {
      newDescription = {
        version: 1,
        type: 'doc',
        content: [
          ...(currentDescription.content || []),
          { type: 'rule' },
          {
            type: 'heading',
            attrs: { level: 3 },
            content: [{ type: 'text', text: 'Voice Grooming Session' }]
          },
          {
            type: 'paragraph',
            content: [{ type: 'text', text: transcription }]
          }
        ]
      };
    } else {
      const existingText = currentDescription || '';
      newDescription = existingText + '\n\n---\n\n**Voice Grooming Session:**\n\n' + transcription;
    }

    // Update Jira issue
    const updateResponse = await api.asApp().requestJira(
      route`/rest/api/3/issue/${issueKey}`,
      {
        method: 'PUT',
        headers: {
          'Accept': 'application/json',
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          fields: {
            description: newDescription
          }
        })
      }
    );

    if (!updateResponse.ok) {
      const errorText = await updateResponse.text();
      return {
        statusCode: 200,
        body: JSON.stringify({
          success: false,
          error: `Failed to update issue: ${errorText}`
        }),
        headers: {
          'Content-Type': ['application/json']
        }
      };
    }

    return {
      statusCode: 200,
      body: JSON.stringify({
        success: true,
        transcription: transcription
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  } catch (error) {
    console.error('Error processing audio:', error);
    return {
      statusCode: 200,
      body: JSON.stringify({
        success: false,
        error: error.message || 'Unknown error occurred'
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  }
};

exports.getSettingsWeb = async (req) => {
  try {
    const webhookUrl = await storage.get('webhook-url') || '';

    return {
      statusCode: 200,
      body: JSON.stringify({
        webhookUrl
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  } catch (error) {
    console.error('Error getting settings:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: error.message
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  }
};

exports.saveSettingsWeb = async (req) => {
  try {
    const body = JSON.parse(req.body);
    const { webhookUrl } = body;

    if (webhookUrl) {
      await storage.set('webhook-url', webhookUrl);
    }

    return {
      statusCode: 200,
      body: JSON.stringify({ success: true }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  } catch (error) {
    console.error('Error saving settings:', error);
    return {
      statusCode: 500,
      body: JSON.stringify({
        error: error.message
      }),
      headers: {
        'Content-Type': ['application/json']
      }
    };
  }
};

exports.handler = resolver.getDefinitions();
