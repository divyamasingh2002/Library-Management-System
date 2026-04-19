// --- File: models/User.js ---
// Responsibility: Define the MongoDB schema and model for system users.
// This covers all roles: Patron, Librarian, and Admin.
//
// Security note: Passwords are NEVER stored in plain text.
// A pre-save Mongoose hook hashes the password with bcryptjs before
// persisting it to the database. The comparePassword instance method
// provides a safe way to verify a candidate password at login time.

const mongoose = require('mongoose');
const bcrypt   = require('bcryptjs');

// ─── Schema definition ───────────────────────────────────────────────────────
const userSchema = new mongoose.Schema(
  {
    // Human-readable login handle; must be unique across the system
    username: {
      type:      String,
      required:  [true, 'Username is required'],
      unique:    true,
      trim:      true,
      minlength: [3, 'Username must be at least 3 characters'],
    },

    // Hashed password — raw value is set by the caller; hashing is done in
    // the pre-save hook below so the plain text never touches the DB
    password: {
      type:     String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
      // Prevent the password hash from being returned in query results by default
      select:   false,
    },

    // Contact email; must be unique and is validated by a basic regex
    email: {
      type:     String,
      required: [true, 'Email is required'],
      unique:   true,
      lowercase: true,
      trim:     true,
      match:    [/^\S+@\S+\.\S+$/, 'Please provide a valid email address'],
    },

    // RBAC role — determines which API endpoints the user can access.
    // 'Patron'    → read-only catalog access + personal transaction history
    // 'Librarian' → checkout / return management
    // 'Admin'     → full CRUD on books + all librarian capabilities
    role: {
      type:    String,
      enum:    ['Patron', 'Librarian', 'Admin'],
      default: 'Patron',
    },

    // Soft-disable an account without deleting it
    isActive: {
      type:    Boolean,
      default: true,
    },
  },
  {
    // Automatically add createdAt and updatedAt fields
    timestamps: true,
  }
);

// ─── Pre-save hook: hash password ────────────────────────────────────────────
// Runs before every .save() call.
// We only re-hash when the password field has actually been modified to avoid
// double-hashing on unrelated updates (e.g., changing the email).
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  try {
    // saltRounds = 12 is a good balance between security and performance (2025 standard)
    const salt = await bcrypt.genSalt(12);
    this.password = await bcrypt.hash(this.password, salt);
    next();
  } catch (err) {
    next(err);
  }
});

// ─── Instance method: comparePassword ────────────────────────────────────────
// Usage: const isMatch = await user.comparePassword(candidatePassword);
// Using bcrypt.compare() is timing-safe and avoids timing-attack vulnerabilities
// that a naive string comparison would introduce.
userSchema.methods.comparePassword = async function (candidatePassword) {
  // `this.password` is available here because authController explicitly
  // selects it with `.select('+password')` before calling this method.
  return bcrypt.compare(candidatePassword, this.password);
};

// ─── Export model ─────────────────────────────────────────────────────────────
module.exports = mongoose.model('User', userSchema);
