const crypto = require('crypto');

function generateToken() {
  return crypto.randomBytes(12).toString('base64url');
}

module.exports = { generateToken };
