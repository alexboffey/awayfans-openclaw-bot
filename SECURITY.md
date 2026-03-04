# Security Documentation

## 🔒 Read-Only Architecture

This OpenClaw bot is designed with **defense in depth** to ensure it can NEVER write, send, post, or modify data in your personal accounts.

## Security Layers

### Layer 1: OAuth Scopes (Google Services)

#### Gmail
- **Scope Used**: `https://www.googleapis.com/auth/gmail.readonly`
- **Permissions**: Read email messages, attachments, labels
- **Blocked**: Send email, delete email, modify labels, create drafts

#### Google Calendar
- **Scope Used**: `https://www.googleapis.com/auth/calendar.events.readonly`
- **Permissions**: Read calendar events, attendees, reminders
- **Blocked**: Create events, update events, delete events, respond to invitations

### Layer 2: API Permissions (Instagram)

#### Instagram Basic Display
- **Scope Used**: `instagram_basic`
- **Permissions**: Read basic profile info, media
- **Blocked**: Post photos/videos, delete media, modify profile, comment

### Layer 3: Skill-Level Enforcement

All custom skills have write operations removed at the code level:

```javascript
// ✅ ALLOWED operations
const ALLOWED_OPERATIONS = ['read', 'get', 'list', 'search', 'fetch'];

// ❌ BLOCKED operations
const BLOCKED_OPERATIONS = [
  'write', 'send', 'post', 'delete', 'create',
  'update', 'modify', 'insert', 'remove', 'patch'
];
```

### Layer 4: Runtime Validation

The `security-validator` hook inspects all API calls:

```json
{
  "security-validator": {
    "enabled": true,
    "type": "pre-execution",
    "config": {
      "blockedOperations": ["write", "send", "post", "delete"],
      "logViolations": true
    }
  }
}
```

### Layer 5: Configuration Enforcement

```json
{
  "security": {
    "readOnlyMode": true,
    "enableSandbox": true,
    "blockedFileSystemPaths": ["~/.openclaw/credentials"]
  }
}
```

## Verification Process

### Automated Security Scan

Run before first use and after any updates:

```bash
node scripts/verify-security.js
```

This script:
1. ✅ Scans all skill files for blocked operations
2. ✅ Verifies OAuth scopes are read-only
3. ✅ Checks configuration for write permissions
4. ✅ Validates API endpoint usage
5. ✅ Reports any security violations

### Manual Verification Checklist

- [ ] Gmail OAuth uses only `gmail.readonly` scope
- [ ] Calendar OAuth uses only `calendar.events.readonly` scope
- [ ] Instagram uses only `instagram_basic` scope
- [ ] No `send`, `post`, `create`, `delete` methods in skill code
- [ ] `readOnlyMode: true` in openclaw.json
- [ ] Security audit logging enabled
- [ ] Rate limiting configured

## Audit Trail

All API calls are logged to `~/.openclaw/logs/audit.log`:

```json
{
  "timestamp": "2026-03-04T10:30:00Z",
  "operation": "gmail.read",
  "user": "whatsapp:+1234567890",
  "resource": "message:12345",
  "status": "allowed",
  "details": "Read email subject and snippet"
}
```

Blocked operations are logged to `~/.openclaw/logs/security-violations.log`:

```json
{
  "timestamp": "2026-03-04T10:31:00Z",
  "operation": "gmail.send",
  "user": "whatsapp:+1234567890",
  "status": "BLOCKED",
  "reason": "Write operation not allowed in read-only mode",
  "callStack": "..."
}
```

## Google OAuth Security

### Credentials Storage

- **Location**: `~/.openclaw/credentials/` (chmod 600)
- **Encryption**: Credentials are encrypted at rest
- **Access**: Only the OpenClaw process can read these files

### Token Refresh

OAuth tokens are automatically refreshed without requiring re-authentication:
- Access tokens expire every 1 hour
- Refresh tokens are long-lived
- All refreshes are logged

### Revocation

To revoke access:

```bash
# Revoke Google OAuth tokens
openclaw integrations revoke gmail-readonly
openclaw integrations revoke calendar-readonly

# Or manually at: https://myaccount.google.com/permissions
```

## Instagram Security

### Access Token

- **Type**: Long-lived user access token (60 days)
- **Permissions**: `instagram_basic` only (read profile and media)
- **Refresh**: Automatic refresh before expiration
- **Revocation**: Via Facebook App Settings

### Rate Limits

Instagram API limits:
- 200 requests per hour (per user)
- Built-in rate limiting in openclaw.json

## WhatsApp Security

### Session Security

- **Storage**: `~/.openclaw/whatsapp-session/` (chmod 700)
- **Encryption**: Session data encrypted with device key
- **Multi-device**: Uses WhatsApp Multi-Device architecture

### Group Whitelist

Only responds to whitelisted groups:

```json
{
  "groupWhitelistMode": true,
  "rejectUnknownGroups": true,
  "allowedGroups": [
    {"id": "123456789@g.us", "name": "Trusted Group"}
  ]
}
```

### Message Filtering

- Personal messages require contact whitelist
- Group messages require group whitelist
- Unknown contacts/groups are ignored (logged only)

## Memory Security

### Local Storage

Chat history is stored locally:
- **Path**: `~/.openclaw/memory/`
- **Format**: Encrypted SQLite database
- **Retention**: 90 days (configurable)
- **Max Size**: 100MB (auto-cleanup)

### Search Privacy

Memory searches stay local:
- No data sent to external services
- Semantic search uses local embeddings
- Full-text search via SQLite FTS5

## Network Security

### Outbound Connections

Only connects to:
- ✅ Anthropic API (claude.ai)
- ✅ Google APIs (googleapis.com)
- ✅ Instagram Graph API (graph.instagram.com)
- ✅ Brave Search API (api.search.brave.com)
- ✅ WhatsApp Web (web.whatsapp.com)

### TLS/SSL

All API connections use:
- TLS 1.3
- Certificate pinning (where supported)
- HSTS enforcement

## Incident Response

### If Credentials Are Compromised

1. **Immediate Actions**:
   ```bash
   # Stop the bot
   openclaw stop

   # Revoke all OAuth tokens
   openclaw integrations revoke --all

   # Remove credentials
   rm -rf ~/.openclaw/credentials/
   ```

2. **Google Account**:
   - Visit: https://myaccount.google.com/permissions
   - Revoke "OpenClaw Bot" access
   - Change Google password if needed

3. **Instagram**:
   - Visit: https://www.instagram.com/accounts/manage_access/
   - Revoke access for your app
   - Regenerate access token

4. **WhatsApp**:
   - Open WhatsApp > Linked Devices
   - Remove the bot's linked session
   - Delete `~/.openclaw/whatsapp-session/`

5. **Re-setup**:
   ```bash
   ./scripts/setup-google-oauth.sh
   openclaw start
   ```

### Monitoring

Watch for security violations:
```bash
tail -f ~/.openclaw/logs/security-violations.log
```

Set up alerts:
```bash
# Add to crontab for email alerts
*/15 * * * * grep "BLOCKED" ~/.openclaw/logs/security-violations.log && mail -s "Security Alert" you@example.com
```

## Compliance

### GDPR Considerations

- All data processed locally (no cloud storage)
- Right to erasure: `rm -rf ~/.openclaw/memory/`
- Data portability: Export via `openclaw memory export`

### API Terms of Service

Ensure compliance with:
- [Google API Terms](https://developers.google.com/terms)
- [Instagram Platform Policy](https://developers.facebook.com/policy/)
- [WhatsApp Terms](https://www.whatsapp.com/legal/terms-of-service)
- [Brave Search API Terms](https://brave.com/search/api/)

## Best Practices

1. **Regular Updates**: Run `openclaw update` monthly
2. **Audit Reviews**: Check audit logs weekly
3. **Credential Rotation**: Regenerate API keys quarterly
4. **Backup**: Backup `~/.openclaw/` weekly (exclude credentials)
5. **Monitoring**: Set up alerts for security violations
6. **Access Review**: Review Google/Instagram permissions monthly

## Contact

For security concerns: [Create an issue](https://github.com/yourusername/awayfans-openclaw-bot/issues) with label `security`.

**DO NOT** include credentials, tokens, or sensitive data in issues.
