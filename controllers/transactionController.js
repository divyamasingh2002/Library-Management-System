// --- File: controllers/transactionController.js ---
// Responsibility: Checkout and return logic — the core transactional operations.
//
// CRITICAL CONCURRENCY NOTE
// ──────────────────────────
// availableCopies is updated using MongoDB's atomic $inc operator, NOT a read-then-write
// pattern. This prevents a race condition where two simultaneous checkouts of the last
// copy could both pass the availableCopies > 0 check before either update lands.
//
// Ideally, for true ACID guarantees, this should be wrapped in a MongoDB session/transaction.
// The code below uses the simpler atomic $inc + findOneAndUpdate with a condition filter
// (availableCopies: { $gt: 0 }), which is safe for most practical loads.

const Transaction = require('../models/Transaction');
const Book        = require('../models/Book');
const Member      = require('../models/Member');

// ─── Default loan period ─────────────────────────────────────────────────────
const LOAN_DAYS = 14; // Two-week checkout period

// ─── GET /api/transactions/active ────────────────────────────────────────────
/**
 * getActiveTransactions
 * Returns all transactions where the book has not been returned (status = 'Active').
 * Populates book title and member info for the librarian dashboard display.
 *
 * Query params:
 *   ?overdue=true  → filter to only overdue transactions
 */
const getActiveTransactions = async (req, res) => {
  try {
    const filter = { status: 'Active' };

    if (req.query.overdue === 'true') {
      filter.dueDate = { $lt: new Date() };
    }

    const transactions = await Transaction.find(filter)
      .populate('book_id',   'title isbn author')
      .populate({
        path:     'member_id',
        populate: { path: 'user_id', select: 'username email' },
      })
      .sort({ dueDate: 1 }); // Most urgent first

    return res.status(200).json({ success: true, count: transactions.length, transactions });
  } catch (error) {
    console.error('getActiveTransactions error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve transactions.' });
  }
};

// ─── POST /api/transactions/checkout ─────────────────────────────────────────
/**
 * checkout
 * Checks out a book to a member.
 * Body: { book_id, member_id }
 *
 * Steps:
 *   1. Validate request body.
 *   2. Verify the member exists and is eligible (not suspended/expired).
 *   3. Atomically decrement availableCopies ONLY if > 0.
 *      If the update returns null, the last copy was taken concurrently → 409.
 *   4. Create the Transaction record.
 *   5. Return the new transaction.
 */
const checkout = async (req, res) => {
  const { book_id, member_id } = req.body;

  if (!book_id || !member_id) {
    return res.status(400).json({
      success: false,
      message: 'book_id and member_id are required.',
    });
  }

  try {
    // ── 1. Verify member exists and is eligible ───────────────────────────
    const member = await Member.findById(member_id);
    if (!member) {
      return res.status(404).json({ success: false, message: 'Member not found.' });
    }

    if (!member.isEligibleForCheckout()) {
      return res.status(403).json({
        success: false,
        message: `Member is not eligible for checkout. Status: ${member.membershipStatus}.`,
      });
    }

    // ── 2. Check member hasn't exceeded their checkout limit ─────────────
    const activeCount = await Transaction.countDocuments({
      member_id,
      status: 'Active',
    });

    if (activeCount >= member.checkoutLimit) {
      return res.status(403).json({
        success: false,
        message: `Member has reached their checkout limit of ${member.checkoutLimit} books.`,
      });
    }

    // ── 3. Atomically decrement availableCopies (safe under concurrency) ──
    // The condition { availableCopies: { $gt: 0 } } ensures we only decrement
    // if there is at least one copy available. If another request grabbed the
    // last copy between our check and this update, MongoDB returns null here.
    const updatedBook = await Book.findOneAndUpdate(
      { _id: book_id, availableCopies: { $gt: 0 }, isDeleted: false },
      { $inc: { availableCopies: -1 } },
      { new: true }
    );

    if (!updatedBook) {
      // Either the book doesn't exist, was deleted, or has no available copies
      const bookExists = await Book.findById(book_id);
      if (!bookExists || bookExists.isDeleted) {
        return res.status(404).json({ success: false, message: 'Book not found in catalog.' });
      }
      return res.status(409).json({
        success: false,
        message: 'No available copies. The book is currently fully checked out.',
      });
    }

    // ── 4. Create the Transaction record ──────────────────────────────────
    const checkoutDate = new Date();
    const dueDate      = new Date(checkoutDate);
    dueDate.setDate(dueDate.getDate() + LOAN_DAYS);

    const transaction = await Transaction.create({
      book_id,
      member_id,
      checkedOutBy: req.user.id, // Librarian performing the checkout
      checkoutDate,
      dueDate,
      status: 'Active',
    });

    return res.status(201).json({
      success:     true,
      message:     `Book checked out successfully. Due date: ${dueDate.toDateString()}.`,
      transaction: await transaction.populate('book_id', 'title isbn'),
    });
  } catch (error) {
    console.error('checkout error:', error);
    return res.status(500).json({ success: false, message: 'Checkout failed. Please try again.' });
  }
};

// ─── POST /api/transactions/return ───────────────────────────────────────────
/**
 * returnBook
 * Processes the return of a checked-out book.
 * Body: { transaction_id }
 *
 * Steps:
 *   1. Find the active transaction.
 *   2. Mark it as 'Returned' and set returnDate.
 *   3. Atomically increment the book's availableCopies.
 */
const returnBook = async (req, res) => {
  const { transaction_id } = req.body;

  if (!transaction_id) {
    return res.status(400).json({ success: false, message: 'transaction_id is required.' });
  }

  try {
    // ── 1. Find and validate the transaction ──────────────────────────────
    const transaction = await Transaction.findById(transaction_id);

    if (!transaction) {
      return res.status(404).json({ success: false, message: 'Transaction not found.' });
    }

    if (transaction.status === 'Returned') {
      return res.status(409).json({
        success: false,
        message: 'This book has already been returned.',
      });
    }

    // ── 2. Update the transaction record ──────────────────────────────────
    transaction.returnDate  = new Date();
    transaction.status      = 'Returned';
    transaction.returnedBy  = req.user.id; // Librarian processing the return
    await transaction.save();

    // ── 3. Atomically increment availableCopies ────────────────────────────
    await Book.findByIdAndUpdate(
      transaction.book_id,
      { $inc: { availableCopies: 1 } }
    );

    return res.status(200).json({
      success: true,
      message: 'Book returned successfully.',
      transaction,
    });
  } catch (error) {
    console.error('returnBook error:', error);
    return res.status(500).json({ success: false, message: 'Return failed. Please try again.' });
  }
};

module.exports = { getActiveTransactions, checkout, returnBook };
