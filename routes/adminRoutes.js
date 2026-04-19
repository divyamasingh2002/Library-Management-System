// --- File: routes/adminRoutes.js ---
// All routes here are protected and restricted to Admin role only.

const express         = require('express');
const router          = express.Router();
const adminController = require('../controllers/adminController');
const authController  = require('../controllers/authController');
const { protect }     = require('../middleware/authMiddleware');
const { authorise }   = require('../middleware/roleMiddleware');

// Apply protect + Admin role to every route in this file
router.use(protect, authorise('Admin'));

// ── Patron / Member management ────────────────────────────────────────────────
router.get('/patrons',           adminController.getPatrons);         // list all patrons (for dropdown)
router.get('/members',           adminController.getMembers);         // list all members
router.post('/members',          adminController.createMember);       // create a member record
router.patch('/members/:id',     adminController.updateMemberStatus); // update status / limit

// ── Staff management ──────────────────────────────────────────────────────────
router.get('/staff',                    adminController.getStaff);          // list librarians + admins
router.post('/staff',                   authController.register);           // create staff account
router.patch('/staff/:id/toggle',       adminController.toggleStaffActive); // activate / deactivate

module.exports = router;