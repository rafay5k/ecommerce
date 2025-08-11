const express = require('express');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const User = require('../models/User');
const jwt = require('jsonwebtoken');

// Middleware to verify JWT token
const verifyToken = (req, res, next) => {
  const token = req.headers.authorization?.split(' ')[1];
  
  if (!token) {
    return res.status(401).json({ message: 'No token provided' });
  }

  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your-secret-key');
    req.userId = decoded.userId;
    next();
  } catch (error) {
    return res.status(401).json({ message: 'Invalid token' });
  }
};

router.post('/create-checkout-session', verifyToken, async (req, res) => {
  try {
    const userId = req.userId;
    const { cart } = req.body;
    
    console.log('Creating checkout session for user:', userId);
    console.log('Cart data received:', JSON.stringify(cart, null, 2));

    // Validate request body
    if (!userId || typeof userId !== 'string') {
      return res.status(400).json({ message: 'Invalid or missing userId' });
    }

    // Validate cart data - handle both cart.items array and direct cart array
    let cartItems;
    if (cart && Array.isArray(cart.items)) {
      cartItems = cart.items;
    } else if (Array.isArray(cart)) {
      cartItems = cart;
    } else {
      console.error('Invalid cart data:', cart);
      return res.status(400).json({ message: 'Cart must be a non-empty array or have items property' });
    }

    if (!cartItems || cartItems.length === 0) {
      return res.status(400).json({ message: 'Cart is empty' });
    }

    // Validate cart items
    for (const item of cartItems) {
      if (!item.productId || !item.name || !item.price || !item.quantity) {
        return res.status(400).json({ message: 'Invalid cart item data - missing required fields' });
      }
      if (typeof item.price !== 'number' || item.price <= 0) {
        return res.status(400).json({ message: 'Invalid price in cart item' });
      }
      if (!Number.isInteger(item.quantity) || item.quantity <= 0) {
        return res.status(400).json({ message: 'Invalid quantity in cart item' });
      }
      if (typeof item.name !== 'string' || item.name.length > 100) {
        return res.status(400).json({ message: 'Cart item name exceeds 100 characters' });
      }
    }

    // Find user
    const user = await User.findById(userId);
    if (!user) {
      console.error('User not found:', userId);
      return res.status(404).json({ message: `User not found for ID: ${userId}` });
    }

    console.log('User found:', user.username, user.email);

    // Manage Stripe customer
    let customer;
    try {
      if (user.stripeCustomerId) {
        customer = await stripe.customers.retrieve(user.stripeCustomerId);
        if (customer.deleted) throw new Error('Customer deleted');
        console.log('Existing Stripe customer found:', customer.id);
      } else {
        customer = await stripe.customers.create({ 
          email: user.email, 
          name: user.username,
          metadata: { userId: userId.toString() }
        });
        user.stripeCustomerId = customer.id;
        await user.save();
        console.log('New Stripe customer created:', customer.id);
      }
    } catch (err) {
      console.error('Stripe customer error:', err.message);
      return res.status(500).json({ message: `Failed to manage Stripe customer: ${err.message}` });
    }

    // Create line items with proper validation - NO IMAGES to avoid URL length issues
    const lineItems = cartItems.map(item => {
      console.log('Processing cart item:', item);
      
      // Truncate name to 100 characters and add size info
      const productName = item.name.slice(0, 100) + (item.selectedSize || item.size ? ` (Size: ${item.selectedSize || item.size})` : '');
      
      return {
        price_data: {
          currency: 'pkr',
          product_data: {
            name: productName,
            // NO images to avoid URL length issues
            metadata: {
              productId: item.productId || 'unknown',
              size: item.selectedSize || item.size || 'N/A'
            }
          },
          unit_amount: Math.round(parseFloat(item.price) * 100), // PKR in cents
        },
        quantity: parseInt(item.quantity)
      };
    });

    // Simple URLs as required
    const successUrl = 'http://localhost:5000/success';
    const cancelUrl = 'http://localhost:5000/cancel';
    
    console.log('Success URL:', successUrl);
    console.log('Cancel URL:', cancelUrl);
    console.log('Line items:', JSON.stringify(lineItems, null, 2));

    // Create Checkout session
    let session;
    try {
      session = await stripe.checkout.sessions.create({
        payment_method_types: ['card'],
        line_items: lineItems,
        mode: 'payment',
        customer: customer.id,
        success_url: successUrl,
        cancel_url: cancelUrl,
        metadata: { userId: userId.toString() }
      });
      
      console.log('Checkout session created successfully:', session.id);
    } catch (err) {
      console.error('Stripe session error:', err.message);
      console.error('Full error:', err);
      return res.status(500).json({ message: `Failed to create Checkout session: ${err.message}` });
    }

    res.json({ sessionId: session.id });
  } catch (err) {
    console.error('Server error:', err.message, err.stack);
    res.status(500).json({ message: `Internal server error: ${err.message}` });
  }
});

// Verify session endpoint for success page
router.get('/verify-session/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await stripe.checkout.sessions.retrieve(sessionId);
    
    console.log('Session verification:', session.payment_status);
    
    res.json({
      payment_status: session.payment_status,
      customer_email: session.customer_details?.email,
      amount_total: session.amount_total
    });
  } catch (error) {
    console.error('Session verification error:', error);
    res.status(500).json({ message: 'Failed to verify session' });
  }
});

module.exports = router;
