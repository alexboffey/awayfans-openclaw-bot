# WhatsApp Setup Guide

This guide will help you connect OpenClaw to your WhatsApp account using the WhatsApp Web multi-device protocol.

## Prerequisites

- A WhatsApp account with an active phone number
- WhatsApp installed on your mobile device
- OpenClaw installed and configured
- Internet connection

## How It Works

OpenClaw uses the **WhatsApp Web Multi-Device** protocol to connect to your WhatsApp account:

1. OpenClaw acts as a "linked device" (like WhatsApp Desktop)
2. You scan a QR code with your mobile WhatsApp app
3. The session is saved locally in `~/.openclaw/whatsapp-session/`
4. The bot can then send and receive messages via WhatsApp

**Important**: This is NOT a separate WhatsApp Business API - it uses your personal WhatsApp account.

## Step-by-Step Setup

### 1. Configure WhatsApp Channel

Edit `openclaw.json` to enable the WhatsApp channel (already configured by default):

```json
{
  "channels": [
    {
      "type": "whatsapp",
      "name": "primary-whatsapp",
      "enabled": true,
      "config": {
        "sessionPath": "~/.openclaw/whatsapp-session",
        "historyLimit": 150,
        "groupWhitelistMode": true,
        "rejectUnknownGroups": true
      }
    }
  ]
}
```

### 2. Start OpenClaw

```bash
openclaw start
```

On first run, you'll see a QR code displayed in your terminal.

### 3. Scan QR Code

1. Open WhatsApp on your mobile device
2. Go to **Settings** > **Linked Devices**
3. Tap **Link a Device**
4. Scan the QR code shown in your terminal

![WhatsApp Linked Devices](https://i.imgur.com/whatsapp-linked.png)

### 4. Wait for Connection

After scanning, you should see:

```
✅ WhatsApp connected successfully
📱 Device: Chrome (Linux)
📞 Phone: +1234567890
```

The session is now saved and you won't need to scan the QR code again (unless you log out or the session expires).

### 5. Test the Connection

Send a message to yourself or a test group:

```
Hello, this is a test message from OpenClaw!
```

The bot should respond based on your configured AI model.

## Configuring Group Whitelist

### Why Use a Whitelist?

The whitelist ensures the bot only responds in approved groups, preventing:
- Accidental responses in unintended groups
- Privacy concerns from the bot reading all your messages
- Rate limiting from responding to too many groups

### Get Group IDs

To get the IDs of your WhatsApp groups:

```bash
openclaw groups list
```

This will output:

```
Available WhatsApp Groups:
--------------------------
1. Family Group
   ID: 123456789012345678@g.us
   Participants: 8

2. Work Team
   ID: 987654321098765432@g.us
   Participants: 12

3. Book Club
   ID: 111222333444555666@g.us
   Participants: 5
```

### Add Groups to Whitelist

Edit `openclaw.json`:

```json
{
  "channels": [
    {
      "type": "whatsapp",
      "config": {
        "allowedGroups": [
          {
            "id": "123456789012345678@g.us",
            "name": "Family Group",
            "description": "Main family chat"
          },
          {
            "id": "987654321098765432@g.us",
            "name": "Work Team",
            "description": "Work project discussions"
          }
        ],
        "groupWhitelistMode": true,
        "rejectUnknownGroups": true
      }
    }
  ]
}
```

### Restart OpenClaw

```bash
openclaw restart
```

The bot will now only respond in the whitelisted groups.

## Configuring Personal Contacts

You can also allow the bot to respond to specific personal contacts:

```json
{
  "config": {
    "allowedContacts": [
      {
        "id": "1234567890@c.us",
        "name": "John Doe",
        "description": "Personal account"
      }
    ]
  }
}
```

To get contact IDs:

```bash
openclaw contacts list
```

## Advanced Configuration

### Mention-Only Mode

Require the bot to be @mentioned in groups:

```json
{
  "config": {
    "mentionTriggerOnly": true
  }
}
```

Now the bot will only respond when explicitly mentioned:

```
@OpenClaw what's the weather today?
```

### Response Delay

Add a delay before responding (to appear more human):

```json
{
  "config": {
    "responseDelay": 2000
  }
}
```

### History Limit

Control how many previous messages the bot can see for context:

```json
{
  "config": {
    "historyLimit": 150
  }
}
```

Higher values give more context but use more tokens.

### QR Code Timeout

Adjust how long the QR code is valid:

```json
{
  "config": {
    "qrTimeout": 60000
  }
}
```

## Troubleshooting

### QR Code Not Appearing

```bash
# Clear session and force new QR code
rm -rf ~/.openclaw/whatsapp-session
openclaw start --force-qr
```

### "Session Closed" Error

This happens if you log out from WhatsApp mobile:

1. Delete the session: `rm -rf ~/.openclaw/whatsapp-session`
2. Restart OpenClaw: `openclaw start`
3. Scan the new QR code

### Bot Not Responding in Groups

Check the following:

1. **Is the group whitelisted?**
   ```bash
   grep -A5 "allowedGroups" openclaw.json
   ```

2. **Is mention-only mode enabled?**
   - If yes, make sure to @mention the bot

3. **Check logs:**
   ```bash
   tail -f ~/.openclaw/logs/openclaw.log
   ```

### Rate Limiting

WhatsApp may rate-limit if you send too many messages:

- **Personal account limit**: ~1000 messages/day
- **Group limit**: ~100 messages/hour per group

Configure rate limiting in `openclaw.json`:

```json
{
  "rateLimit": {
    "enabled": true,
    "maxRequestsPerMinute": 30,
    "maxRequestsPerHour": 500
  }
}
```

### Connection Drops

If the connection drops frequently:

1. Check your internet connection
2. Ensure WhatsApp mobile app is online
3. Restart OpenClaw:
   ```bash
   openclaw restart
   ```

### Multi-Device Limit

WhatsApp allows up to 4 linked devices. If you reach the limit:

1. Go to WhatsApp mobile > Settings > Linked Devices
2. Remove unused devices
3. Link OpenClaw again

## Security Best Practices

### Session Security

The WhatsApp session is stored in `~/.openclaw/whatsapp-session/`:

```bash
# Ensure proper permissions
chmod 700 ~/.openclaw/whatsapp-session
```

**Never** share this directory - it contains your WhatsApp session keys.

### Backup Session

To backup your session (for moving to another machine):

```bash
# Backup
tar -czf whatsapp-session-backup.tar.gz ~/.openclaw/whatsapp-session

# Restore
tar -xzf whatsapp-session-backup.tar.gz -C ~/
```

### Revoke Access

To revoke OpenClaw's access to WhatsApp:

1. Open WhatsApp mobile
2. Go to Settings > Linked Devices
3. Find "Chrome (Linux)" or similar
4. Tap and select "Log Out"

Then delete the local session:

```bash
rm -rf ~/.openclaw/whatsapp-session
```

## Logging and Monitoring

### Enable WhatsApp-Specific Logs

Edit `openclaw.json`:

```json
{
  "logging": {
    "level": "debug",
    "channels": {
      "whatsapp": {
        "enabled": true,
        "logLevel": "info",
        "logPath": "~/.openclaw/logs/whatsapp.log"
      }
    }
  }
}
```

### View WhatsApp Logs

```bash
# Live logs
tail -f ~/.openclaw/logs/whatsapp.log

# Search for errors
grep "ERROR" ~/.openclaw/logs/whatsapp.log

# View connection status
grep "connected" ~/.openclaw/logs/whatsapp.log
```

## WhatsApp Terms of Service

**Important**: Ensure you comply with WhatsApp's Terms of Service:

- This bot uses your personal WhatsApp account
- Do not use it for spam or unsolicited messages
- Do not use it for commercial purposes without proper authorization
- Respect WhatsApp's rate limits

WhatsApp may ban accounts that violate their terms.

## FAQ

**Q: Can I use this with WhatsApp Business?**
A: Yes, but you'll need to use the WhatsApp Business API separately. This guide is for personal WhatsApp accounts.

**Q: Will this work on multiple devices?**
A: Yes, WhatsApp multi-device allows up to 4 linked devices simultaneously.

**Q: Can I run multiple OpenClaw instances with different WhatsApp accounts?**
A: Yes, use different `sessionPath` values in the configuration.

**Q: Does the bot need my phone to be online?**
A: No, WhatsApp multi-device works independently. Your phone can be offline.

**Q: How do I unlink the bot?**
A: Go to WhatsApp mobile > Settings > Linked Devices > Select the device > Log Out.

## Next Steps

- Configure Google OAuth: [GOOGLE_OAUTH_GUIDE.md](GOOGLE_OAUTH_GUIDE.md)
- Set up web search with Brave API
- Enable memory search for past conversations
- Read the main [README.md](../README.md) for usage examples

## Support

If you encounter issues:

1. Check the logs: `~/.openclaw/logs/`
2. Run security verification: `node scripts/verify-security.js`
3. Review OpenClaw documentation
4. Create an issue on GitHub
