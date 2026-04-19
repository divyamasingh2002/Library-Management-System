// --- File: routes/transactionRoutes.js ---
// Responsibility: Checkout and return routes — restricted to Librarian and Admin roles.

const express               = require('express');
const router                = express.Router();
const transactionController = require('../controllers/transactionController');
const { protect }           = require('../middleware/authMiddleware');
const { authorise }         = require('../middleware/roleMiddleware');

// GET  /api/transactions/active   → list all active (not-yet-returned) transactions
router.get(
  '/active',
  protect,
  authorise('Librarian', 'Admin'),
  transactionController.getActiveTransactions
);

// POST /api/transactions/checkout → check out a book to a member
router.post(
  '/checkout',
  protect,
  authorise('Librarian', 'Admin'),
  transactionController.checkout
);

// POST /api/transactions/return   → process a book return
router.post(
  '/return',
  protect,
  authorise('Librarian', 'Admin'),
  transactionController.returnBook
);

module.exports = router;
