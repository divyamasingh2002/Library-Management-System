// --- File: routes/searchRoutes.js ---
// Responsibility: Public catalog search — no authentication required.
// Patrons, guests, and unauthenticated users can browse the catalog freely.

const express          = require('express');
const router           = express.Router();
const searchController = require('../controllers/searchController');

// GET /api/search   → public catalog search
// No protect / authorise middleware — intentionally open
router.get('/', searchController.searchCatalog);

module.exports = router;
