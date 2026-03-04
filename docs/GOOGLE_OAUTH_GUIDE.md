# Google OAuth Setup Guide (Read-Only)

This guide provides detailed instructions for setting up Google OAuth with **read-only** access to Gmail and Google Calendar.

## Important Security Notice

🔒 This setup uses **READ-ONLY** OAuth scopes:
- **Gmail**: `https://www.googleapis.com/auth/gmail.readonly`
- **Calendar**: `https://www.googleapis.com/auth/calendar.events.readonly`

The bot will **NEVER** be able to:
- Send or delete emails
- Create or modify calendar events
- Access other Google services

## Prerequisites

- A Google account (Gmail)
- Access to Google Cloud Console
- Node.js installed
- OpenClaw configured

## Quick Setup

For a guided setup, run:

```bash
./scripts/setup-google-oauth.sh
```

This script will walk you through the process interactively. Follow the steps below for manual setup.

---

## Manual Setup

### Step 1: Create Google Cloud Project

1. Go to [Google Cloud Console](https://console.cloud.google.com/)

2. Click **Select a Project** (top bar) → **New Project**

3. Enter project details:
   - **Project name**: `OpenClaw Bot` (or any name)
   - **Organization**: Leave as default
   - Click **Create**

4. Wait for the project to be created (takes ~30 seconds)

5. Select your new project from the project dropdown

### Step 2: Enable Required APIs

#### Enable Gmail API

1. Go to [Gmail API Page](https://console.cloud.google.com/apis/library/gmail.googleapis.com)

2. Ensure your project is selected (check top bar)

3. Click **Enable**

4. Wait for the API to be enabled (~10 seconds)

#### Enable Google Calendar API

1. Go to [Calendar API Page](https://console.cloud.google.com/apis/library/calendar-json.googleapis.com)

2. Click **Enable**

3. Wait for the API to be enabled

### Step 3: Configure OAuth Consent Screen

1. Go to [OAuth Consent Screen](https://console.cloud.google.com/apis/credentials/consent)

2. Select **External** user type

   > **Note**: Choose "Internal" only if using Google Workspace (organization email)

3. Click **Create**

4. Fill in **App Information**:
   ```
   App name: OpenClaw Bot
   User support email: your-email@gmail.com
   Developer contact email: your-email@gmail.com
   ```

5. Leave **App domain** section empty (optional for testing)

6. Click **Save and Continue**

7. **Scopes** page:
   - Click **Add or Remove Scopes**
   - In the filter box, search for: `gmail.readonly`
   - Check the box for: `https://www.googleapis.com/auth/gmail.readonly`
   - Search for: `calendar.events.readonly`
   - Check the box for: `https://www.googleapis.com/auth/calendar.events.readonly`
   - Click **Update**
   - Click **Save and Continue**

   ⚠️ **CRITICAL**: Ensure you select ONLY the read-only scopes:
   - ✅ `gmail.readonly`
   - ✅ `calendar.events.readonly`
   - ❌ DO NOT select `gmail.send`, `gmail.modify`, or full `calendar` scope

8. **Test users** page:
   - Click **Add Users**
   - Enter your Gmail address
   - Click **Add**
   - Click **Save and Continue**

9. **Summary** page:
   - Review your configuration
   - Click **Back to Dashboard**

### Step 4: Create OAuth Client ID

1. Go to [Credentials](https://console.cloud.google.com/apis/credentials)

2. Click **Create Credentials** → **OAuth client ID**

3. Select **Application type**: **Desktop app**

4. Enter **Name**: `OpenClaw Desktop Client`

5. Click **Create**

6. A dialog will appear with your Client ID and Client Secret

7. Click **Download JSON**

   This downloads a file named `client_secret_XXXXX.json`

8. **Save this file securely** - you'll need it in the next step

### Step 5: Configure OpenClaw

#### Option A: Using the Setup Script (Recommended)

```bash
./scripts/setup-google-oauth.sh
```

When prompted, provide the path to your downloaded JSON file.

#### Option B: Manual Configuration

1. **Copy the credentials file**:

   ```bash
   mkdir -p ~/.openclaw/credentials
   cp ~/Downloads/client_secret_*.json ~/.openclaw/credentials/google-oauth.json
   chmod 600 ~/.openclaw/credentials/google-oauth.json
   ```

2. **Extract Client ID and Secret**:

   ```bash
   # View the credentials
   cat ~/.openclaw/credentials/google-oauth.json
   ```

3. **Update `.env` file**:

   ```bash
   # Edit .env
   nano .env
   ```

   Add or update these lines:

   ```env
   GOOGLE_CLIENT_ID=your-client-id-here.apps.googleusercontent.com
   GOOGLE_CLIENT_SECRET=your-client-secret-here
   GOOGLE_REDIRECT_URI=http://localhost:3000/oauth/callback
   ```

### Step 6: Complete OAuth Flow

1. **Start OpenClaw**:

   ```bash
   openclaw start
   ```

2. **Authorize Gmail**:

   ```bash
   openclaw integrations auth gmail-readonly
   ```

   This will:
   - Open a browser window
   - Ask you to sign in to Google
   - Show a consent screen
   - Request read-only access to Gmail

3. **Review the permissions**:

   You should see:
   ```
   OpenClaw Bot wants to:
   ✅ View your email messages and settings
   ```

   **DO NOT proceed if you see**:
   ```
   ❌ Send email on your behalf
   ❌ Delete your email
   ```

4. **Click "Allow"**

5. **Repeat for Calendar**:

   ```bash
   openclaw integrations auth calendar-readonly
   ```

   You should see:
   ```
   OpenClaw Bot wants to:
   ✅ View events on all your calendars
   ```

   **DO NOT proceed if you see**:
   ```
   ❌ Create, edit, or delete events
   ```

6. **Click "Allow"**

7. **Verify tokens were saved**:

   ```bash
   ls -lh ~/.openclaw/credentials/
   ```

   You should see:
   ```
   -rw------- gmail-token.json
   -rw------- calendar-token.json
   -rw------- google-oauth.json
   ```

### Step 7: Verify Read-Only Access

Run the security verification script:

```bash
node scripts/verify-security.js
```

This will check:
- ✅ OAuth scopes are read-only
- ✅ No write operations in skill code
- ✅ Configuration enforces read-only mode

Expected output:

```
✅ Gmail integration uses read-only scope
✅ Calendar integration uses read-only scope
✅ SECURITY VERIFICATION PASSED
```

If you see any errors, **STOP** and fix them before proceeding.

---

## Testing the Integration

### Test Gmail Access

```bash
# List recent emails
openclaw integrations test gmail-readonly --operation list --params '{"maxResults": 5}'

# Search emails
openclaw integrations test gmail-readonly --operation search --params '{"query": "from:noreply@example.com"}'
```

### Test Calendar Access

```bash
# List today's events
openclaw integrations test calendar-readonly --operation list

# Search events
openclaw integrations test calendar-readonly --operation search --params '{"query": "meeting"}'
```

---

## Troubleshooting

### Error: "Access denied"

**Cause**: Your Google account may require app verification.

**Solution**:
1. Go to [OAuth Consent Screen](https://console.cloud.google.com/apis/credentials/consent)
2. Click "Publish App"
3. Follow verification process (may take 1-5 days)

**Workaround for testing**:
- Add your email as a test user
- Continue with "unsafe app" warning during OAuth

### Error: "Invalid redirect URI"

**Cause**: Redirect URI mismatch.

**Solution**:
1. Edit your OAuth client in Google Cloud Console
2. Add authorized redirect URIs:
   ```
   http://localhost:3000/oauth/callback
   http://127.0.0.1:3000/oauth/callback
   ```
3. Save and retry OAuth flow

### Error: "Insufficient permissions"

**Cause**: Wrong OAuth scopes.

**Solution**:
1. Revoke existing tokens:
   ```bash
   openclaw integrations revoke gmail-readonly
   openclaw integrations revoke calendar-readonly
   ```
2. Go to [OAuth Consent Screen](https://console.cloud.google.com/apis/credentials/consent)
3. Verify ONLY read-only scopes are selected
4. Redo OAuth flow from Step 6

### Error: "Credentials not found"

**Cause**: OAuth credentials file missing.

**Solution**:
```bash
# Check if file exists
ls -lh ~/.openclaw/credentials/google-oauth.json

# If missing, re-download from Google Cloud Console
```

### Tokens Expired

OAuth tokens auto-refresh, but if you see "invalid_grant":

```bash
# Revoke and re-authorize
openclaw integrations revoke gmail-readonly
openclaw integrations auth gmail-readonly
```

---

## Token Management

### Token Locations

```
~/.openclaw/credentials/
├── google-oauth.json      # OAuth client credentials
├── gmail-token.json       # Gmail access & refresh tokens
└── calendar-token.json    # Calendar access & refresh tokens
```

### Token Security

```bash
# Ensure proper permissions
chmod 700 ~/.openclaw/credentials
chmod 600 ~/.openclaw/credentials/*.json
```

### Revoke Access

To revoke bot access to your Google account:

**Method 1: Via OpenClaw**
```bash
openclaw integrations revoke gmail-readonly
openclaw integrations revoke calendar-readonly
```

**Method 2: Via Google Account**
1. Go to [Google Account Permissions](https://myaccount.google.com/permissions)
2. Find "OpenClaw Bot"
3. Click "Remove Access"

### Backup Tokens

```bash
# Backup (useful for migrating to another machine)
tar -czf google-tokens-backup.tar.gz ~/.openclaw/credentials/

# Restore
tar -xzf google-tokens-backup.tar.gz -C ~/
chmod 600 ~/.openclaw/credentials/*.json
```

---

## Advanced Configuration

### Custom Port

If port 3000 is in use:

1. Edit `.env`:
   ```env
   OPENCLAW_PORT=8080
   GOOGLE_REDIRECT_URI=http://localhost:8080/oauth/callback
   ```

2. Update OAuth client in Google Cloud Console:
   - Add `http://localhost:8080/oauth/callback` to redirect URIs

### Using Google Workspace

If using a Google Workspace account:

1. Choose "Internal" user type in OAuth consent screen
2. Skip test users step
3. All organization users will have access

### Multiple Google Accounts

To use multiple accounts:

1. Create separate token files for each account
2. Update `openclaw.json`:
   ```json
   {
     "integrations": [
       {
         "name": "gmail-readonly-account1",
         "config": {
           "tokenPath": "~/.openclaw/credentials/gmail-token-account1.json"
         }
       },
       {
         "name": "gmail-readonly-account2",
         "config": {
           "tokenPath": "~/.openclaw/credentials/gmail-token-account2.json"
         }
       }
     ]
   }
   ```

---

## Security Best Practices

### Scope Verification

Always verify scopes before authorizing:

```bash
# Check token scopes
cat ~/.openclaw/credentials/gmail-token.json | jq .scope
cat ~/.openclaw/credentials/calendar-token.json | jq .scope
```

Expected output:

```json
"https://www.googleapis.com/auth/gmail.readonly"
"https://www.googleapis.com/auth/calendar.events.readonly"
```

### Regular Audits

Monthly security checklist:

- [ ] Review [Google Account Permissions](https://myaccount.google.com/permissions)
- [ ] Check `~/.openclaw/logs/audit.log` for suspicious activity
- [ ] Run `node scripts/verify-security.js`
- [ ] Verify scopes haven't changed

### API Quotas

Google APIs have usage limits:

- **Gmail API**: 1 billion quota units/day (read = 5 units)
- **Calendar API**: 1 million queries/day

Monitor usage:
1. Go to [API Dashboard](https://console.cloud.google.com/apis/dashboard)
2. Select your project
3. View quota usage

---

## FAQ

**Q: Why do I see "This app isn't verified" warning?**
A: This is normal for personal apps. Click "Advanced" → "Go to OpenClaw Bot (unsafe)" during testing.

**Q: Can I use this in production?**
A: For production, submit your app for verification via Google Cloud Console.

**Q: How often do tokens expire?**
A: Access tokens expire every 1 hour, but refresh tokens auto-renew them.

**Q: What if I accidentally select write scopes?**
A: Immediately revoke access and redo OAuth with correct scopes. Run `node scripts/verify-security.js` to detect this.

**Q: Can I share my OAuth credentials?**
A: **NO**. Credentials are specific to your Google Cloud project and should never be shared.

---

## Next Steps

- [WhatsApp Setup Guide](WHATSAPP_SETUP.md)
- [Main README](../README.md)
- [Security Documentation](../SECURITY.md)

---

## Support

For issues with Google OAuth setup:

1. Check [Google OAuth Documentation](https://developers.google.com/identity/protocols/oauth2)
2. Review logs: `~/.openclaw/logs/openclaw.log`
3. Run security verification: `node scripts/verify-security.js`
4. Create an issue on GitHub
