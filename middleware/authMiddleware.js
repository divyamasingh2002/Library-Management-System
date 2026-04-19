// --- File: middleware/authMiddleware.js ---
// Responsibility: Verify that every request to a protected route carries a valid JWT.
//
// HOW IT WORKS
// ────────────
// 1. The client stores the JWT (received at login) in localStorage or a cookie.
// 2. For every API call to a protected endpoint, the client includes the token in
//    the Authorization header: "Bearer <token>"
// 3. This middleware extracts the token, verifies the signature using the server's
//    JWT_SECRET, and attaches the decoded payload to req.user.
// 4. Downstream route handlers can then read req.user.id and req.user.role
//    for business logic and authorisation decisions.
//
// SECURITY NOTES
// ──────────────
// • jwt.verify() throws synchronously on tampered or expired tokens — the catch
//   block translates this into a 401 response without leaking stack details.
// • We return early on missing tokens to avoid unnecessary DB lookups.
// • Token invalidation (logout / revocation) is not handled here — for a full
//   implementation, maintain a token blacklist (Redis recommended) and check it here.

const jwt = require('jsonwebtoken');

/**
 * protect
 * Express middleware that validates the JWT from the Authorization header.
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 * @param {import('express').NextFunction} next
 *
 * Attaches to req.user: { id, username, role, iat, exp }
 */
const protect = (req, res, next) => {
  // ── 1. Extract the token from the Authorization header ──────────────────
  const authHeader = req.headers.authorization;

  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({
      success: false,
      message: 'No authentication token provided. Please log in.',
    });
  }

  // The header value is "Bearer <token>" — split on space and take the second part
  const token = authHeader.split(' ')[1];

  // ── 2. Verify and decode the token ──────────────────────────────────────
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Attach the decoded payload (id, username, role) to the request object.
    // Downstream middleware and route handlers access this via req.user.
    req.user = decoded;

    // ── 3. Proceed to the next middleware / route handler ─────────────────
    next();
  } catch (error) {
    // jwt.JsonWebTokenError   → malformed or tampered token
    // jwt.TokenExpiredError   → valid token but past its expiry time
    // jwt.NotBeforeError      → nbf claim in future (rare)
    if (error.name === 'TokenExpiredError') {
      return res.status(401).json({
        success: false,
        message: 'Your session has expired. Please log in again.',
      });
    }
    return res.status(401).json({
      success: false,
      message: 'Invalid authentication token. Please log in again.',
    });
  }
};

module.exports = { protect };
