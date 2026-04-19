// --- File: routes/authRoutes.js ---
// Responsibility: Mount authentication endpoints under /api/auth.

const express        = require('express');
const router         = express.Router();
const authController = require('../controllers/authController');
const { protect }    = require('../middleware/authMiddleware');
const { authorise }  = require('../middleware/roleMiddleware');

// POST /api/auth/login
// Public — no authentication required
router.post('/login', authController.login);

// POST /api/auth/register
// For self-registration, this can be public (creates Patron by default).
// To allow role selection (Librarian/Admin), protect this with Admin middleware.
router.post('/register', authController.register);

// POST /api/auth/register-staff
// Only an Admin can create Librarian or Admin accounts
router.post(
  '/register-staff',
  protect,
  authorise('Admin'),
  authController.register // Re-uses register; caller passes the desired role
);

module.exports = router;
