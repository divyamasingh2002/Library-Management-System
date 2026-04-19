// --- File: server.js ---
// Responsibility: Application entry point.
// Initialises Express, loads environment variables, connects to the database,
// registers all middleware and routes, and starts listening on the configured port.

// ─── 1. Load environment variables ───────────────────────────────────────────
// Must happen BEFORE any other require() that reads process.env
require('dotenv').config();

// ─── 2. Core dependencies ────────────────────────────────────────────────────
const express    = require('express');
const cors       = require('cors');
const bodyParser = require('body-parser');
const path       = require('path');

// ─── 3. Internal modules ─────────────────────────────────────────────────────
const connectDB = require('./config/db');

// ─── 4. Route modules ────────────────────────────────────────────────────────
const authRoutes        = require('./routes/authRoutes');
const bookRoutes        = require('./routes/bookRoutes');
const transactionRoutes = require('./routes/transactionRoutes');
const searchRoutes      = require('./routes/searchRoutes');
const adminRoutes       = require('./routes/adminRoutes');
const memberRoutes      = require('./routes/memberRoutes');
// ─── 5. Connect to MongoDB ───────────────────────────────────────────────────
connectDB();

// ─── 6. Initialise Express app ───────────────────────────────────────────────
const app = express();

// ─── 7. View engine setup (EJS) ──────────────────────────────────────────────
// Express will look for .ejs files inside the /views directory
app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

// ─── 8. Global middleware ────────────────────────────────────────────────────

// CORS — allow cross-origin requests (tighten allowed origins in production)
app.use(cors());

// Parse JSON request bodies (replaces the legacy bodyParser.json())
app.use(express.json());

// Parse URL-encoded form bodies (HTML <form> submissions)
app.use(express.urlencoded({ extended: false }));

// Serve static files (CSS, client-side JS, images) from /public
app.use(express.static(path.join(__dirname, 'public')));

// ─── 9. API Routes ───────────────────────────────────────────────────────────
app.use('/api/auth',         authRoutes);
app.use('/api/books',        bookRoutes);
app.use('/api/transactions', transactionRoutes);
app.use('/api/search',       searchRoutes);
app.use('/api/admin',        adminRoutes);
app.use('/api/member',       memberRoutes)
// ─── 10. EJS View Routes ─────────────────────────────────────────────────────
// These routes render server-side HTML pages (not JSON).
// The EJS templates use fetch() / XMLHttpRequest to call the JSON API endpoints above.

// Login page
app.get('/', (req, res) => res.render('login'));
app.get('/login', (req, res) => res.render('login'));
app.get('/register', (req, res) => res.render('register'));
// Public patron catalog
app.get('/catalog', (req, res) => res.render('patron_view'));

// Librarian dashboard (the JWT is verified client-side before rendering;
// sensitive data is gated by the API middleware, not this route)
app.get('/dashboard', (req, res) => res.render('librarian_dashboard'));

// ─── 11. 404 catch-all ───────────────────────────────────────────────────────
app.use((req, res) => {
  res.status(404).json({ success: false, message: 'Route not found' });
});

// ─── 12. Global error handler ────────────────────────────────────────────────
// Express calls this 4-parameter middleware when next(err) is called
// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err.stack);
  res.status(500).json({ success: false, message: 'Internal Server Error' });
});

// ─── 13. Start server ────────────────────────────────────────────────────────
const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`🚀  LMS server running on http://localhost:${PORT}`);
  console.log(`   Environment : ${process.env.NODE_ENV || 'development'}`);
});
