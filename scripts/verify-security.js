#!/usr/bin/env node

/**
 * Security Verification Script
 *
 * This script scans the OpenClaw configuration and skills to ensure:
 * 1. No write operations are present in skills
 * 2. OAuth scopes are read-only
 * 3. Configuration enforces read-only mode
 * 4. No dangerous API calls are present
 */

const fs = require('fs');
const path = require('path');

// Color codes for output
const colors = {
  reset: '\x1b[0m',
  red: '\x1b[31m',
  green: '\x1b[32m',
  yellow: '\x1b[33m',
  blue: '\x1b[34m',
  cyan: '\x1b[36m',
};

// Blocked operations that indicate write access
const BLOCKED_OPERATIONS = [
  'send', 'post', 'create', 'update', 'delete',
  'modify', 'insert', 'remove', 'patch', 'put',
  'write', 'sendMessage', 'sendEmail', 'deleteMessage',
  'createEvent', 'updateEvent', 'deleteEvent'
];

// Allowed operations (read-only)
const ALLOWED_OPERATIONS = [
  'read', 'get', 'list', 'search', 'fetch',
  'query', 'find', 'retrieve', 'load'
];

// Required read-only OAuth scopes
const REQUIRED_SCOPES = {
  gmail: ['https://www.googleapis.com/auth/gmail.readonly'],
  calendar: ['https://www.googleapis.com/auth/calendar.events.readonly']
};

// Security issues found
let issues = [];
let warnings = [];
let passed = 0;

/**
 * Log with color
 */
function log(message, color = 'reset') {
  console.log(colors[color] + message + colors.reset);
}

/**
 * Check openclaw.json configuration
 */
function checkConfiguration() {
  log('\n📋 Checking openclaw.json configuration...', 'cyan');

  const configPath = path.join(process.cwd(), 'openclaw.json');

  if (!fs.existsSync(configPath)) {
    issues.push('openclaw.json not found');
    return;
  }

  try {
    const config = JSON.parse(fs.readFileSync(configPath, 'utf8'));

    // Check security settings
    if (config.security) {
      if (config.security.readOnlyMode === true) {
        log('  ✅ readOnlyMode is enabled', 'green');
        passed++;
      } else {
        issues.push('security.readOnlyMode is not set to true');
      }

      if (config.security.enableSandbox === true) {
        log('  ✅ Sandbox is enabled', 'green');
        passed++;
      } else {
        warnings.push('security.enableSandbox is not enabled (recommended)');
      }

      if (config.security.auditLog && config.security.auditLog.enabled === true) {
        log('  ✅ Audit logging is enabled', 'green');
        passed++;
      } else {
        warnings.push('Audit logging is not enabled (recommended)');
      }
    } else {
      issues.push('No security configuration found');
    }

    // Check integrations for correct scopes
    if (config.integrations) {
      config.integrations.forEach(integration => {
        if (integration.name === 'gmail-readonly') {
          const scopes = integration.config?.scopes || [];
          const hasReadOnly = scopes.includes(REQUIRED_SCOPES.gmail[0]);
          const hasWriteScope = scopes.some(s =>
            s.includes('gmail.send') ||
            s.includes('gmail.modify') ||
            s === 'https://mail.google.com/'
          );

          if (hasReadOnly && !hasWriteScope) {
            log('  ✅ Gmail integration uses read-only scope', 'green');
            passed++;
          } else if (hasWriteScope) {
            issues.push(`Gmail integration has WRITE scope: ${scopes.join(', ')}`);
          } else {
            warnings.push('Gmail integration scope not found or incorrect');
          }
        }

        if (integration.name === 'calendar-readonly') {
          const scopes = integration.config?.scopes || [];
          const hasReadOnly = scopes.includes(REQUIRED_SCOPES.calendar[0]);
          const hasWriteScope = scopes.some(s =>
            s.includes('calendar') && !s.includes('readonly')
          );

          if (hasReadOnly && !hasWriteScope) {
            log('  ✅ Calendar integration uses read-only scope', 'green');
            passed++;
          } else if (hasWriteScope) {
            issues.push(`Calendar integration has WRITE scope: ${scopes.join(', ')}`);
          } else {
            warnings.push('Calendar integration scope not found or incorrect');
          }
        }
      });
    }

    // Check hooks for security validator
    if (config.hooks && config.hooks['security-validator']) {
      if (config.hooks['security-validator'].enabled === true) {
        log('  ✅ Security validator hook is enabled', 'green');
        passed++;
      } else {
        warnings.push('Security validator hook exists but is not enabled');
      }
    } else {
      warnings.push('Security validator hook not configured (recommended)');
    }

  } catch (error) {
    issues.push(`Failed to parse openclaw.json: ${error.message}`);
  }
}

/**
 * Scan a file for blocked operations
 */
function scanFile(filePath) {
  const content = fs.readFileSync(filePath, 'utf8');
  const lines = content.split('\n');
  const findings = [];

  lines.forEach((line, index) => {
    BLOCKED_OPERATIONS.forEach(op => {
      // Look for function calls like send(...), .post(...), etc.
      const patterns = [
        new RegExp(`\\b${op}\\s*\\(`, 'i'),           // send(...)
        new RegExp(`\\.${op}\\s*\\(`, 'i'),           // .send(...)
        new RegExp(`['"]${op}['"]\\s*:`, 'i'),        // "send": ...
        new RegExp(`method\\s*:\\s*['"]${op}['"]`, 'i'), // method: "send"
      ];

      patterns.forEach(pattern => {
        if (pattern.test(line)) {
          // Skip comments
          if (!line.trim().startsWith('//') && !line.trim().startsWith('*')) {
            findings.push({
              line: index + 1,
              operation: op,
              content: line.trim()
            });
          }
        }
      });
    });
  });

  return findings;
}

/**
 * Check skills directory
 */
function checkSkills() {
  log('\n🔧 Checking skills...', 'cyan');

  const skillsDir = path.join(process.cwd(), 'skills');

  if (!fs.existsSync(skillsDir)) {
    warnings.push('skills/ directory not found');
    return;
  }

  const skills = fs.readdirSync(skillsDir).filter(file =>
    fs.statSync(path.join(skillsDir, file)).isDirectory()
  );

  skills.forEach(skill => {
    log(`\n  Scanning skill: ${skill}`, 'blue');

    const skillPath = path.join(skillsDir, skill);
    const files = fs.readdirSync(skillPath).filter(f =>
      f.endsWith('.js') || f.endsWith('.json')
    );

    let skillHasIssues = false;

    files.forEach(file => {
      const filePath = path.join(skillPath, file);
      const findings = scanFile(filePath);

      if (findings.length > 0) {
        skillHasIssues = true;
        log(`    ❌ Found blocked operations in ${file}:`, 'red');
        findings.forEach(finding => {
          issues.push(`${skill}/${file}:${finding.line} - Uses '${finding.operation}': ${finding.content}`);
          log(`       Line ${finding.line}: ${finding.operation}`, 'red');
          log(`       ${finding.content.substring(0, 80)}`, 'yellow');
        });
      }
    });

    if (!skillHasIssues) {
      log(`    ✅ No blocked operations found`, 'green');
      passed++;
    }
  });
}

/**
 * Check if credentials exist and are secure
 */
function checkCredentials() {
  log('\n🔐 Checking credentials security...', 'cyan');

  const credPath = path.join(process.env.HOME, '.openclaw', 'credentials');

  if (fs.existsSync(credPath)) {
    const stats = fs.statSync(credPath);
    const mode = (stats.mode & parseInt('777', 8)).toString(8);

    if (mode === '700' || mode === '600') {
      log('  ✅ Credentials directory has secure permissions', 'green');
      passed++;
    } else {
      warnings.push(`Credentials directory has permissive mode: ${mode} (should be 700)`);
    }
  } else {
    log('  ⚠️  Credentials directory not yet created', 'yellow');
  }

  // Check if .env is in .gitignore
  const gitignorePath = path.join(process.cwd(), '.gitignore');
  if (fs.existsSync(gitignorePath)) {
    const gitignore = fs.readFileSync(gitignorePath, 'utf8');
    if (gitignore.includes('.env')) {
      log('  ✅ .env is in .gitignore', 'green');
      passed++;
    } else {
      issues.push('.env is not in .gitignore - credentials may be committed!');
    }
  } else {
    warnings.push('.gitignore not found - create one to prevent committing credentials');
  }
}

/**
 * Print summary
 */
function printSummary() {
  log('\n' + '='.repeat(60), 'cyan');
  log('SECURITY VERIFICATION SUMMARY', 'cyan');
  log('='.repeat(60), 'cyan');

  log(`\n✅ Passed checks: ${passed}`, 'green');

  if (warnings.length > 0) {
    log(`\n⚠️  Warnings (${warnings.length}):`, 'yellow');
    warnings.forEach((warning, i) => {
      log(`  ${i + 1}. ${warning}`, 'yellow');
    });
  }

  if (issues.length > 0) {
    log(`\n❌ Issues found (${issues.length}):`, 'red');
    issues.forEach((issue, i) => {
      log(`  ${i + 1}. ${issue}`, 'red');
    });
    log('\n' + '='.repeat(60), 'red');
    log('⛔ SECURITY VERIFICATION FAILED', 'red');
    log('='.repeat(60), 'red');
    log('\nPlease fix the issues above before deploying.', 'red');
    process.exit(1);
  } else {
    log('\n' + '='.repeat(60), 'green');
    log('✅ SECURITY VERIFICATION PASSED', 'green');
    log('='.repeat(60), 'green');
    log('\nAll security checks passed!', 'green');

    if (warnings.length > 0) {
      log('\nConsider addressing the warnings for better security.', 'yellow');
    }
    process.exit(0);
  }
}

/**
 * Main function
 */
function main() {
  log('\n🔒 OpenClaw Security Verification Tool', 'cyan');
  log('=' .repeat(60), 'cyan');

  checkConfiguration();
  checkSkills();
  checkCredentials();
  printSummary();
}

// Run the script
main();
