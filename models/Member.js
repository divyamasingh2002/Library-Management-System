// --- File: models/Member.js ---
// Responsibility: Extend User accounts with library-specific patron information.
// A Member document is created when a Patron-role user registers for library membership.
// It stores membership status, join date, and links back to the User via a ref.

const mongoose = require('mongoose');

// ─── Schema definition ───────────────────────────────────────────────────────
const memberSchema = new mongoose.Schema(
  {
    // One-to-one link to the User collection.
    // Using ObjectId ref enables Mongoose populate() to join user data.
    user_id: {
      type:     mongoose.Schema.Types.ObjectId,
      ref:      'User',
      required: [true, 'A member must be linked to a user account'],
      unique:   true, // Each user can have at most one membership record
    },

    // Human-readable membership identifier (e.g. "LIB-00042")
    membershipNumber: {
      type:   String,
      unique: true,
      trim:   true,
    },

    // Library card expiry date — used to gate checkouts on expired memberships
    membershipExpiryDate: {
      type: Date,
    },

    // Current membership state
    // 'Active'    → can check out books
    // 'Suspended' → has overdue items or unpaid fines; blocked from checkouts
    // 'Expired'   → membership period has lapsed; needs renewal
    membershipStatus: {
      type:    String,
      enum:    ['Active', 'Suspended', 'Expired'],
      default: 'Active',
    },

    // Optional physical address for library correspondence
    address: {
      street: String,
      city:   String,
      state:  String,
      zip:    String,
    },

    // Phone number for overdue notices
    phone: {
      type: String,
      trim: true,
    },

    // Maximum books this member can have checked out simultaneously.
    // Default is 5; Admin can increase for special patrons.
    checkoutLimit: {
      type:    Number,
      default: 5,
      min:     1,
    },
  },
  {
    timestamps: true,
  }
);

// ─── Pre-save hook: auto-generate membershipNumber ───────────────────────────
// If no membership number is provided, generate one from the ObjectId.
// Format: "LIB-" + last 6 hex chars of the document _id (uppercase)
memberSchema.pre('save', function (next) {
  if (!this.membershipNumber) {
    this.membershipNumber = 'LIB-' + this._id.toString().slice(-6).toUpperCase();
  }
  next();
});

// ─── Instance method: isEligibleForCheckout ──────────────────────────────────
// Usage: const eligible = member.isEligibleForCheckout();
// Returns false when the membership is suspended, expired, or the expiry date has passed.
memberSchema.methods.isEligibleForCheckout = function () {
  if (this.membershipStatus !== 'Active') return false;
  if (this.membershipExpiryDate && this.membershipExpiryDate < new Date()) return false;
  return true;
};

// ─── Export model ─────────────────────────────────────────────────────────────
module.exports = mongoose.model('Member', memberSchema);
