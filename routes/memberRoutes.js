const router = require('express').Router();
const memberController = require('../controllers/memberController');
const { protect } = require('../middleware/authMiddleware');
const { authorise } = require('../middleware/roleMiddleware');


router.get('/me',protect, authorise('Patron'), memberController.getMembershipInfo);

module.exports = router;