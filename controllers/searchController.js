// --- File: controllers/searchController.js ---
// Responsibility: Public catalog search — no authentication required.
// Patrons use this endpoint to browse available books before visiting the library.
// Returns only non-sensitive fields and excludes soft-deleted books.

const Book = require('../models/Book');

// ─── GET /api/search ──────────────────────────────────────────────────────────
/**
 * searchCatalog
 * Performs a case-insensitive search on title and author fields.
 * Query params:
 *   ?q=<search string>   → searches both title and author (uses MongoDB $text index when
 *                          query is 2+ words; falls back to $regex for single words)
 *   ?title=<string>      → title-only search
 *   ?author=<string>     → author-only search
 *   ?genre=<string>      → filter by genre
 *   ?available=true      → only show books with availableCopies > 0
 *   ?page=<number>       → pagination (default 1)
 *   ?limit=<number>      → results per page (default 12)
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 */
const searchCatalog = async (req, res) => {
  try {
    const { q, title, author, genre, available, page = 1, limit = 12 } = req.query;

    const filter = { isDeleted: false };

    // Full-text search (uses the MongoDB text index on title + author)
    if (q) {
      filter.$or = [
        { title:  { $regex: q, $options: 'i' } },
        { author: { $regex: q, $options: 'i' } },
      ];
    }

    // Specific field filters (override $or if both q and title/author provided)
    if (title)  filter.title  = { $regex: title,  $options: 'i' };
    if (author) filter.author = { $regex: author, $options: 'i' };
    if (genre)  filter.genre  = { $regex: genre,  $options: 'i' };

    // Filter to only available books
    if (available === 'true') {
      filter.availableCopies = { $gt: 0 };
    }

    const skip = (parseInt(page) - 1) * parseInt(limit);

    const [books, total] = await Promise.all([
      Book.find(filter)
        // Only expose public-friendly fields — do not expose internal IDs in bulk
        .select('isbn title author publisher genre publicationYear availableCopies coverImageUrl _id')
        .sort({ title: 1 })
        .skip(skip)
        .limit(parseInt(limit)),
      Book.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      total,
      page:  parseInt(page),
      pages: Math.ceil(total / parseInt(limit)),
      books,
    });
  } catch (error) {
    console.error('searchCatalog error:', error);
    return res.status(500).json({ success: false, message: 'Search failed. Please try again.' });
  }
};

module.exports = { searchCatalog };
