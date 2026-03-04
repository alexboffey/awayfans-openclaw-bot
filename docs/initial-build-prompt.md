Act as an expert systems engineer specializing in OpenClaw (formerly ClawdBot). I want to build a local AI gateway that I can interact with via WhatsApp.

### PROJECT GOALS
1. Setup OpenClaw to connect to my WhatsApp account.
2. Enable the bot to be active in specific WhatsApp groups.
3. Integrate Google Search, Gmail, Google Calendar, and Instagram.

### STRICT SECURITY CONSTRAINTS (READ-ONLY)
This bot MUST NOT have write access to my personal accounts. Implement the following:
- Gmail: Access via 'gmail.readonly' scope only. The bot can summarize emails but never send or delete them.
- Calendar: Access via 'calendar.events.readonly' scope only. The bot can check my schedule but never add/edit events.
- Instagram: Access via 'instagram_basic' only. No publishing permissions.
- Hardcoded Safety: Scan all skill code for 'write', 'post', 'delete', or 'send' functions and remove them from the skill definitions entirely.

### FUNCTIONAL REQUIREMENTS
- Web Search: Install and configure the 'brave-search' or 'tavily' skill.
- History Access: Configure the WhatsApp channel to have a 'historyLimit' of at least 100 messages to allow context retrieval.
- Memory: Enable the 'session-memory' hook so I can ask about past group conversations (e.g., "What did we plan last week?").

### YOUR TASK
1. Draft the `openclaw.json` configuration file with the correct WhatsApp group white-listing logic.
2. Generate a setup script or guide to obtain the correct Google OAuth credentials with restricted Read-Only scopes.
3. Implement a custom skill or hook that allows the bot to search through the local `~/.openclaw/memory/` logs to answer questions about past group chats.
4. Verify the filesystem structure and ensure all "Write" capabilities are disabled in the installed skills.

Please start by outlining the project structure and then proceed to generate the configuration files.
