const express = require('express');
const { getModels, getPerformance } = require('../controllers/modelController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.get('/', getModels);
router.get('/performance', protect, getPerformance);

module.exports = router;
