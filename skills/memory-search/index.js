/**
 * Memory Search Skill
 *
 * Searches through past WhatsApp conversations stored in local memory.
 * Supports both full-text search and semantic search.
 *
 * SECURITY: This skill is READ-ONLY. It can only search/retrieve data,
 * never modify or delete memory.
 */

const fs = require('fs');
const path = require('path');
const os = require('os');

// Only ALLOWED operations
const ALLOWED_OPERATIONS = ['search', 'query', 'get', 'list', 'find'];

class MemorySearchSkill {
  constructor(config = {}) {
    this.config = {
      memoryPath: config.memoryPath || path.join(os.homedir(), '.openclaw', 'memory'),
      maxResults: config.maxResults || 20,
      searchDepthDays: config.searchDepthDays || 90,
      enableSemanticSearch: config.enableSemanticSearch !== false,
      ...config
    };

    // Expand ~ in path
    this.config.memoryPath = this.config.memoryPath.replace(/^~/, os.homedir());

    // Ensure memory directory exists
    if (!fs.existsSync(this.config.memoryPath)) {
      fs.mkdirSync(this.config.memoryPath, { recursive: true, mode: 0o700 });
    }
  }

  /**
   * Main execute method
   * @param {string} operation - Operation to perform (must be in ALLOWED_OPERATIONS)
   * @param {object} params - Operation parameters
   * @returns {Promise<object>} Search results
   */
  async execute(operation, params = {}) {
    // Security check: Ensure operation is allowed
    if (!ALLOWED_OPERATIONS.includes(operation)) {
      throw new Error(
        `Operation '${operation}' is not allowed. This is a READ-ONLY skill. ` +
        `Allowed operations: ${ALLOWED_OPERATIONS.join(', ')}`
      );
    }

    switch (operation) {
      case 'search':
      case 'query':
        return await this.search(params);
      case 'get':
        return await this.getMessage(params);
      case 'list':
        return await this.listConversations(params);
      case 'find':
        return await this.findByKeyword(params);
      default:
        throw new Error(`Unknown operation: ${operation}`);
    }
  }

  /**
   * Search messages (full-text or semantic)
   * @param {object} params - Search parameters
   * @returns {Promise<object>} Search results
   */
  async search(params) {
    const {
      query,
      maxResults = this.config.maxResults,
      groupId = null,
      startDate = null,
      endDate = null,
      searchType = 'semantic'
    } = params;

    if (!query) {
      throw new Error('Search query is required');
    }

    const results = [];
    const memoryFiles = this._getMemoryFiles(groupId, startDate, endDate);

    for (const file of memoryFiles) {
      const messages = this._readMemoryFile(file);
      const matches = this._searchMessages(messages, query, searchType);
      results.push(...matches);
    }

    // Sort by relevance and limit results
    const sortedResults = results
      .sort((a, b) => (b.score || 0) - (a.score || 0))
      .slice(0, maxResults);

    return {
      success: true,
      count: sortedResults.length,
      totalMatches: results.length,
      query,
      searchType,
      results: sortedResults.map(r => ({
        groupId: r.groupId,
        groupName: r.groupName,
        messageId: r.messageId,
        sender: r.sender,
        timestamp: r.timestamp,
        content: r.content,
        score: r.score
      }))
    };
  }

  /**
   * Get a specific message by ID
   * @param {object} params - Parameters with messageId
   * @returns {Promise<object>} Message details
   */
  async getMessage(params) {
    const { messageId } = params;

    if (!messageId) {
      throw new Error('messageId is required');
    }

    const memoryFiles = this._getMemoryFiles();

    for (const file of memoryFiles) {
      const messages = this._readMemoryFile(file);
      const message = messages.find(m => m.messageId === messageId);

      if (message) {
        return {
          success: true,
          message: {
            groupId: message.groupId,
            groupName: message.groupName,
            messageId: message.messageId,
            sender: message.sender,
            timestamp: message.timestamp,
            content: message.content,
            replyTo: message.replyTo
          }
        };
      }
    }

    return {
      success: false,
      error: 'Message not found'
    };
  }

  /**
   * List available conversations
   * @param {object} params - Parameters
   * @returns {Promise<object>} List of conversations
   */
  async listConversations(params) {
    const { startDate = null, endDate = null } = params;

    const memoryFiles = this._getMemoryFiles(null, startDate, endDate);
    const conversations = new Map();

    for (const file of memoryFiles) {
      const messages = this._readMemoryFile(file);

      messages.forEach(msg => {
        if (!conversations.has(msg.groupId)) {
          conversations.set(msg.groupId, {
            groupId: msg.groupId,
            groupName: msg.groupName,
            messageCount: 0,
            firstMessage: msg.timestamp,
            lastMessage: msg.timestamp
          });
        }

        const conv = conversations.get(msg.groupId);
        conv.messageCount++;
        conv.lastMessage = msg.timestamp;
      });
    }

    return {
      success: true,
      count: conversations.size,
      conversations: Array.from(conversations.values())
    };
  }

  /**
   * Find messages by keyword
   * @param {object} params - Parameters with keyword
   * @returns {Promise<object>} Matching messages
   */
  async findByKeyword(params) {
    return await this.search({ ...params, searchType: 'keyword' });
  }

  /**
   * Get memory files matching criteria
   * @private
   */
  _getMemoryFiles(groupId = null, startDate = null, endDate = null) {
    const files = [];
    const memoryDir = this.config.memoryPath;

    if (!fs.existsSync(memoryDir)) {
      return files;
    }

    const allFiles = fs.readdirSync(memoryDir)
      .filter(f => f.endsWith('.json'))
      .map(f => path.join(memoryDir, f));

    const now = new Date();
    const cutoffDate = new Date(now - this.config.searchDepthDays * 24 * 60 * 60 * 1000);

    for (const file of allFiles) {
      const stats = fs.statSync(file);

      // Filter by date
      if (stats.mtime < cutoffDate) continue;
      if (startDate && stats.mtime < new Date(startDate)) continue;
      if (endDate && stats.mtime > new Date(endDate)) continue;

      // Filter by group ID (if encoded in filename)
      if (groupId && !file.includes(groupId)) continue;

      files.push(file);
    }

    return files;
  }

  /**
   * Read and parse a memory file
   * @private
   */
  _readMemoryFile(filePath) {
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      const data = JSON.parse(content);
      return Array.isArray(data.messages) ? data.messages : [];
    } catch (error) {
      console.error(`Error reading memory file ${filePath}:`, error.message);
      return [];
    }
  }

  /**
   * Search messages using specified search type
   * @private
   */
  _searchMessages(messages, query, searchType) {
    const results = [];
    const lowerQuery = query.toLowerCase();

    for (const message of messages) {
      if (!message.content) continue;

      const lowerContent = message.content.toLowerCase();
      let score = 0;

      if (searchType === 'keyword') {
        // Exact keyword match
        if (lowerContent.includes(lowerQuery)) {
          score = 1.0;
        }
      } else if (searchType === 'fulltext') {
        // Full-text search with scoring
        const words = lowerQuery.split(/\s+/);
        let matchCount = 0;

        for (const word of words) {
          if (lowerContent.includes(word)) {
            matchCount++;
          }
        }

        score = matchCount / words.length;
      } else if (searchType === 'semantic') {
        // Simple semantic scoring (keyword + context)
        // In a real implementation, this would use embeddings
        const words = lowerQuery.split(/\s+/);
        let matchCount = 0;

        for (const word of words) {
          if (lowerContent.includes(word)) {
            matchCount += 2; // Exact match
          } else {
            // Simple fuzzy matching
            for (const contentWord of lowerContent.split(/\s+/)) {
              if (this._similarWords(word, contentWord)) {
                matchCount += 1;
              }
            }
          }
        }

        score = Math.min(matchCount / (words.length * 2), 1.0);
      }

      if (score > 0.1) {
        results.push({
          ...message,
          score
        });
      }
    }

    return results;
  }

  /**
   * Simple word similarity check
   * @private
   */
  _similarWords(word1, word2) {
    // Basic stemming and similarity
    if (word1.length < 3 || word2.length < 3) return false;

    const stem1 = word1.substring(0, Math.min(word1.length, 4));
    const stem2 = word2.substring(0, Math.min(word2.length, 4));

    return stem1 === stem2;
  }
}

module.exports = MemorySearchSkill;
