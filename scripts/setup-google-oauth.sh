#!/bin/bash
set -e

# Google OAuth Setup Script for Read-Only Access
# This script guides you through setting up Google OAuth credentials with READ-ONLY scopes

echo "🔐 Google OAuth Setup (Read-Only Mode)"
echo "======================================="
echo ""

# Color codes
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

# Check if credentials directory exists
mkdir -p ~/.openclaw/credentials
chmod 700 ~/.openclaw/credentials

echo -e "${BLUE}This script will help you set up Google OAuth with READ-ONLY access.${NC}"
echo ""
echo -e "${YELLOW}SECURITY REMINDER:${NC}"
echo "  • Gmail: Read-only access (cannot send/delete emails)"
echo "  • Calendar: Read-only access (cannot create/modify events)"
echo ""

# Step 1: Google Cloud Console Setup
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 1: Create Google Cloud Project"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "1. Go to: ${BLUE}https://console.cloud.google.com/${NC}"
echo "2. Create a new project (or select existing)"
echo "3. Name it: 'OpenClaw Bot' or similar"
echo ""
read -p "Press ENTER when you've created the project..."
echo ""

# Step 2: Enable APIs
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 2: Enable Required APIs"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Enable these APIs in your project:"
echo ""
echo "  1. Gmail API"
echo "     ${BLUE}https://console.cloud.google.com/apis/library/gmail.googleapis.com${NC}"
echo ""
echo "  2. Google Calendar API"
echo "     ${BLUE}https://console.cloud.google.com/apis/library/calendar-json.googleapis.com${NC}"
echo ""
read -p "Press ENTER when you've enabled both APIs..."
echo ""

# Step 3: Create OAuth Credentials
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 3: Create OAuth 2.0 Credentials"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "1. Go to: ${BLUE}https://console.cloud.google.com/apis/credentials${NC}"
echo "2. Click 'Create Credentials' → 'OAuth client ID'"
echo "3. If prompted, configure OAuth consent screen:"
echo "   - User Type: External"
echo "   - App name: OpenClaw Bot"
echo "   - User support email: your-email@example.com"
echo "   - Scopes: Add these READ-ONLY scopes:"
echo "     ${YELLOW}https://www.googleapis.com/auth/gmail.readonly${NC}"
echo "     ${YELLOW}https://www.googleapis.com/auth/calendar.events.readonly${NC}"
echo "   - Test users: Add your Google account email"
echo ""
echo "4. Create OAuth client ID:"
echo "   - Application type: Desktop app"
echo "   - Name: OpenClaw Desktop Client"
echo ""
echo "5. Download the JSON credentials file"
echo ""
read -p "Press ENTER when you've downloaded the credentials JSON file..."
echo ""

# Step 4: Save Credentials
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 4: Save Credentials"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Please provide the path to your downloaded credentials JSON file:"
read -p "Path: " CRED_PATH

# Expand ~ to home directory
CRED_PATH="${CRED_PATH/#\~/$HOME}"

if [ ! -f "$CRED_PATH" ]; then
    echo -e "${RED}❌ File not found: $CRED_PATH${NC}"
    exit 1
fi

# Copy credentials
cp "$CRED_PATH" ~/.openclaw/credentials/google-oauth.json
chmod 600 ~/.openclaw/credentials/google-oauth.json

echo -e "${GREEN}✅ Credentials saved to ~/.openclaw/credentials/google-oauth.json${NC}"
echo ""

# Step 5: Extract Client ID and Secret
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 5: Update .env File"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Check if jq is available
if command -v jq >/dev/null 2>&1; then
    # Extract using jq
    CLIENT_ID=$(jq -r '.installed.client_id // .web.client_id' ~/.openclaw/credentials/google-oauth.json)
    CLIENT_SECRET=$(jq -r '.installed.client_secret // .web.client_secret' ~/.openclaw/credentials/google-oauth.json)

    echo "Extracted credentials:"
    echo "  Client ID: ${GREEN}${CLIENT_ID}${NC}"
    echo "  Client Secret: ${GREEN}${CLIENT_SECRET:0:10}...${NC}"
    echo ""

    # Update .env file
    if [ -f ".env" ]; then
        # Backup .env
        cp .env .env.backup

        # Update or add credentials
        if grep -q "GOOGLE_CLIENT_ID=" .env; then
            # macOS and Linux compatible sed
            if [[ "$OSTYPE" == "darwin"* ]]; then
                sed -i '' "s|GOOGLE_CLIENT_ID=.*|GOOGLE_CLIENT_ID=$CLIENT_ID|" .env
                sed -i '' "s|GOOGLE_CLIENT_SECRET=.*|GOOGLE_CLIENT_SECRET=$CLIENT_SECRET|" .env
            else
                sed -i "s|GOOGLE_CLIENT_ID=.*|GOOGLE_CLIENT_ID=$CLIENT_ID|" .env
                sed -i "s|GOOGLE_CLIENT_SECRET=.*|GOOGLE_CLIENT_SECRET=$CLIENT_SECRET|" .env
            fi
        else
            echo "" >> .env
            echo "# Google OAuth Credentials" >> .env
            echo "GOOGLE_CLIENT_ID=$CLIENT_ID" >> .env
            echo "GOOGLE_CLIENT_SECRET=$CLIENT_SECRET" >> .env
            echo "GOOGLE_REDIRECT_URI=http://localhost:3000/oauth/callback" >> .env
        fi

        echo -e "${GREEN}✅ Updated .env file${NC}"
    else
        echo -e "${YELLOW}⚠️  .env file not found${NC}"
        echo "Please manually add these to your .env:"
        echo ""
        echo "GOOGLE_CLIENT_ID=$CLIENT_ID"
        echo "GOOGLE_CLIENT_SECRET=$CLIENT_SECRET"
        echo "GOOGLE_REDIRECT_URI=http://localhost:3000/oauth/callback"
    fi
else
    echo -e "${YELLOW}⚠️  jq not installed. Please manually update .env${NC}"
    echo ""
    echo "Extract client_id and client_secret from:"
    echo "  ~/.openclaw/credentials/google-oauth.json"
    echo ""
    echo "And add to .env:"
    echo "  GOOGLE_CLIENT_ID=your-client-id"
    echo "  GOOGLE_CLIENT_SECRET=your-client-secret"
    echo "  GOOGLE_REDIRECT_URI=http://localhost:3000/oauth/callback"
fi

echo ""

# Step 6: Verify Scopes
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 6: Verify Read-Only Scopes"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Please verify that your OAuth consent screen has ONLY these scopes:"
echo ""
echo "  ${GREEN}✅ https://www.googleapis.com/auth/gmail.readonly${NC}"
echo "  ${GREEN}✅ https://www.googleapis.com/auth/calendar.events.readonly${NC}"
echo ""
echo "These scopes ensure READ-ONLY access."
echo ""
echo -e "${RED}❌ Do NOT add these scopes:${NC}"
echo "  • gmail.send (allows sending emails)"
echo "  • gmail.modify (allows deleting emails)"
echo "  • calendar (allows creating/editing events)"
echo ""
read -p "Confirm that only READ-ONLY scopes are configured (y/n): " CONFIRM

if [[ ! "$CONFIRM" =~ ^[Yy]$ ]]; then
    echo -e "${RED}❌ Please go back and configure only read-only scopes${NC}"
    exit 1
fi

echo -e "${GREEN}✅ Scopes verified${NC}"
echo ""

# Step 7: Complete OAuth Flow
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "Step 7: Complete OAuth Authorization"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "When you start OpenClaw for the first time, it will:"
echo "  1. Open a browser window for Google OAuth"
echo "  2. Ask you to authorize the app with READ-ONLY permissions"
echo "  3. Save the authorization tokens"
echo ""
echo "Start OpenClaw with:"
echo "  ${YELLOW}openclaw start${NC}"
echo ""
echo "Or test OAuth now with:"
echo "  ${YELLOW}openclaw integrations auth gmail-readonly${NC}"
echo ""

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "${GREEN}✅ Google OAuth Setup Complete!${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Summary:"
echo "  • OAuth credentials saved to: ~/.openclaw/credentials/google-oauth.json"
echo "  • .env file updated with Client ID and Secret"
echo "  • Scopes: gmail.readonly + calendar.events.readonly"
echo ""
echo "Next steps:"
echo "  1. Start OpenClaw: ${YELLOW}openclaw start${NC}"
echo "  2. Complete OAuth flow in browser"
echo "  3. Start using the bot!"
echo ""
