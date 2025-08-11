const express = require('express');
const router = express.Router();

// @route   POST /api/webhooks/stripe
// @desc    Handle Stripe webhooks
// @access  Public (Stripe)
router.post('/stripe', (req, res) => {
    // Basic webhook handler - can be expanded later
    console.log('Stripe webhook received');
    res.status(200).send('OK');
});

module.exports = router;