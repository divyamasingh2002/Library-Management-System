// --- File: controllers/authController.js ---
// Responsibility: Handle user authentication (login).
// This controller validates credentials, generates a signed JWT, and returns it
// to the client. The client must include this token in subsequent API requests.

const jwt  = require('jsonwebtoken');
const User = require('../models/User');

// ─── Helper: generate JWT ────────────────────────────────────────────────────
/**
 * generateToken
 * Creates a signed JWT containing the user's id, username, and role.
 * The token is signed with the JWT_SECRET from the environment.
 * Expiry is controlled by JWT_EXPIRES_IN (e.g. "8h").
 *
 * @param  {object} user  Mongoose User document
 * @returns {string}      Signed JWT string
 *
 * Security note: Only non-sensitive, frequently-needed fields go in the payload.
 * Never put passwords or full PII in a JWT — the payload is base64 encoded, not encrypted.
 */
const generateToken = (user) => {
  const payload = {
    id:       user._id,
    username: user.username,
    role:     user.role,
  };

  return jwt.sign(payload, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '8h',
  });
};

// ─── POST /api/auth/login ────────────────────────────────────────────────────
/**
 * login
 * Accepts { username, password } in the request body.
 * 1. Finds the user by username (explicitly selecting the password hash).
 * 2. Verifies the candidate password against the bcrypt hash.
 * 3. Returns a JWT and safe user info on success.
 *
 * Intentional vagueness in error messages prevents user enumeration attacks
 * (i.e. an attacker cannot tell whether the username or password was wrong).
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 */
const login = async (req, res) => {
  const { username, password } = req.body;

  // ── 1. Input validation ──────────────────────────────────────────────────
  if (!username || !password) {
    return res.status(400).json({
      success: false,
      message: 'Username and password are required.',
    });
  }

  try {
    // ── 2. Look up user — explicitly select password (excluded by default) ──
    const user = await User.findOne({ username }).select('+password');
    console.log('Login attempt for username:', username, '----User found:', user);

    if (!user) {
      // Return the SAME message as a wrong password (user enumeration prevention)
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
      });
    }

    // ── 3. Check account is active ──────────────────────────────────────────
    if (!user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your account has been deactivated. Please contact the library.',
      });
    }

    // ── 4. Compare password using bcrypt's timing-safe compare ──────────────
    const isMatch = await user.comparePassword(password);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Invalid username or password.',
      });
    }

    // ── 5. Generate JWT ──────────────────────────────────────────────────────
    const token = generateToken(user);

    // ── 6. Respond with token and safe user profile ──────────────────────────
    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      token,
      user: {
        id:       user._id,
        username: user.username,
        email:    user.email,
        role:     user.role,
      },
    });
  } catch (error) {
    console.error('Login error:', error);
    return res.status(500).json({
      success: false,
      message: 'An error occurred during login. Please try again.',
    });
  }
};

// ─── POST /api/auth/register (Admin use — creates any role) ─────────────────
/**
 * register
 * Creates a new user account. Open registration can be scoped to 'Patron' only;
 * creating Librarian/Admin accounts should be restricted to an Admin-only route.
 *
 * @param {import('express').Request}  req
 * @param {import('express').Response} res
 */
const register = async (req, res) => {
  const { username, password, email, role } = req.body;

  if (!username || !password || !email) {
    return res.status(400).json({
      success: false,
      message: 'username, password, and email are all required.',
    });
  }

  try {
    // Duplicate check (Mongoose unique index will also catch this, but a
    // pre-check gives a friendlier error message)
    const existing = await User.findOne({ $or: [{ username }, { email }] });
    if (existing) {
      return res.status(409).json({
        success: false,
        message: 'A user with that username or email already exists.',
      });
    }

    const user = await User.create({
      username,
      password,
      email,
      // Default to Patron unless an explicit role is provided.
      // Caller should be an Admin-protected route if setting Librarian/Admin.
      role: role || 'Patron',
    });

    const token = generateToken(user);

    return res.status(201).json({
      success: true,
      message: 'Account created successfully.',
      token,
      user: {
        id:       user._id,
        username: user.username,
        email:    user.email,
        role:     user.role,
      },
    });
  } catch (error) {
    console.error('Register error:', error);
    return res.status(500).json({
      success: false,
      message: 'Could not create account. Please try again.',
    });
  }
};

module.exports = { login, register };
