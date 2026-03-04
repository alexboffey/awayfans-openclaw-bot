#!/bin/bash
set -e

# OpenClaw Installation Script
# This script sets up the OpenClaw environment and dependencies

echo "🚀 OpenClaw Installation Script"
echo "================================"
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if running on macOS or Linux
OS="$(uname -s)"
echo "🔍 Detected OS: $OS"
echo ""

# Check for required commands
command -v node >/dev/null 2>&1 || {
    echo -e "${RED}❌ Node.js is required but not installed.${NC}"
    echo "   Install from: https://nodejs.org/"
    exit 1
}

command -v npm >/dev/null 2>&1 || {
    echo -e "${RED}❌ npm is required but not installed.${NC}"
    echo "   Install from: https://nodejs.org/"
    exit 1
}

echo -e "${GREEN}✅ Node.js version: $(node --version)${NC}"
echo -e "${GREEN}✅ npm version: $(npm --version)${NC}"
echo ""

# Create necessary directories
echo "📁 Creating directory structure..."
mkdir -p ~/.openclaw/{credentials,memory,logs,whatsapp-session}
chmod 700 ~/.openclaw
chmod 600 ~/.openclaw/credentials

echo -e "${GREEN}✅ Created ~/.openclaw/ directory structure${NC}"
echo ""

# Check if package.json exists, if not create a minimal one
if [ ! -f "package.json" ]; then
    echo "📝 Creating package.json..."
    cat > package.json <<EOF
{
  "name": "awayfans-openclaw-bot",
  "version": "1.0.0",
  "description": "OpenClaw WhatsApp AI Gateway with read-only integrations",
  "main": "index.js",
  "scripts": {
    "start": "openclaw start",
    "verify-security": "node scripts/verify-security.js",
    "setup-oauth": "./scripts/setup-google-oauth.sh"
  },
  "keywords": ["openclaw", "whatsapp", "ai", "gateway"],
  "author": "",
  "license": "MIT",
  "dependencies": {
    "googleapis": "^134.0.0",
    "dotenv": "^16.4.5",
    "sqlite3": "^5.1.7",
    "axios": "^1.6.7"
  },
  "devDependencies": {
    "eslint": "^8.57.0"
  }
}
EOF
    echo -e "${GREEN}✅ Created package.json${NC}"
fi

# Install Node.js dependencies
echo "📦 Installing Node.js dependencies..."
npm install

echo -e "${GREEN}✅ Dependencies installed${NC}"
echo ""

# Check if OpenClaw CLI is installed
if ! command -v openclaw >/dev/null 2>&1; then
    echo -e "${YELLOW}⚠️  OpenClaw CLI not found${NC}"
    echo ""
    echo "Please install OpenClaw:"
    echo ""
    echo "  Option 1 - npm (recommended):"
    echo "    npm install -g openclaw"
    echo ""
    echo "  Option 2 - From source:"
    echo "    git clone https://github.com/openclaw/openclaw.git"
    echo "    cd openclaw"
    echo "    npm install -g ."
    echo ""
    echo "After installation, run this script again."
    exit 1
else
    echo -e "${GREEN}✅ OpenClaw CLI version: $(openclaw --version)${NC}"
fi

# Copy .env.example to .env if it doesn't exist
if [ ! -f ".env" ]; then
    echo "📝 Creating .env file from template..."
    cp .env.example .env
    echo -e "${GREEN}✅ Created .env file${NC}"
    echo -e "${YELLOW}⚠️  Please edit .env and add your API keys${NC}"
else
    echo -e "${GREEN}✅ .env file already exists${NC}"
fi

echo ""
echo "================================"
echo -e "${GREEN}✅ Installation complete!${NC}"
echo "================================"
echo ""
echo "Next steps:"
echo ""
echo "1. Configure API keys:"
echo "   ${YELLOW}Edit .env and add:${NC}"
echo "   - ANTHROPIC_API_KEY"
echo "   - BRAVE_API_KEY (or TAVILY_API_KEY)"
echo ""
echo "2. Setup Google OAuth:"
echo "   ${YELLOW}./scripts/setup-google-oauth.sh${NC}"
echo ""
echo "3. Start OpenClaw:"
echo "   ${YELLOW}openclaw start${NC}"
echo ""
echo "4. Scan QR code with WhatsApp mobile app"
echo ""
echo "For detailed instructions, see README.md"
echo ""
