# Jira Grooming Helper

A Forge app for Jira that helps teams manage story grooming sessions by sending real-time notifications to Microsoft Teams channels when sessions start and stop.

## Features

- **Simple Grooming Controls**: Start and stop grooming sessions with one click from any Jira issue
- **Microsoft Teams Integration**: Automatic notifications sent to configured Teams channels
- **Beautiful Notifications**: Color-coded cards (green for start, red for stop) with issue details
- **Easy Configuration**: Simple admin interface to configure webhook URLs
- **Minimal UI**: Clean, unobtrusive button in the Jira issue sidebar

## Prerequisites

- Node.js (v18 or higher)
- Forge CLI installed globally: `npm install -g @forge/cli`
- Jira Cloud instance
- Microsoft Teams channel with Incoming Webhook configured

## Installation

### 1. Install Forge CLI

```bash
npm install -g @forge/cli
```

### 2. Login to Forge

```bash
forge login
```

### 3. Clone and Setup

```bash
git clone <your-repo-url>
cd jira-grooming-helper
npm install
```

### 4. Build the Frontend

```bash
npm run build
```

### 5. Deploy the App

```bash
forge deploy
```

### 6. Install to Your Jira Site

```bash
forge install
```

Follow the prompts to select your Jira site.

## Configuration

### Setting up Microsoft Teams Webhook

1. In Microsoft Teams, navigate to your desired channel
2. Click the three dots (...) next to the channel name
3. Select **Connectors**
4. Find **Incoming Webhook** and click **Configure**
5. Give it a name (e.g., "Jira Grooming Notifications")
6. Click **Create**
7. **Copy the webhook URL** provided

### Configure the App in Jira

1. Go to **Jira Settings** → **Apps** → **Grooming Helper Settings**
2. Paste your Teams webhook URL
3. Click **Save Settings**

## Usage

### Starting a Grooming Session

1. Open any Jira issue
2. Look for the **"Grooming"** panel in the right sidebar
3. Click the green **"Start Grooming"** button
4. A notification is sent to your Teams channel

### Stopping a Grooming Session

1. Click the red **"Stop Grooming"** button (appears after starting)
2. A completion notification is sent to your Teams channel

## Notification Format

Teams notifications include:
- **Color-coded cards**: Green for start, Red for stop
- **Issue Key**: Which issue is being groomed
- **Timestamp**: When the session started/stopped
- **Action**: START or STOP indicator

## Development

### Project Structure

```
jira-grooming-helper/
├── manifest.yml              # Forge app configuration
├── src/
│   └── resolver.js          # Backend resolver functions
├── src-frontend/
│   └── index.js             # Frontend bundle source
├── static/
│   ├── panel/               # Grooming button UI
│   └── config/              # Settings page UI
└── package.json
```

### Local Development

```bash
# Build changes
npm run build

# Deploy to development
forge deploy

# View logs
forge logs
```

### Testing

After making changes:

1. Build: `npm run build`
2. Deploy: `forge deploy`
3. Test in your Jira instance
4. Check logs: `forge logs`

## Permissions

This app requires:
- `read:jira-work` - Read Jira issues
- `write:jira-work` - Access issue context
- `storage:app` - Store webhook configuration
- External fetch to `*.webhook.office.com` - Send Teams notifications

## Troubleshooting

### Webhook not working

- Verify webhook URL is correctly configured in Settings
- Ensure Teams Incoming Webhook is active
- Check Forge logs: `forge logs`
- Verify external fetch permissions with `forge install --upgrade`

### Button not appearing

- Refresh the Jira page
- Check if app is installed: `forge install --list`
- Verify you have permissions to view the issue

### Settings page blank

- Clear browser cache
- Check browser console for errors
- Redeploy: `forge deploy`

## Support

For issues, questions, or feature requests:
- Create an issue on GitHub
- Contact: [your-email@example.com]

## License

MIT License - See LICENSE file for details

## Version History

**v1.0.0** (January 2026)
- Initial release
- Start/Stop grooming sessions
- Microsoft Teams integration
- Configurable webhook notifications
- Clean, minimal UI

## Contributing

Contributions are welcome! Please:
1. Fork the repository
2. Create a feature branch
3. Make your changes
4. Submit a pull request

## Acknowledgments

Built with [Atlassian Forge](https://developer.atlassian.com/platform/forge/)
