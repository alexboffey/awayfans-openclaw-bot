# AwayFans OpenClaw WhatsApp Bot

A local AI gateway powered by OpenClaw (formerly ClawdBot) with WhatsApp interface and **strict read-only** access to Gmail, Google Calendar, and Instagram.

## 🔒 Security First

This bot is designed with **read-only** access to all personal accounts:
- ✅ Gmail: Can read and summarize emails (cannot send or delete)
- ✅ Calendar: Can check your schedule (cannot create or modify events)
- ✅ Instagram: Can view basic profile info (cannot post or delete)
- ✅ Web Search: Full access via Brave Search
- ✅ Memory: Can search past WhatsApp conversations stored locally

All write operations are **hardcoded-disabled** at the skill level. See [SECURITY.md](SECURITY.md) for details.

## 📋 Prerequisites

- Node.js 18+ or Python 3.10+
- WhatsApp account
- Google Cloud Platform account (for Gmail/Calendar OAuth)
- Brave Search API key (or Tavily as alternative)
- Anthropic API key (Claude)

## 🚀 Quick Start

### 1. Clone and Install

```bash
# Navigate to project directory
cd awayfans-openclaw-bot

# Install dependencies
./scripts/install.sh

# Copy environment template
cp .env.example .env
```

### 2. Configure API Keys

Edit `.env` and add:
- `ANTHROPIC_API_KEY` - Get from: https://console.anthropic.com/
- `BRAVE_API_KEY` - Get from: https://brave.com/search/api/

### 3. Setup Google OAuth (Read-Only)

```bash
# Run the OAuth setup script
./scripts/setup-google-oauth.sh

# This will:
# 1. Guide you to create a Google Cloud project
# 2. Enable Gmail and Calendar APIs with READ-ONLY scopes
# 3. Download OAuth credentials
# 4. Complete the OAuth flow
```

See [docs/GOOGLE_OAUTH_GUIDE.md](docs/GOOGLE_OAUTH_GUIDE.md) for detailed instructions.

### 4. Connect WhatsApp

```bash
# Start OpenClaw (first time will show QR code)
openclaw start

# Scan the QR code with your WhatsApp mobile app
# WhatsApp > Linked Devices > Link a Device
```

See [docs/WHATSAPP_SETUP.md](docs/WHATSAPP_SETUP.md) for detailed instructions.

### 5. Configure Group Whitelist

Edit `openclaw.json` and update the `allowedGroups` section:

```json
"allowedGroups": [
  {
    "id": "123456789@g.us",  // Replace with actual group ID
    "name": "Family Group"
  }
]
```

To get group IDs, run:
```bash
openclaw groups list
```

## 💬 Usage Examples

Once configured, interact with the bot in WhatsApp:

### Email Queries
```
"Summarize my unread emails from the last 24 hours"
"Search my emails for receipts from Amazon"
"Show me emails from john@example.com"
```

### Calendar Queries
```
"What's on my calendar today?"
"Do I have any meetings tomorrow afternoon?"
"Show my schedule for next week"
```

### Web Search
```
"Search for the latest news on AI"
"Find information about OpenClaw documentation"
```

### Memory Search
```
"What did we discuss about the project last week?"
"Search our group chat for travel plans"
"When did Sarah mention the deadline?"
```

## 🗂️ Project Structure

```
awayfans-openclaw-bot/
├── openclaw.json              # Main configuration
├── .env                       # Environment variables (create from .env.example)
├── package.json               # Dependencies
├── scripts/
│   ├── install.sh             # Installation script
│   ├── setup-google-oauth.sh  # Google OAuth setup
│   └── verify-security.js     # Security verification
├── skills/
│   ├── memory-search/         # Search past conversations
│   ├── gmail-readonly/        # Read-only Gmail access
│   └── calendar-readonly/     # Read-only Calendar access
├── hooks/
│   └── session-memory/        # Context retention
└── docs/
    ├── WHATSAPP_SETUP.md
    └── GOOGLE_OAUTH_GUIDE.md
```

## 🔧 Configuration

### WhatsApp Group Whitelist

Edit `openclaw.json`:
- `groupWhitelistMode: true` - Only respond in whitelisted groups
- `rejectUnknownGroups: true` - Ignore messages from non-whitelisted groups
- `mentionTriggerOnly: false` - Respond to all messages (change to `true` to require @mention)

### History Limit

The bot remembers the last 150 messages (configurable in `openclaw.json`):
```json
"historyLimit": 150
```

### Memory Retention

Past conversations are stored for 90 days:
```json
"retentionDays": 90
```

## 🛡️ Security Verification

Run the security verification script to ensure no write operations:

```bash
node scripts/verify-security.js
```

This scans all skills for:
- `send`, `post`, `create`, `update`, `delete`, `write`, `modify` operations
- Incorrect OAuth scopes
- File system write access

## 📝 Logs and Debugging

Logs are stored in `~/.openclaw/logs/`:
- `openclaw.log` - General application logs
- `audit.log` - Security audit trail
- `security-violations.log` - Blocked operations

View live logs:
```bash
tail -f ~/.openclaw/logs/openclaw.log
```

## 🔄 Updates

To update OpenClaw:
```bash
openclaw update
```

## 🆘 Troubleshooting

### WhatsApp QR Code Not Showing
```bash
rm -rf ~/.openclaw/whatsapp-session
openclaw start --force-qr
```

### Google OAuth Errors
- Verify scopes are read-only: `gmail.readonly` and `calendar.events.readonly`
- Check redirect URI matches: `http://localhost:3000/oauth/callback`
- Ensure APIs are enabled in Google Cloud Console

### Memory Search Not Working
```bash
# Rebuild memory index
openclaw memory reindex
```

## 📚 Documentation

- [WhatsApp Setup Guide](docs/WHATSAPP_SETUP.md)
- [Google OAuth Guide](docs/GOOGLE_OAUTH_GUIDE.md)
- [Security Constraints](SECURITY.md)
- [Development Guide](CLAUDE.md)

## 🤝 Contributing

This is a personal project, but suggestions are welcome via issues.

## 📄 License

MIT License - See LICENSE file for details.

## ⚠️ Disclaimer

This bot is for personal use only. Ensure compliance with:
- WhatsApp Terms of Service
- Google API Terms of Service
- Instagram Basic Display API Terms
- Your local data protection regulations

Never share your API keys or OAuth credentials.
