/**
 * Google Calendar Read-Only Skill
 *
 * Provides READ-ONLY access to Google Calendar API.
 * Can list, search, and read calendar events.
 * CANNOT create, update, or delete events.
 *
 * OAuth Scope: https://www.googleapis.com/auth/calendar.events.readonly
 */

const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const os = require('os');

// SECURITY: Only these operations are allowed
const ALLOWED_OPERATIONS = ['read', 'get', 'list', 'search', 'fetch'];

// SECURITY: These operations are explicitly BLOCKED
const BLOCKED_OPERATIONS = [
  'create', 'update', 'delete', 'modify', 'insert',
  'patch', 'respond', 'accept', 'decline', 'move'
];

class CalendarReadOnlySkill {
  constructor(config = {}) {
    this.config = {
      credentialsPath: config.credentialsPath || path.join(os.homedir(), '.openclaw', 'credentials', 'google-oauth.json'),
      tokenPath: config.tokenPath || path.join(os.homedir(), '.openclaw', 'credentials', 'calendar-token.json'),
      scopes: ['https://www.googleapis.com/auth/calendar.events.readonly'],
      maxResults: config.maxResults || 100,
      ...config
    };

    // Expand ~ in paths
    this.config.credentialsPath = this.config.credentialsPath.replace(/^~/, os.homedir());
    this.config.tokenPath = this.config.tokenPath.replace(/^~/, os.homedir());

    this.calendar = null;
    this.auth = null;
  }

  /**
   * Initialize Calendar API client
   * @private
   */
  async _initialize() {
    if (this.calendar) return;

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
      throw new Error('Calendar token not found. Please run OAuth flow first.');
    }

    this.auth = oAuth2Client;
    this.calendar = google.calendar({ version: 'v3', auth: oAuth2Client });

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
    const hasReadOnly = scopes.includes('https://www.googleapis.com/auth/calendar.events.readonly');
    const hasWriteScope = scopes.some(s =>
      s.includes('calendar') && !s.includes('readonly')
    );

    if (!hasReadOnly) {
      throw new Error('Token does not have calendar.events.readonly scope');
    }

    if (hasWriteScope) {
      throw new Error(
        'SECURITY VIOLATION: Token has WRITE scopes! This violates read-only constraint. ' +
        'Please regenerate token with only calendar.events.readonly scope.'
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
        `This skill cannot create, update, or delete calendar events.`
      );
    }

    await this._initialize();

    switch (operation) {
      case 'list':
        return await this.listEvents(params);
      case 'get':
      case 'read':
        return await this.getEvent(params);
      case 'search':
        return await this.searchEvents(params);
      default:
        throw new Error(`Unknown operation: ${operation}`);
    }
  }

  /**
   * List calendar events
   * @param {object} params - Parameters
   * @returns {Promise<object>} List of events
   */
  async listEvents(params = {}) {
    const {
      timeMin = new Date().toISOString(),
      timeMax = null,
      maxResults = this.config.maxResults,
      calendarId = 'primary'
    } = params;

    try {
      const response = await this.calendar.events.list({
        calendarId,
        timeMin,
        timeMax,
        maxResults,
        singleEvents: true,
        orderBy: 'startTime'
      });

      const events = response.data.items || [];

      return {
        success: true,
        count: events.length,
        calendarId,
        events: events.map(event => this._formatEvent(event))
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Get a specific event
   * @param {object} params - Parameters with eventId
   * @returns {Promise<object>} Event details
   */
  async getEvent(params) {
    const { eventId, calendarId = 'primary' } = params;

    if (!eventId) {
      throw new Error('eventId is required');
    }

    try {
      const response = await this.calendar.events.get({
        calendarId,
        eventId
      });

      return {
        success: true,
        event: this._formatEvent(response.data)
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Search calendar events
   * @param {object} params - Parameters with query
   * @returns {Promise<object>} Search results
   */
  async searchEvents(params) {
    const {
      query,
      timeMin = new Date().toISOString(),
      timeMax = null,
      maxResults = this.config.maxResults,
      calendarId = 'primary'
    } = params;

    if (!query) {
      throw new Error('Search query is required');
    }

    try {
      const response = await this.calendar.events.list({
        calendarId,
        q: query,
        timeMin,
        timeMax,
        maxResults,
        singleEvents: true,
        orderBy: 'startTime'
      });

      const events = response.data.items || [];

      return {
        success: true,
        count: events.length,
        query,
        events: events.map(event => this._formatEvent(event))
      };
    } catch (error) {
      return {
        success: false,
        error: error.message
      };
    }
  }

  /**
   * Format event for output
   * @private
   */
  _formatEvent(event) {
    return {
      id: event.id,
      summary: event.summary,
      description: event.description,
      location: event.location,
      start: event.start?.dateTime || event.start?.date,
      end: event.end?.dateTime || event.end?.date,
      status: event.status,
      attendees: event.attendees?.map(a => ({
        email: a.email,
        displayName: a.displayName,
        responseStatus: a.responseStatus
      })) || [],
      organizer: event.organizer,
      created: event.created,
      updated: event.updated,
      htmlLink: event.htmlLink
    };
  }

  /**
   * SECURITY: This method should never exist, but is here as a safeguard
   * to throw an error if someone tries to create an event
   */
  async createEvent() {
    throw new Error(
      'SECURITY VIOLATION: createEvent is not allowed. ' +
      'This is a READ-ONLY Calendar integration.'
    );
  }

  /**
   * SECURITY: Explicitly block update operations
   */
  async updateEvent() {
    throw new Error(
      'SECURITY VIOLATION: updateEvent is not allowed. ' +
      'This is a READ-ONLY Calendar integration.'
    );
  }

  /**
   * SECURITY: Explicitly block delete operations
   */
  async deleteEvent() {
    throw new Error(
      'SECURITY VIOLATION: deleteEvent is not allowed. ' +
      'This is a READ-ONLY Calendar integration.'
    );
  }
}

module.exports = CalendarReadOnlySkill;
