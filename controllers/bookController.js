// --- File: controllers/bookController.js ---
// Responsibility: CRUD operations for the Book/Resource catalog.
// All routes require Admin role (enforced in bookRoutes.js via roleMiddleware).

const Book = require('../models/Book');

// ─── GET /api/books ───────────────────────────────────────────────────────────
/**
 * getBooks
 * Returns the book catalog with optional filters for title and genre.
 * Query params:
 *   ?title=<string>  → case-insensitive partial match on title
 *   ?genre=<string>  → exact match on genre
 *   ?page=<number>   → page number (default 1)
 *   ?limit=<number>  → results per page (default 20)
 */
const getBooks = async (req, res) => {
  try {
    const { title, genre, page = 1, limit = 20 } = req.query;

    // Build a dynamic filter object
    const filter = { isDeleted: false };

    if (title) {
      // Case-insensitive regex search on the title field
      filter.title = { $regex: title, $options: 'i' };
    }

    if (genre) {
      filter.genre = { $regex: genre, $options: 'i' };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [books, total] = await Promise.all([
      Book.find(filter)
        .select('isbn title author genre totalCopies availableCopies publicationYear')
        .sort({ title: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Book.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page:    parseInt(page),
      pages:   Math.ceil(total / parseInt(limit)),
      books,
    });
  } catch (error) {
    console.error('getBooks error:', error);
    return res.status(500).json({ success: false, message: 'Failed to retrieve books.' });
  }
};

// ─── POST /api/books ──────────────────────────────────────────────────────────
/**
 * createBook
 * Adds a new resource to the catalog.
 * Body: { isbn, title, author, publisher, publicationYear, genre, totalCopies }
 *
 * availableCopies is initialised to totalCopies (all copies start on the shelf).
 * ISBN uniqueness is enforced by the Mongoose schema unique index.
 */
const createBook = async (req, res) => {
  try {
    const {
      isbn, title, author, publisher,
      publicationYear, genre, totalCopies, coverImageUrl,
    } = req.body;

    if (!isbn || !title || !author || totalCopies === undefined) {
      return res.status(400).json({
        success: false,
        message: 'isbn, title, author, and totalCopies are required.',
      });
    }

    // Check ISBN uniqueness explicitly for a clear error message
    const existing = await Book.findOne({ isbn });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: `A book with ISBN "${isbn}" already exists.`,
      });
    }

    const book = await Book.create({
      isbn,
      title,
      author,
      publisher,
      publicationYear,
      genre,
      totalCopies:     parseInt(totalCopies),
      // All copies are on the shelf at creation time
      availableCopies: parseInt(totalCopies),
      coverImageUrl,
    });

    return res.status(201).json({ success: true, book });
  } catch (error) {
    console.error('createBook error:', error);
    // Mongoose validation errors have a specific shape
    if (error.name === 'ValidationError') {
      return res.status(400).json({ success: false, message: error.message });
    }
    return res.status(500).json({ success: false, message: 'Failed to create book.' });
  }
};

// ─── PUT /api/books/:id ───────────────────────────────────────────────────────
/**
 * updateBook
 * Updates metadata fields of a book (title, author, publisher, etc.).
 *
 * IMPORTANT: availableCopies and totalCopies adjustments follow special rules:
 *   - If totalCopies increases by N, availableCopies also increases by N.
 *   - Decreasing totalCopies below current checkouts is rejected.
 * This logic keeps the copy counts consistent without a full recalculation.
 */
const updateBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book || book.isDeleted) {
      return res.status(404).json({ success: false, message: 'Book not found.' });
    }

    const allowedUpdates = [
      'title', 'author', 'publisher', 'publicationYear',
      'genre', 'coverImageUrl',
    ];

    // Apply only the whitelisted fields from the request body
    allowedUpdates.forEach((field) => {
      if (req.body[field] !== undefined) {
        book[field] = req.body[field];
      }
    });

    // Handle totalCopies change carefully
    if (req.body.totalCopies !== undefined) {
      const newTotal    = parseInt(req.body.totalCopies);
      const delta       = newTotal - book.totalCopies;
      const checkedOut  = book.totalCopies - book.availableCopies;

      if (newTotal < checkedOut) {
        return res.status(400).json({
          success: false,
          message: `Cannot reduce total copies below the number currently checked out (${checkedOut}).`,
        });
      }

      book.totalCopies     = newTotal;
      book.availableCopies = book.availableCopies + delta;
    }

    await book.save();
    return res.status(200).json({ success: true, book });
  } catch (error) {
    console.error('updateBook error:', error);
    return res.status(500).json({ success: false, message: 'Failed to update book.' });
  }
};

// ─── DELETE /api/books/:id ────────────────────────────────────────────────────
/**
 * deleteBook
 * Soft-deletes a book (sets isDeleted = true).
 * Physical removal would erase transaction history, so we prefer soft delete.
 */
const deleteBook = async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);

    if (!book || book.isDeleted) {
      return res.status(404).json({ success: false, message: 'Book not found.' });
    }

    book.isDeleted = true;
    await book.save();

    return res.status(200).json({ success: true, message: 'Book removed from catalog.' });
  } catch (error) {
    console.error('deleteBook error:', error);
    return res.status(500).json({ success: false, message: 'Failed to delete book.' });
  }
};

module.exports = { getBooks, createBook, updateBook, deleteBook };
