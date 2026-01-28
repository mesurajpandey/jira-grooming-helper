// Minimal Forge Bridge implementation
window.AP = window.AP || {};
window.AP.context = window.AP.context || {};

// Get context from URL parameters (Forge passes these)
window.AP.context.getContext = function(callback) {
  const urlParams = new URLSearchParams(window.location.search);
  const contextData = {
    jira: {
      issue: {
        key: urlParams.get('issueKey') || null,
        id: urlParams.get('issueId') || null
      }
    }
  };
  
  if (callback) {
    callback(contextData);
  }
  return contextData;
};
