const express = require('express');
const router = express.Router();
const User = require('../models/User');
const Product = require('../models/Product');

// Enhanced helper function to resolve product image for cart display
const resolveProductImage = (product) => {
  // Priority: imageUrl (base64 for watches), then images[0], then fallback by category/name
  if (product.imageUrl) {
    // Handle both base64 data URLs and file paths
    return product.imageUrl;
  } else if (product.images && Array.isArray(product.images) && product.images.length > 0) {
    return product.images[0];
  } else {
    // Enhanced fallback: try to build asset path based on category and product name
    if (product.category && product.category.name && product.name) {
      const categoryName = product.category.name.toLowerCase();
      const productName = product.name.split(' ')[0].toLowerCase();
      return `/assets/${categoryName}/${productName}.jpg`;
    } else if (product.name && product.name.toLowerCase().includes('watch')) {
      // Special fallback for watch products
      return '/assets/watches/default-watch.jpg';
    } else {
      return '/assets/default-product.jpg';
    }
  }
};

// Get user's cart
router.get('/', async (req, res) => {
  try {
    const userId = req.user.id;
    console.log('Fetching cart for userId:', userId);
    
    if (!userId) {
      return res.status(401).json({ message: 'User ID missing from token' });
    }
    
    const user = await User.findById(userId).select('cart');
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Populate product details and resolve images for each cart item
    const cartWithImages = await Promise.all(user.cart.map(async (item) => {
      try {
        const product = await Product.findById(item.productId).populate('category');
        if (product) {
          return {
            ...item.toObject(),
            image: resolveProductImage(product) // Add resolved image for cart display
          };
        }
        return item;
      } catch (err) {
        console.error('Error resolving image for cart item:', err);
        return item;
      }
    }));
    
    console.log('Cart found:', cartWithImages);
    res.json({ cart: cartWithImages || [] });
  } catch (err) {
    console.error('Fetch cart error:', err.message, err.stack);
    res.status(500).json({ message: `Failed to fetch cart: ${err.message}` });
  }
});

// Add product to cart
router.post('/add', async (req, res) => {
  try {
    const { productId, size } = req.body;
    const userId = req.user.id;
    
    console.log('Adding to cart:', { userId, productId, size });
    
    if (!userId) {
      return res.status(401).json({ message: 'User ID missing from token' });
    }
    
    if (!productId || !size) {
      return res.status(400).json({ message: 'Missing productId or size' });
    }
    
    const product = await Product.findById(productId).populate('category');
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }
    
    // Check if size is valid for this product
    if (!product.sizes || !product.sizes.includes(size)) {
      return res.status(400).json({ message: `Invalid size: ${size}. Available sizes: ${product.sizes ? product.sizes.join(', ') : 'None'}` });
    }
    
    const price = product.discountedPrice && product.discountedPrice > 0 ? product.discountedPrice : product.actualPrice;
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const cartItem = {
      productId,
      name: product.name,
      price,
      discountedPrice: product.discountedPrice || null,
      quantity: 1,
      size,
      imageUrl: product.imageUrl || '',
      image: resolveProductImage(product) // Add resolved image for cart display
    };
    
    // Check if item already exists with same productId and size
    const existingItemIndex = user.cart.findIndex(item => 
      item.productId.toString() === productId && item.size === size
    );
    
    if (existingItemIndex > -1) {
      // Increase quantity if item exists
      user.cart[existingItemIndex].quantity += 1;
    } else {
      // Add new item to cart
      user.cart.push(cartItem);
    }
    
    await user.save();
    
    console.log('Cart updated successfully:', user.cart);
    res.json({ cart: user.cart });
  } catch (err) {
    console.error('Add to cart error:', err.message, err.stack);
    res.status(500).json({ message: `Failed to add to cart: ${err.message}` });
  }
});

// Update cart item quantity (PATCH for decrease quantity)
router.patch('/', async (req, res) => {
  try {
    const { productId, size, action } = req.body;
    const userId = req.user.id;
    
    console.log('Updating cart item:', { userId, productId, size, action });
    
    if (!userId) {
      return res.status(401).json({ message: 'User ID missing from token' });
    }
    
    if (!productId || !size || !action) {
      return res.status(400).json({ message: 'Missing productId, size, or action' });
    }
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const itemIndex = user.cart.findIndex(item => 
      item.productId.toString() === productId && item.size === size
    );
    
    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }
    
    if (action === 'decrease') {
      if (user.cart[itemIndex].quantity > 1) {
        user.cart[itemIndex].quantity -= 1;
      } else {
        // Remove item if quantity becomes 0
        user.cart.splice(itemIndex, 1);
      }
    }
    
    await user.save();
    
    console.log('Cart updated successfully:', user.cart);
    res.json({ cart: user.cart });
  } catch (err) {
    console.error('Update cart error:', err.message, err.stack);
    res.status(500).json({ message: `Failed to update cart: ${err.message}` });
  }
});

// Remove item from cart
router.delete('/remove', async (req, res) => {
  try {
    const { productId, size } = req.body;
    const userId = req.user.id;
    
    console.log('Removing from cart:', { userId, productId, size });
    
    if (!userId) {
      return res.status(401).json({ message: 'User ID missing from token' });
    }
    
    if (!productId || !size) {
      return res.status(400).json({ message: 'Missing productId or size' });
    }
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    const itemIndex = user.cart.findIndex(item => 
      item.productId.toString() === productId && item.size === size
    );
    
    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }
    
    user.cart.splice(itemIndex, 1);
    await user.save();
    
    console.log('Item removed from cart successfully:', user.cart);
    res.json({ cart: user.cart });
  } catch (err) {
    console.error('Remove from cart error:', err.message, err.stack);
    res.status(500).json({ message: `Failed to remove from cart: ${err.message}` });
  }
});

// Clear entire cart (for post-payment cleanup)
router.delete('/clear', async (req, res) => {
  try {
    const userId = req.user.id;
    
    console.log('🧹 Clearing cart for userId:', userId);
    
    if (!userId) {
      return res.status(401).json({ message: 'User ID missing from token' });
    }
    
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }
    
    // Clear the cart
    user.cart = [];
    await user.save();
    
    console.log('✅ Cart cleared successfully for user:', userId);
    res.json({ 
      success: true, 
      message: 'Cart cleared successfully',
      cart: [] 
    });
  } catch (err) {
    console.error('❌ Clear cart error:', err.message, err.stack);
    res.status(500).json({ message: `Failed to clear cart: ${err.message}` });
  }
});

module.exports = router;
