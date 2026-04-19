// --- File: models/Transaction.js ---
// Responsibility: Record every checkout and return event.
// A Transaction document is the authoritative audit trail for borrowed resources.
//
// Lifecycle:
//   1. POST /api/transactions/checkout → creates a Transaction with returnDate = null
//   2. POST /api/transactions/return   → sets returnDate = now, status = 'Returned'
//
// The transaction controller uses atomic $inc on the Book document (not a separate
// query-then-save pattern) to keep availableCopies consistent under concurrency.

const mongoose = require('mongoose');

// ─── Schema definition ───────────────────────────────────────────────────────
const transactionSchema = new mongoose.Schema(
  {
    // Reference to the Book that was checked out
    book_id: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Book',
      required: [true, 'book_id is required'],
    },

    // Reference to the Member who borrowed the book
    member_id: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'Member',
      required: [true, 'member_id is required'],
    },

    // The librarian who processed the checkout (accountability trail)
    checkedOutBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
    },

    // The librarian who processed the return
    returnedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref:  'User',
    },

    // When the book left the library
    checkoutDate: {
      type:    Date,
      default: Date.now,
    },

    // When the book must be back; calculated as checkoutDate + loan period
    dueDate: {
      type:     Date,
      required: [true, 'dueDate is required'],
    },

    // Null until the book is returned — used as the "still checked out" indicator
    returnDate: {
      type:    Date,
      default: null,
    },

    // Lifecycle status for quick queries
    // 'Active'   → currently checked out (returnDate is null)
    // 'Returned' → book has been returned
    // 'Overdue'  → past dueDate, not yet returned (set by a scheduled job or on-read)
    status: {
      type:    String,
      enum:    ['Active', 'Returned', 'Overdue'],
      default: 'Active',
    },

    // Any notes added by the librarian (e.g. "cover slightly damaged")
    notes: {
      type: String,
      trim: true,
    },
  },
  {
    timestamps: true,
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
// Quickly find all active transactions for a member (overdues dashboard)
transactionSchema.index({ member_id: 1, status: 1 });

// Quickly find all active transactions for a specific book (availability check)
transactionSchema.index({ book_id: 1, status: 1 });

// ─── Virtual: isOverdue ───────────────────────────────────────────────────────
// Computed on the fly — true when the loan is still active but past the due date
transactionSchema.virtual('isOverdue').get(function () {
  return this.status === 'Active' && this.dueDate < new Date();
});

// ─── Export model ─────────────────────────────────────────────────────────────
module.exports = mongoose.model('Transaction', transactionSchema);
