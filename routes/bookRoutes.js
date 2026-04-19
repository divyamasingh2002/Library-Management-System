// --- File: routes/bookRoutes.js ---
// Responsibility: CRUD routes for the Book catalog — all restricted to Admin role.

const express        = require('express');
const router         = express.Router();
const bookController = require('../controllers/bookController');
const { protect }    = require('../middleware/authMiddleware');
const { authorise }  = require('../middleware/roleMiddleware');

// All book management routes require authentication AND Admin role.
// The middleware chain: protect → authorise('Admin') → controller
// If protect fails (no/invalid JWT) → 401 before authorise even runs.
// If authorise fails (wrong role)   → 403 before controller runs.

// GET  /api/books           → list / search catalog (Librarians can also view)
router.get('/',    protect, authorise('Admin', 'Librarian'), bookController.getBooks);

// POST /api/books           → add new book
router.post('/',   protect, authorise('Admin'),             bookController.createBook);

// PUT  /api/books/:id       → update book metadata
router.put('/:id', protect, authorise('Admin'),             bookController.updateBook);

// DELETE /api/books/:id     → soft-delete book
router.delete('/:id', protect, authorise('Admin'),          bookController.deleteBook);

module.exports = router;
