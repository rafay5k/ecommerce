const express = require('express');
const router = express.Router();

// For now, just a basic route structure
// This can be expanded later for category management

// @route   GET /api/categories
// @desc    Get all categories
// @access  Public
router.get('/', (req, res) => {
    // Return basic categories for now
    const categories = [
        { _id: '1', name: 'T-Shirts', description: 'Comfortable T-Shirts' },
        { _id: '2', name: 'Hoodies', description: 'Warm Hoodies' },
        { _id: '3', name: 'Accessories', description: 'Fashion Accessories' },
        { _id: '4', name: 'Sweatshirts', description: 'Cozy Sweatshirts' },
        { _id: '5', name: 'Polos', description: 'Classic Polo Shirts' },
        { _id: '6', name: 'Jackets', description: 'Stylish Jackets' }
    ];
    res.json(categories);
});

module.exports = router;