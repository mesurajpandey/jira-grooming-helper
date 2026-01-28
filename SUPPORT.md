# Support Documentation

## Jira Grooming Helper

### Quick Start

1. **Install the app** from the Atlassian Marketplace
2. **Configure webhook URL**:
   - Go to Jira Settings → Apps → Grooming Helper Settings
   - Enter your Microsoft Teams webhook URL
   - Click Save Settings

3. **Use the app**:
   - Open any Jira issue
   - Look for the "Grooming" panel in the right sidebar
   - Click "Start Grooming" to begin a session
   - Click "Stop Grooming" to end the session

### Setting up Microsoft Teams Webhook

1. In Microsoft Teams, go to your channel
2. Click the three dots (...) next to the channel name
3. Select **Connectors**
4. Find **Incoming Webhook** and click **Configure**
5. Give it a name (e.g., "Jira Grooming Notifications")
6. Click **Create**
7. Copy the webhook URL
8. Paste it into the Grooming Helper Settings in Jira

### Troubleshooting

**Q: I don't see the "Grooming" panel**
- Make sure the app is installed and enabled
- Refresh the Jira page
- Check if you have permissions to view the issue

**Q: Webhook notifications aren't working**
- Verify the webhook URL is correctly configured
- Ensure the Teams connector is active in your channel
- Check Jira logs for error messages

**Q: "Start Grooming" button doesn't work**
- Verify webhook URL is configured in settings
- Check browser console for errors
- Ensure you have internet connectivity

### Support Channels

- **Email**: me.suraj.pandey@gmail.com
- **GitHub Issues**: https://github.com/mesurajpandey/jira-grooming-helper/issues
- **Documentation**: https://mesurajpandey.github.io/jira-grooming-helper/

### Feature Requests

We welcome feature requests! Please submit them via:
- GitHub Issues
- Email to support

### Version History

**v1.0.0** (January 2026)
- Initial release
- Start/Stop grooming sessions
- Microsoft Teams integration
- Configurable webhook notifications
