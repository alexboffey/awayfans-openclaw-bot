# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project Overview

This is an OpenClaw (formerly ClawdBot) AI gateway that provides WhatsApp-based interaction with **strict read-only** access to Gmail, Google Calendar, Instagram, and web search capabilities.

**CRITICAL SECURITY CONSTRAINT**: This bot must NEVER have write access to personal accounts. All integrations are read-only by design.

## Architecture

### Core Components

1. **OpenClaw Runtime**: The main bot framework that handles AI interactions
2. **WhatsApp Channel**: Bi-directional communication via WhatsApp Web protocol
3. **Read-Only Integrations**: Gmail, Calendar, Instagram with OAuth read-only scopes
4. **Custom Skills**: Memory search, context retention, web search
5. **Security Layer**: Multi-layer enforcement of read-only constraints

### Configuration Files

- `openclaw.json` - Main configuration with channels, integrations, skills, hooks, and security settings
- `.env` - Environment variables (API keys, OAuth credentials) - **never commit this file**
- `~/.openclaw/` - Runtime directory for sessions, credentials, memory, and logs

## Key Directories

```
skills/              # Custom skills (memory-search, gmail-readonly, calendar-readonly)
scripts/             # Setup and utility scripts
hooks/               # Runtime hooks for security and memory
docs/                # User documentation
~/.openclaw/         # Runtime data (not in repo)
  ├── credentials/   # OAuth tokens (encrypted, chmod 600)
  ├── memory/        # Chat history database
  ├── logs/          # Application and audit logs
  └── whatsapp-session/  # WhatsApp Web session data
```

## Development Commands

### Installation and Setup

```bash
# Install dependencies
./scripts/install.sh

# Setup Google OAuth with read-only scopes
./scripts/setup-google-oauth.sh

# Verify security configuration
node scripts/verify-security.js

# Start the bot
openclaw start

# Stop the bot
openclaw stop

# Check status
openclaw status
```

### Testing

```bash
# Test Gmail read-only integration
openclaw test integration gmail-readonly

# Test Calendar read-only integration
openclaw test integration calendar-readonly

# Test memory search
openclaw test skill memory-search

# Run security validation
node scripts/verify-security.js
```

### Logs and Debugging

```bash
# View live logs
tail -f ~/.openclaw/logs/openclaw.log

# View audit logs
tail -f ~/.openclaw/logs/audit.log

# Check security violations
cat ~/.openclaw/logs/security-violations.log

# View WhatsApp connection status
openclaw whatsapp status

# List connected groups
openclaw groups list
```

## Security Constraints (CRITICAL)

### Read-Only Enforcement

**NEVER** add, modify, or enable any of the following operations in skills:

❌ BLOCKED: `send`, `post`, `create`, `update`, `delete`, `modify`, `insert`, `remove`, `patch`, `put`

✅ ALLOWED: `read`, `get`, `list`, `search`, `fetch`, `query`

### OAuth Scopes (Google)

**Gmail**: MUST use only `https://www.googleapis.com/auth/gmail.readonly`
**Calendar**: MUST use only `https://www.googleapis.com/auth/calendar.events.readonly`

Any code that requests broader scopes violates the project requirements.

### Security Validation

Before any commit:
```bash
node scripts/verify-security.js
```

This script scans:
- Skill code for blocked operations
- OAuth scope configurations
- API endpoint methods
- File system write access

## Skill Development

### Creating a New Skill

1. **Create skill directory**: `skills/your-skill-name/`
2. **Add skill.json** with metadata and ALLOWED operations only
3. **Add index.js** with read-only logic
4. **Register in openclaw.json** under `skills` array
5. **Run security scan**: `node scripts/verify-security.js`

### Skill Structure Example

```javascript
// skills/example-readonly/index.js
const ALLOWED_OPERATIONS = ['read', 'get', 'list'];

class ExampleSkill {
  async execute(operation, params) {
    if (!ALLOWED_OPERATIONS.includes(operation)) {
      throw new Error(`Operation '${operation}' is not allowed`);
    }

    // Read-only logic here
  }
}
```

### Skill Configuration

```json
{
  "name": "example-readonly",
  "version": "1.0.0",
  "description": "Read-only example skill",
  "allowedOperations": ["read", "get", "list"],
  "blockedOperations": ["write", "send", "post", "delete"],
  "requiresAuth": true,
  "scopes": ["readonly"]
}
```

## Common Tasks

### Adding a WhatsApp Group to Whitelist

1. Get group ID: `openclaw groups list`
2. Edit `openclaw.json`:
   ```json
   "allowedGroups": [
     {"id": "123456789@g.us", "name": "Group Name"}
   ]
   ```
3. Restart: `openclaw restart`

### Updating OAuth Credentials

```bash
# Revoke existing tokens
openclaw integrations revoke gmail-readonly

# Re-run OAuth setup
./scripts/setup-google-oauth.sh

# Verify new scopes
node scripts/verify-security.js
```

### Debugging Memory Search

```bash
# Reindex memory
openclaw memory reindex

# Check memory stats
openclaw memory stats

# Export memory (for debugging)
openclaw memory export --format json > memory-dump.json
```

### Rotating API Keys

1. Update `.env` with new API key
2. Restart bot: `openclaw restart`
3. Verify in logs: `tail -f ~/.openclaw/logs/openclaw.log`

## Integration Guides

### Gmail Read-Only

**File**: `skills/gmail-readonly/index.js`
**Scope**: `gmail.readonly`
**Allowed**: Read messages, search, list labels, get attachments
**Blocked**: Send, delete, modify labels, create drafts

Key methods:
- `listMessages(query, maxResults)` - Search emails
- `getMessage(id)` - Get specific email
- `getAttachment(messageId, attachmentId)` - Download attachment (read-only)

### Calendar Read-Only

**File**: `skills/calendar-readonly/index.js`
**Scope**: `calendar.events.readonly`
**Allowed**: List events, get event details, search calendar
**Blocked**: Create, update, delete events, respond to invitations

Key methods:
- `listEvents(timeMin, timeMax)` - Get events in range
- `getEvent(id)` - Get specific event
- `searchEvents(query)` - Search calendar

### Memory Search

**File**: `skills/memory-search/index.js`
**Storage**: `~/.openclaw/memory/` (SQLite + embeddings)
**Retention**: 90 days (configurable)

Key methods:
- `searchMessages(query, maxResults)` - Semantic search
- `getConversation(groupId, startDate, endDate)` - Get chat history
- `reindex()` - Rebuild search index

## Troubleshooting

### WhatsApp QR Code Not Appearing

```bash
rm -rf ~/.openclaw/whatsapp-session
openclaw start --force-qr
```

### OAuth "Access Denied" Error

Check scopes in Google Cloud Console:
1. Go to APIs & Services > Credentials
2. Edit OAuth client
3. Verify authorized redirect URIs include: `http://localhost:3000/oauth/callback`

### Memory Search Returns No Results

```bash
# Check if memory is being stored
ls -lh ~/.openclaw/memory/

# Reindex
openclaw memory reindex

# Check logs
tail -f ~/.openclaw/logs/openclaw.log | grep memory
```

### Security Validation Fails

```bash
# Run detailed scan
node scripts/verify-security.js --verbose

# Check specific skill
node scripts/verify-security.js --skill gmail-readonly

# View violations
cat ~/.openclaw/logs/security-violations.log
```

## Code Style and Conventions

### Configuration Files

- Use JSON with comments removed (strict JSON)
- Indent with 2 spaces
- Keep arrays/objects sorted alphabetically where reasonable
- Use explicit `true`/`false` (not `1`/`0`)

### Skill Code

- Use ES6+ syntax (async/await, arrow functions)
- Validate all inputs
- Throw errors for blocked operations
- Log all API calls to audit log
- Include JSDoc comments for public methods

### Security Practices

- Never log credentials or tokens
- Always validate operation against allowed list
- Use environment variables for secrets
- Encrypt sensitive data at rest
- Implement rate limiting

## File Locations

### Configuration
- `openclaw.json` - Main config (in repo)
- `.env` - Secrets (NOT in repo, in .gitignore)

### Runtime Data
- `~/.openclaw/credentials/` - OAuth tokens (encrypted)
- `~/.openclaw/memory/` - Chat history database
- `~/.openclaw/logs/` - Application logs
- `~/.openclaw/whatsapp-session/` - WhatsApp session

### Documentation
- `README.md` - User guide
- `SECURITY.md` - Security documentation
- `docs/WHATSAPP_SETUP.md` - WhatsApp setup guide
- `docs/GOOGLE_OAUTH_GUIDE.md` - OAuth setup guide

## Important Notes

1. **Never Commit Credentials**: The `.env` file and `~/.openclaw/credentials/` are in `.gitignore`
2. **Security First**: Always run `node scripts/verify-security.js` before committing
3. **Read-Only Promise**: This project's core constraint is read-only access - never violate this
4. **Audit Everything**: All API calls are logged to `~/.openclaw/logs/audit.log`
5. **WhatsApp Session**: The session is device-specific and cannot be shared

## Getting Help

- Check logs first: `~/.openclaw/logs/openclaw.log`
- Run security scan: `node scripts/verify-security.js`
- Review documentation in `docs/`
- Check OpenClaw docs: https://openclaw.dev/docs (if available)
