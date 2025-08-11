const express = require('express');
const router = express.Router();
const Transaction = require('../models/Transaction');
const User = require('../models/User');
const { verifyToken } = require('../middleware/auth');

// GET /api/transactions/user/:userId - Get transactions for a specific user
router.get('/user/:userId', verifyToken, async (req, res) => {
  try {
    const { userId } = req.params;
    
    // Verify the user exists
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Get transactions for the user, populate product details
    const transactions = await Transaction.find({ userId })
      .populate('cart.productId', 'name price discountedPrice imageUrl')
      .sort({ createdAt: -1 }); // Most recent first
    
    res.json(transactions);
  } catch (err) {
    console.error('Transaction fetch error:', err.message);
    res.status(500).json({ message: `Internal server error: ${err.message}` });
  }
});

// GET /api/transactions - Get all transactions (admin only)
router.get('/', verifyToken, async (req, res) => {
  try {
    const transactions = await Transaction.find()
      .populate('userId', 'username email')
      .populate('cart.productId', 'name price discountedPrice imageUrl')
      .sort({ createdAt: -1 });
    
    res.json(transactions);
  } catch (err) {
    console.error('Transaction fetch error:', err.message);
    res.status(500).json({ message: `Internal server error: ${err.message}` });
  }
});

module.exports = router;
