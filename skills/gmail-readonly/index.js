/**
 * Gmail Read-Only Skill
 *
 * Provides READ-ONLY access to Gmail API.
 * Can search, list, and read emails.
 * CANNOT send, delete, or modify emails.
 *
 * OAuth Scope: https://www.googleapis.com/auth/gmail.readonly
 */

const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const os = require('os');

// SECURITY: Only these operations are allowed
const ALLOWED_OPERATIONS = ['read', 'get', 'list', 'search', 'fetch'];

// SECURITY: These operations are explicitly BLOCKED
const BLOCKED_OPERATIONS = [
  'send', 'delete', 'modify', 'update', 'create',
  'trash', 'archive', 'mark', 'label', 'insert'
];

class GmailReadOnlySkill {
  constructor(config = {}) {
    this.config = {
      credentialsPath: config.credentialsPath || path.join(os.homedir(), '.openclaw', 'credentials', 'google-oauth.json'),
      tokenPath: config.tokenPath || path.join(os.homedir(), '.openclaw', 'credentials', 'gmail-token.json'),
      scopes: ['https://www.googleapis.com/auth/gmail.readonly'],
      maxResults: config.maxResults || 50,
      ...config
    };

    // Expand ~ in paths
    this.config.credentialsPath = this.config.credentialsPath.replace(/^~/, os.homedir());
    this.config.tokenPath = this.config.tokenPath.replace(/^~/, os.homedir());

    this.gmail = null;
    this.auth = null;
  }

  /**
   * Initialize Gmail API client
   * @private
   */
  async _initialize() {
    if (this.gmail) return;

    // Load credentials
    if (!fs.existsSync(this.config.credentialsPath)) {
      throw new Error(`Credentials not found at: ${this.config.credentialsPath}`);
    }

    const credentials = JSON.parse(fs.readFileSync(this.config.credentialsPath, 'utf8'));
    const { client_id, client_secret, redirect_uris } = credentials.installed || credentials.web;

    const oAuth2Client = new google.auth.OAuth2(
      client_id,
      client_secret,
      redirect_uris[0]
    );

    // Load token
    if (fs.existsSync(this.config.tokenPath)) {
      const token = JSON.parse(fs.readFileSync(this.config.tokenPath, 'utf8'));
      oAuth2Client.setCredentials(token);
    } else {
      throw new Error('Gmail token not found. Please run OAuth flow first.');
    }

    this.auth = oAuth2Client;
    this.gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

    // Verify we have the correct scope
    await this._verifyScopes();
  }

  /**
   * Verify that we only have read-only scopes
   * @private
   */
  async _verifyScopes() {
    const token = JSON.parse(fs.readFileSync(this.config.tokenPath, 'utf8'));

    if (!token.scope) {
      throw new Error('Token scope information not available');
    }

    const scopes = token.scope.split(' ');
    const hasReadOnly = scopes.includes('https://www.googleapis.com/auth/gmail.readonly');
    const hasWriteScope = scopes.some(s =>
      s.includes('gmail.send') ||
      s.includes('gmail.modify') ||
      s === 'https://mail.google.com/'
    );

    if (!hasReadOnly) {
      throw new Error('Token does not have gmail.readonly scope');
    }

    if (hasWriteScope) {
      throw new Error(
        'SECURITY VIOLATION: Token has WRITE scopes! This violates read-only constraint. ' +
        'Please regenerate token with only gmail.readonly scope.'
      );
    }
  }

  /**
   * Main execute method
   * @param {string} operation - Operation to perform
   * @param {object} params - Operation parameters
   * @returns {Promise<object>} Results
   */
  async execute(operation, params = {}) {
    // SECURITY CHECK: Validate operation is allowed
    if (!ALLOWED_OPERATIONS.includes(operation)) {
      throw new Error(
        `SECURITY: Operation '${operation}' is not allowed. ` +
        `This is a READ-ONLY skill. Allowed: ${ALLOWED_OPERATIONS.join(', ')}`
      );
    }

    if (BLOCKED_OPERATIONS.includes(operation)) {
      throw new Error(
        `SECURITY: Operation '${operation}' is explicitly BLOCKED. ` +
        `This skill cannot send, delete, or modify emails.`
      );
    }

    await this._initialize();

    switch (operation) {
      case 'list':
        return await this.listMessages(params);
      case 'get':
      case 'read':
        return await this.getMessage(params);
      case 'search':
        return await this.searchMessages(params);
      default:
        throw new Error(`Unknown operation: ${operation}`);
    }
  }

  /**
   * List messages (with optional query)
   * @param {object} params - Parameters
   * @returns {Promise<object>} List of messages
   */
  async listMessages(params = {}) {
    const {
      query = 'is:unread',
      maxResults = this.config.maxResults,
      includeSpam = false
    } = params;

    try {
      const response = await this.gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: maxResults,
        includeSpamTrash: includeSpam
      });

      const messages = response.data.messages || [];
      const detailedMessages = [];

      // Fetch details for each message
      for (const msg of messages.slice(0, maxResults)) {
        const details = await this.getMessage({ messageId: msg.id });
        detailedMessages.push(details.message);
      }

      return {
        success: true,
        count: detailedMessages.length,
        totalResults: response.data.resultSizeEstimate,
        query,
        messages: detailedMessages
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get a specific message
   * @param {object} params - Parameters with messageId
   * @returns {Promise<object>} Message details
   */
  async getMessage(params) {
    const { messageId } = params;

    if (!messageId) {
      throw new Error('messageId is required');
    }

    try {
      const response = await this.gmail.users.messages.get({
        userId: 'me',
        id: messageId,
        format: 'full'
      });

      const message = response.data;
      const headers = message.payload.headers;

      const getHeader = (name) => {
        const header = headers.find(h => h.name.toLowerCase() === name.toLowerCase());
        return header ? header.value : '';
      };

      return {
        success: true,
        message: {
          id: message.id,
          threadId: message.threadId,
          subject: getHeader('Subject'),
          from: getHeader('From'),
          to: getHeader('To'),
          date: getHeader('Date'),
          snippet: message.snippet,
          body: this._extractBody(message.payload),
          labels: message.labelIds || []
        }
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Search messages
   * @param {object} params - Parameters with query
   * @returns {Promise<object>} Search results
   */
  async searchMessages(params) {
    const { query } = params;

    if (!query) {
      throw new Error('Search query is required');
    }

    return await this.listMessages({ ...params, query });
  }

  /**
   * Extract email body from payload
   * @private
   */
  _extractBody(payload) {
    let body = '';

    if (payload.body && payload.body.data) {
      body = Buffer.from(payload.body.data, 'base64').toString('utf-8');
    } else if (payload.parts) {
      for (const part of payload.parts) {
        if (part.mimeType === 'text/plain' && part.body && part.body.data) {
          body = Buffer.from(part.body.data, 'base64').toString('utf-8');
          break;
        }
      }

      // Fallback to HTML if no plain text
      if (!body) {
        for (const part of payload.parts) {
          if (part.mimeType === 'text/html' && part.body && part.body.data) {
            body = Buffer.from(part.body.data, 'base64').toString('utf-8');
            break;
          }
        }
      }
    }

    return body;
  }

  /**
   * SECURITY: This method should never exist, but is here as a safeguard
   * to throw an error if someone tries to send email
   */
  async sendMessage() {
    throw new Error(
      'SECURITY VIOLATION: sendMessage is not allowed. ' +
      'This is a READ-ONLY Gmail integration.'
    );
  }

  /**
   * SECURITY: Explicitly block delete operations
   */
  async deleteMessage() {
    throw new Error(
      'SECURITY VIOLATION: deleteMessage is not allowed. ' +
      'This is a READ-ONLY Gmail integration.'
    );
  }

  /**
   * SECURITY: Explicitly block modify operations
   */
  async modifyMessage() {
    throw new Error(
      'SECURITY VIOLATION: modifyMessage is not allowed. ' +
      'This is a READ-ONLY Gmail integration.'
    );
  }
}

module.exports = GmailReadOnlySkill;
