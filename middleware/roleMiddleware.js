// --- File: middleware/roleMiddleware.js ---
// Responsibility: Enforce Role-Based Access Control (RBAC) on protected routes.
//
// USAGE
// ─────
// This middleware MUST be placed AFTER `protect` in the middleware chain,
// because it depends on req.user being populated by authMiddleware.
//
// In a route file:
//   const { protect }          = require('../middleware/authMiddleware');
//   const { authorise }        = require('../middleware/roleMiddleware');
//
//   // Only Admins can create books
//   router.post('/', protect, authorise('Admin'), bookController.createBook);
//
//   // Both Librarians and Admins can process checkouts
//   router.post('/checkout', protect, authorise('Librarian', 'Admin'), ...);
//
// ROLE HIERARCHY (for reference — not enforced automatically here)
// ──────────────────────────────────────────────────────────────────
//   Admin      → can do everything
//   Librarian  → can manage transactions; cannot create/delete books
//   Patron     → read-only public catalog access

/**
 * authorise
 * Returns an Express middleware function that checks whether the authenticated
 * user's role is included in the `allowedRoles` list.
 *
 * @param  {...string} allowedRoles  One or more role names (e.g. 'Admin', 'Librarian')
 * @returns {import('express').RequestHandler}
 *
 * Responds with 403 Forbidden when the user's role is not in the allowed set.
 * Calls next() when the role check passes.
 */
const authorise = (...allowedRoles) => {
  return (req, res, next) => {
    // req.user is populated by the `protect` middleware.
    // If this middleware is used without `protect`, req.user will be undefined.
    if (!req.user || !req.user.role) {
      return res.status(403).json({
        success: false,
        message: 'Access denied. Authentication data is missing.',
      });
    }

    // Check if the user's role is in the allowed set (case-sensitive)
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. Requires one of the following roles: [${allowedRoles.join(', ')}]. Your role: ${req.user.role}.`,
      });
    }

    // Role check passed — proceed
    next();
  };
};

module.exports = { authorise };
