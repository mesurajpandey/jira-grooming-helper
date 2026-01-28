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
 * Get current settings
 */
resolver.define('getSettings', async () => {
  try {
    const endpoint = await storage.get('llm-endpoint') || 'https://api.openai.com/v1/audio/transcriptions';
    const model = await storage.get('llm-model') || 'whisper-1';

    return {
      endpoint,
      model
    };
  } catch (error) {
    console.error('Error getting settings:', error);
    return {
      endpoint: 'https://api.openai.com/v1/audio/transcriptions',
      model: 'whisper-1'
    };
  }
});

/**
 * Save settings
 */
resolver.define('saveSettings', async (req) => {
  try {
    const { endpoint, apiKey, model } = req.payload;

    if (endpoint) {
      await storage.set('llm-endpoint', endpoint);
    }
    if (apiKey) {
      await storage.set('llm-api-key', apiKey);
    }
    if (model) {
      await storage.set('llm-model', model);
    }

    return { success: true };
  } catch (error) {
    console.error('Error saving settings:', error);
    throw error;
  }
});

exports.handler = resolver.getDefinitions();
