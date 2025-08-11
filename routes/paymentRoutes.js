const express = require('express');
const router = express.Router();
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
const User = require('../models/User');
const jwt = require('jsonwebtoken');
const { generateOrderId, validateOrderId } = require('../utils/orderIdGenerator');

// Utility function to construct product metadata within Stripe's limits
const constructProductMetadata = (cartItems) => {
  const metadata = {};
  const timestamp = new Date().toISOString();
  
  try {
    // Stripe metadata limits: 50 keys max, 500 chars per key, 500 chars per value
    // Use compact naming: p1_name, p1_price, p1_qty, p2_name, etc.
    
    cartItems.forEach((item, index) => {
      const prefix = `p${index + 1}`;
      
      // Truncate values to fit within 500-character limit
      const truncate = (str, maxLength = 490) => {
        return str && str.length > maxLength ? str.substring(0, maxLength) + '...' : str;
      };
      
      // Product name (truncated to fit metadata limits)
      if (item.name) {
        metadata[`${prefix}_name`] = truncate(item.name.toString());
      }
      
      // Product price (use discounted price if available)
      const price = item.discountedPrice || item.price;
      if (price !== undefined && price !== null) {
        metadata[`${prefix}_price`] = price.toString();
      }
      
      // Product quantity
      if (item.quantity !== undefined && item.quantity !== null) {
        metadata[`${prefix}_qty`] = item.quantity.toString();
      }
      
      // Product size (if available)
      if (item.size || item.selectedSize) {
        metadata[`${prefix}_size`] = truncate((item.size || item.selectedSize).toString());
      }
      
      // Product ID (for reference)
      if (item.productId) {
        metadata[`${prefix}_id`] = item.productId.toString();
      }
      
      // Item subtotal
      if (price && item.quantity) {
        metadata[`${prefix}_subtotal`] = (price * item.quantity).toString();
      }
    });
    
    // Add summary metadata
    metadata.meta_timestamp = timestamp;
    metadata.meta_version = 'v2.0_enhanced';
    
    console.log(`📊 Product metadata constructed for ${cartItems.length} items:`, metadata);
    
    // Validate metadata size (Stripe allows max 50 keys)
    const keyCount = Object.keys(metadata).length;
    if (keyCount > 50) {
      console.warn(`⚠️ Metadata has ${keyCount} keys, exceeding Stripe's 50-key limit. Truncating...`);
      
      // Calculate how many products we can fit (each product uses ~6 keys)
      // Reserve 5 keys for metadata info, leaving 45 for products
      const maxProducts = Math.floor(45 / 6); // ~7 products max
      const truncatedMetadata = {};
      
      // Keep first N products
      for (let i = 1; i <= maxProducts; i++) {
        const prefix = `p${i}`;
        Object.keys(metadata).forEach(key => {
          if (key.startsWith(prefix + '_')) {
            truncatedMetadata[key] = metadata[key];
          }
        });
      }
      
      // Add metadata info
      truncatedMetadata.meta_timestamp = metadata.meta_timestamp;
      truncatedMetadata.meta_version = metadata.meta_version;
      truncatedMetadata.meta_truncated = 'true';
      truncatedMetadata.meta_original_count = cartItems.length.toString();
      truncatedMetadata.meta_included_count = maxProducts.toString();
      
      console.log(`🔄 Metadata truncated to ${maxProducts} products (${Object.keys(truncatedMetadata).length} keys)`);
      return truncatedMetadata;
    }
    
    return metadata;
    
  } catch (error) {
    console.error('❌ Error constructing product metadata:', error);
    // Return minimal metadata on error
    return {
      meta_error: 'metadata_construction_failed',
      meta_timestamp: timestamp,
      item_count: cartItems.length.toString()
    };
  }
};

// JWT Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  
  if (!token) {
    return res.status(401).json({ message: 'Authorization token required' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'mini_ecommerce_cart_jwt_secret_key_2024_secure_and_long');
    req.user = { id: decoded.userId, username: decoded.username, role: decoded.role };
    console.log('Authenticated user for payment:', req.user);
    next();
  } catch (err) {
    console.error('JWT verification error:', err.message);
    return res.status(401).json({ message: `Invalid or expired token: ${err.message}` });
  }
};

router.post('/create-checkout-session', authenticateToken, async (req, res) => {
  try {
    const { cart, customerInfo, metadata } = req.body;
    const userId = req.user.id; // Extract userId from JWT token
    
    console.log('POST /api/payments/create-checkout-session called:', { 
      userId, 
      cartStructure: cart ? (Array.isArray(cart) ? 'Array' : 'Object') : 'Missing',
      hasCustomerInfo: !!customerInfo,
      metadata,
      cart: JSON.stringify(cart, null, 2) 
    });

    if (!process.env.STRIPE_SECRET_KEY) {
      console.error('STRIPE_SECRET_KEY is not set');
      throw new Error('STRIPE_SECRET_KEY is not set in environment variables');
    }

    // Handle both cart structures: direct array or object with items property
    let cartItems;
    if (Array.isArray(cart)) {
      cartItems = cart;
    } else if (cart && cart.items && Array.isArray(cart.items)) {
      cartItems = cart.items;
    } else {
      console.error('Invalid cart structure:', { cart });
      return res.status(400).json({ message: 'Missing or invalid cart data. Expected array or object with items property.' });
    }

    if (!userId || !cartItems || cartItems.length === 0) {
      console.error('Invalid request data:', { userId, cartItemsCount: cartItems ? cartItems.length : 0 });
      return res.status(400).json({ message: 'Missing or invalid cart or userId' });
    }

    const user = await User.findById(userId);
    if (!user) {
      console.error('User not found:', userId);
      return res.status(404).json({ message: 'User not found' });
    }

    console.log('User found:', { username: user.username, email: user.email });

    const lineItems = cartItems.map(item => {
      if (!item.productId || !item.name || !item.quantity || item.quantity < 1 || isNaN(item.price)) {
        console.error('Invalid cart item:', item);
        throw new Error(`Invalid cart item: ${JSON.stringify(item)}`);
      }
      
      // Handle both price structures
      const price = item.discountedPrice || item.price;
      const unitAmount = Math.round(price * 100); // PKR to paisa
      
      if (unitAmount <= 0) {
        console.error('Invalid price for item:', item.name, unitAmount);
        throw new Error(`Invalid price for item ${item.name}: ${unitAmount}`);
      }
      
      return {
        price_data: {
          currency: 'pkr',
          product_data: {
            name: `${item.name}${item.size || item.selectedSize ? ` (Size: ${item.size || item.selectedSize})` : ''}`,
            metadata: {
              productId: item.productId.toString(),
              size: (item.size || item.selectedSize || 'N/A').toString(),
              quantity: item.quantity.toString(),
              price: item.price.toString(),
              discountedPrice: item.discountedPrice ? item.discountedPrice.toString() : ''
            }
          },
          unit_amount: unitAmount
        },
        quantity: item.quantity
      };
    });

    console.log('Creating Stripe session with line items:', JSON.stringify(lineItems, null, 2));
    
    // Generate unique order ID
    const orderId = generateOrderId(userId);
    console.log(`🆔 Generated Order ID: ${orderId} for user: ${userId}`);
    
    // Construct detailed product metadata within Stripe's limits
    const productMetadata = constructProductMetadata(cartItems);
    console.log('🏷️ Product metadata constructed:', productMetadata);
    
    // Calculate metadata sizes for debugging
    const productMetadataSize = JSON.stringify(productMetadata).length;
    const productMetadataKeys = Object.keys(productMetadata).length;
    console.log(`📏 Product metadata stats: ${productMetadataKeys} keys, ${productMetadataSize} chars`);
    
    // Prepare enhanced metadata with customer information, order ID, and product details
    const cartJson = JSON.stringify(cartItems.map(item => ({
      productId: item.productId,
      name: item.name,
      price: item.price,
      discountedPrice: item.discountedPrice,
      quantity: item.quantity,
      size: item.size || item.selectedSize
    })));
    
    // Truncate cart JSON if it's too large for Stripe metadata
    const truncatedCart = cartJson.length > 450 ? cartJson.substring(0, 450) + '...' : cartJson;
    console.log(`🛒 Cart JSON length: ${cartJson.length}, truncated: ${truncatedCart.length}`);
    
    const enhancedMetadata = {
      userId: userId.toString(),
      orderId: orderId,
      orderDate: new Date().toISOString(),
      itemCount: cartItems.length.toString(),
      totalAmount: lineItems.reduce((sum, item) => sum + (item.price_data.unit_amount * item.quantity), 0).toString(),
      cart: truncatedCart,
      // Add product metadata (p1_name, p1_price, p1_qty, etc.)
      ...productMetadata,
      // Add customer information if provided from checkout form
      ...(customerInfo && {
        customerName: `${customerInfo.firstName || ''} ${customerInfo.lastName || ''}`.trim(),
        customerPhone: customerInfo.phone || '',
        customerEmail: customerInfo.email || user.email || '',
        deliveryAddress: customerInfo.address || '',
        deliveryCity: customerInfo.city || '',
        deliveryProvince: customerInfo.province || ''
      }),
      // Add any additional metadata
      ...(metadata || {})
    };
    
    // Debug enhanced metadata
    const enhancedMetadataKeys = Object.keys(enhancedMetadata).length;
    const enhancedMetadataSize = JSON.stringify(enhancedMetadata).length;
    console.log(`📊 Enhanced metadata stats: ${enhancedMetadataKeys} keys, ${enhancedMetadataSize} chars`);
    console.log('🔍 Enhanced metadata preview:', Object.keys(enhancedMetadata));
    
    // Check if metadata exceeds Stripe limits
    if (enhancedMetadataKeys > 50) {
      console.warn(`⚠️ METADATA TOO LARGE: ${enhancedMetadataKeys} keys (limit: 50)`);
    }
    
    // Check individual metadata values
    Object.entries(enhancedMetadata).forEach(([key, value]) => {
      if (value && value.length > 500) {
        console.warn(`⚠️ METADATA VALUE TOO LARGE: ${key} = ${value.length} chars (limit: 500)`);
      }
    });
    
    // Prepare session configuration
    const sessionConfig = {
      payment_method_types: ['card'],
      line_items: lineItems,
      mode: 'payment',
      success_url: `${process.env.FRONTEND_URL || 'http://localhost:5000'}/success.html?session_id={CHECKOUT_SESSION_ID}&order_id=${orderId}&user_id=${userId}`,
      cancel_url: `${process.env.FRONTEND_URL || 'http://localhost:5000'}/checkout.html`,
      metadata: {
        // Core transaction identifiers
        orderId: orderId,
        userId: userId.toString(),
        transactionId: `TXN-${Date.now()}-${userId}`,
        
        // Enhanced metadata with all transaction details
        ...enhancedMetadata,
        
        // Additional transaction metadata for comprehensive tracking
        paymentMethod: 'stripe_checkout',
        currency: 'PKR',
        transactionType: 'product_purchase',
        platformVersion: 'v2.0',
        
        // Customer verification
        customerVerified: !!user.email,
        
        // Session tracking
        sessionTimestamp: new Date().toISOString(),
        sessionSource: 'web_checkout'
      }
    };

    // Add customer email from checkout form or user account
    if (customerInfo?.email || user.email) {
      sessionConfig.customer_email = customerInfo?.email || user.email;
    }

    // Address collection is disabled: Stripe will not prompt for address details
    // Only customer_email is passed to Stripe, no customer_details or shipping_address_collection
    // Only cart and authentication are processed for payment

    console.log('Creating Stripe session with config:', JSON.stringify(sessionConfig, null, 2));
    
    try {
      const session = await stripe.checkout.sessions.create(sessionConfig);
      console.log('✅ Stripe session created successfully:', { 
        sessionId: session.id, 
        productCount: cartItems.length 
      });
      console.log('🎯 Final metadata sent to Stripe:', session.metadata);
      console.log('📋 Metadata key count:', Object.keys(session.metadata || {}).length);
      res.json({ sessionId: session.id });
    } catch (stripeError) {
      console.error('❌ Stripe API Error:', {
        type: stripeError.type,
        code: stripeError.code,
        message: stripeError.message,
        statusCode: stripeError.statusCode,
        metadata: stripeError.message.includes('metadata') ? 'metadata_error' : 'other'
      });
      
      // Handle specific Stripe errors
      if (stripeError.type === 'invalid_request_error') {
        // Check if it's a metadata-related error
        if (stripeError.message.includes('metadata') || stripeError.message.includes('too long')) {
          console.error('🏷️ Metadata error detected, retrying with minimal metadata...');
          
          // Retry with minimal metadata
          const minimalMetadata = {
            // Core transaction identifiers
            orderId: orderId,
            userId: userId.toString(),
            transactionId: `TXN-${Date.now()}-${userId}`,
            
            // Essential transaction info
            orderDate: new Date().toISOString(),
            itemCount: cartItems.length.toString(),
            totalAmount: lineItems.reduce((sum, item) => sum + (item.price_data.unit_amount * item.quantity), 0).toString(),
            
            // Payment details
            paymentMethod: 'stripe_checkout',
            currency: 'PKR',
            transactionType: 'product_purchase',
            
            // Customer info (if available)
            ...(customerInfo?.firstName && { customerName: `${customerInfo.firstName} ${customerInfo.lastName || ''}`.trim() }),
            ...(customerInfo?.email && { customerEmail: customerInfo.email }),
            
            // Session tracking
            sessionTimestamp: new Date().toISOString(),
            sessionSource: 'web_checkout'
          };
          
          const retryConfig = { ...sessionConfig, metadata: minimalMetadata };
          
          try {
            const retrySession = await stripe.checkout.sessions.create(retryConfig);
            console.log('✅ Stripe session created with minimal metadata:', retrySession.id);
            return res.json({ sessionId: retrySession.id });
          } catch (retryError) {
            console.error('❌ Retry with minimal metadata also failed:', retryError.message);
          }
        }
        
        return res.status(400).json({ 
          message: `Stripe configuration error: ${stripeError.message}`,
          error: 'invalid_stripe_request'
        });
      }
      
      if (stripeError.type === 'api_key_error') {
        return res.status(500).json({ 
          message: 'Payment service configuration error. Please contact support.',
          error: 'stripe_key_error'
        });
      }
      
      throw stripeError; // Re-throw for general error handler
    }
  } catch (err) {
    console.error('Error creating checkout session:', err.message, err.stack);
    res.status(500).json({ message: `Failed to create checkout session: ${err.message}` });
  }
});

module.exports = router;
