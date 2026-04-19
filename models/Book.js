// --- File: models/Book.js ---
// Responsibility: Define the MongoDB schema and model for library resources (books, media).
//
// The `availableCopies` field is a CRITICAL transactional field.
// It must ONLY be modified via atomic operations inside the transaction controller
// to prevent race conditions when multiple librarians work simultaneously.
// Mongoose validators enforce that copies never go negative.

const mongoose = require('mongoose');

// ─── Schema definition ───────────────────────────────────────────────────────
const bookSchema = new mongoose.Schema(
  {
    // International Standard Book Number — primary catalog identifier
    isbn: {
      type:     String,
      required: [true, 'ISBN is required'],
      unique:   true,
      trim:     true,
    },

    title: {
      type:     String,
      required: [true, 'Title is required'],
      trim:     true,
    },

    author: {
      type:     String,
      required: [true, 'Author is required'],
      trim:     true,
    },

    publisher: {
      type:  String,
      trim:  true,
    },

    publicationYear: {
      type: Number,
      min:  [1000, 'Publication year seems too old'],
      max:  [new Date().getFullYear() + 1, 'Publication year cannot be in the far future'],
    },

    genre: {
      type:  String,
      trim:  true,
    },

    // Total physical copies owned by the library
    totalCopies: {
      type:    Number,
      required: true,
      min:     [0, 'Total copies cannot be negative'],
      default: 1,
    },

    // Copies currently on the shelf (not checked out).
    // INVARIANT: 0 <= availableCopies <= totalCopies
    // Updated atomically by the transaction controller using $inc to prevent
    // lost-update race conditions under concurrent checkout/return requests.
    availableCopies: {
      type:    Number,
      required: true,
      min:     [0, 'Available copies cannot be negative'],
      default: 1,
    },

    // Optional cover image URL for the frontend
    coverImageUrl: {
      type: String,
    },

    // Soft-delete flag — allows removing from catalog without losing history
    isDeleted: {
      type:    Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
  }
);

// ─── Indexes ──────────────────────────────────────────────────────────────────
// Text index enables fast full-text search on title and author fields
// (used by the public /api/search endpoint)
bookSchema.index({ title: 'text', author: 'text' });

// Compound index for genre + title supports the admin book-list filter
bookSchema.index({ genre: 1, title: 1 });

// ─── Virtual: isAvailable ────────────────────────────────────────────────────
// Convenience property — true when at least one copy is on the shelf
bookSchema.virtual('isAvailable').get(function () {
  return this.availableCopies > 0;
});

// ─── Export model ─────────────────────────────────────────────────────────────
module.exports = mongoose.model('Book', bookSchema);
