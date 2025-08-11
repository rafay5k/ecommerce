const Cart = require('../models/Cart');
const Product = require('../models/Product');

// Enhanced helper function to resolve product image for cart display
const resolveProductImage = (product) => {
  console.log('Resolving image for product:', {
    name: product.name,
    imageUrl: product.imageUrl ? `${product.imageUrl.substring(0, 50)}...` : 'none',
    images: product.images ? product.images.length : 0,
    category: product.category?.name || 'unknown'
  });
  
  // Priority: imageUrl (handles both base64 and file paths), then images[0], then fallback
  if (product.imageUrl) {
    console.log('Using imageUrl:', product.imageUrl.startsWith('data:') ? 'base64 data' : product.imageUrl);
    return product.imageUrl;
  } else if (product.images && Array.isArray(product.images) && product.images.length > 0) {
    console.log('Using images[0]:', product.images[0].startsWith('data:') ? 'base64 data' : product.images[0]);
    return product.images[0];
  } else {
    // Enhanced fallback with better category and name handling
    const fallbackPath = generateFallbackImagePath(product);
    console.log('Using fallback path:', fallbackPath);
    return fallbackPath;
  }
};

// Helper function to generate fallback image paths
const generateFallbackImagePath = (product) => {
  if (product.category && product.category.name && product.name) {
    const categoryName = product.category.name.toLowerCase();
    const productName = product.name.split(' ')[0].toLowerCase();
    return `/assets/${categoryName}/${productName}.jpg`;
  } else if (product.name && product.name.toLowerCase().includes('watch')) {
    return '/assets/watches/default-watch.jpg';
  } else if (product.categoryName) {
    const categoryName = product.categoryName.toLowerCase();
    const productName = product.name ? product.name.split(' ')[0].toLowerCase() : 'default';
    return `/assets/${categoryName}/${productName}.jpg`;
  } else {
    return '/assets/default-product.jpg';
  }
};

// Helper function to calculate cart totals and apply discount
const calculateCartTotals = (items) => {
  let totalPrice = 0;
  let totalItems = 0;

  items.forEach(item => {
    totalPrice += item.price * item.quantity;
    totalItems += item.quantity;
  });

  // Apply 10% discount if total > 10000 PKR
  const discountApplied = totalPrice > 10000;
  if (discountApplied) {
    totalPrice = totalPrice * 0.9;
  }

  return {
    totalPrice: totalPrice.toFixed(2),
    totalItems,
    discountApplied
  };
};

// Helper function to validate email format
const validateEmail = (email) => {
  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  return emailRegex.test(email);
};

// @desc    Get cart for user
// @route   GET /api/cart/:userId
// @access  Public
const getCart = async (req, res) => {
  try {
    const { userId } = req.params;
    
    let cart = await Cart.findOne({ userId }).populate('items.productId');
    
    if (!cart) {
      // Return empty cart if not found
      return res.status(200).json({
        userId,
        items: [],
        totalPrice: '0.00',
        totalItems: 0,
        discountApplied: false
      });
    }

    // Format cart items with product details
    const formattedItems = cart.items.map(item => {
      console.log('Processing cart item:', {
        productId: item.productId._id,
        name: item.productId.name,
        imageUrl: item.productId.imageUrl,
        images: item.productId.images
      });
      
      return {
        productId: item.productId._id,
        name: item.productId.name,
        price: item.productId.discountedPrice.toFixed(2),
        quantity: item.quantity,
        image: resolveProductImage(item.productId)
      };
    });

    const totals = calculateCartTotals(formattedItems);

    const formattedCart = {
      userId: cart.userId,
      items: formattedItems,
      ...totals
    };

    res.status(200).json(formattedCart);
  } catch (error) {
    console.error('Error fetching cart:', error);
    res.status(500).json({ message: 'Server error while fetching cart' });
  }
};

// @desc    Add item to cart
// @route   POST /api/cart/:userId
// @access  Public
const addToCart = async (req, res) => {
  try {
    const { userId } = req.params;
    const { productId, quantity = 1 } = req.body;

    if (!productId || quantity < 1) {
      return res.status(400).json({ 
        message: 'Invalid data: productId and quantity (min 1) are required' 
      });
    }

    // Check if product exists and is in stock
    // Populate category for fallback image resolution
    const product = await Product.findById(productId).populate('category');
    if (!product) {
      return res.status(404).json({ message: 'Product not found' });
    }

    if (!product.inStock) {
      return res.status(400).json({ 
        message: 'Product is out of stock' 
      });
    }

    // Find or create cart
    let cart = await Cart.findOne({ userId });
    if (!cart) {
      cart = new Cart({ userId, items: [], totalPrice: 0 });
    }

    // Check if item already exists in cart
    const existingItemIndex = cart.items.findIndex(
      item => item.productId.toString() === productId
    );

    if (existingItemIndex > -1) {
      // Update quantity of existing item
      cart.items[existingItemIndex].quantity += quantity;
    } else {
      // Add new item to cart
      cart.items.push({ productId, quantity });
    }

    await cart.save();

    // Populate and return updated cart
    await cart.populate({ path: 'items.productId', populate: { path: 'category' } });

    const formattedItems = cart.items.map(item => {
      const img = resolveProductImage(item.productId);
      console.log('Cart item image resolved:', {
        name: item.productId.name,
        imageUrl: item.productId.imageUrl,
        images: item.productId.images,
        category: item.productId.category?.name,
        resolved: img
      });
      return {
        productId: item.productId._id,
        name: item.productId.name,
        price: item.productId.discountedPrice.toFixed(2),
        quantity: item.quantity,
        image: img
      };
    });

    const totals = calculateCartTotals(formattedItems);

    const formattedCart = {
      userId: cart.userId,
      items: formattedItems,
      ...totals
    };

    res.status(200).json(formattedCart);
  } catch (error) {
    console.error('Error adding to cart:', error);
    res.status(500).json({ message: 'Server error while adding to cart' });
  }
};

// @desc    Update cart item quantity
// @route   PUT /api/cart/:userId
// @access  Public
const updateCartItem = async (req, res) => {
  try {
    const { userId } = req.params;
    const { productId, quantity } = req.body;

    if (!productId || quantity < 1) {
      return res.status(400).json({ 
        message: 'Invalid data: productId and quantity (min 1) are required' 
      });
    }

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    const itemIndex = cart.items.findIndex(
      item => item.productId.toString() === productId
    );

    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }

    // Update quantity
    cart.items[itemIndex].quantity = quantity;
    await cart.save();

    // Populate and return updated cart
    await cart.populate('items.productId');
    
    const formattedItems = cart.items.map(item => ({
      productId: item.productId._id,
      name: item.productId.name,
      price: item.productId.discountedPrice.toFixed(2),
      quantity: item.quantity,
      image: resolveProductImage(item.productId)
    }));

    const totals = calculateCartTotals(formattedItems);

    const formattedCart = {
      userId: cart.userId,
      items: formattedItems,
      ...totals
    };

    res.status(200).json(formattedCart);
  } catch (error) {
    console.error('Error updating cart item:', error);
    res.status(500).json({ message: 'Server error while updating cart item' });
  }
};

// @desc    Remove item from cart
// @route   DELETE /api/cart/:userId/:productId
// @access  Public
const removeFromCart = async (req, res) => {
  try {
    const { userId, productId } = req.params;

    const cart = await Cart.findOne({ userId });
    if (!cart) {
      return res.status(404).json({ message: 'Cart not found' });
    }

    const itemIndex = cart.items.findIndex(
      item => item.productId.toString() === productId
    );

    if (itemIndex === -1) {
      return res.status(404).json({ message: 'Item not found in cart' });
    }

    // Remove item from cart
    cart.items.splice(itemIndex, 1);
    await cart.save();

    // Populate and return updated cart
    await cart.populate('items.productId');
    
    const formattedItems = cart.items.map(item => ({
      productId: item.productId._id,
      name: item.productId.name,
      price: item.productId.discountedPrice.toFixed(2),
      quantity: item.quantity,
      image: resolveProductImage(item.productId)
    }));

    const totals = calculateCartTotals(formattedItems);

    const formattedCart = {
      userId: cart.userId,
      items: formattedItems,
      ...totals
    };

    res.status(200).json(formattedCart);
  } catch (error) {
    console.error('Error removing from cart:', error);
    res.status(500).json({ message: 'Server error while removing from cart' });
  }
};

// @desc    Simulate checkout
// @route   POST /api/checkout/:userId
// @access  Public
const checkout = async (req, res) => {
  try {
    const { userId } = req.params;
    const { name, email, address } = req.body;

    // Validate form inputs
    if (!name || !email || !address) {
      return res.status(400).json({ 
        message: 'All fields are required: name, email, address' 
      });
    }

    if (!validateEmail(email)) {
      return res.status(400).json({ 
        message: 'Invalid email format' 
      });
    }

    // Check if cart exists and has items
    const cart = await Cart.findOne({ userId }).populate('items.productId');
    if (!cart || cart.items.length === 0) {
      return res.status(404).json({ message: 'Cart is empty' });
    }

    // Verify all items are still in stock
    for (const item of cart.items) {
      if (!item.productId.inStock) {
        return res.status(400).json({ 
          message: `Product ${item.productId.name} is out of stock` 
        });
      }
    }

    // Format cart for response
    const formattedItems = cart.items.map(item => ({
      productId: item.productId._id,
      name: item.productId.name,
      price: item.productId.discountedPrice.toFixed(2),
      quantity: item.quantity,
      image: resolveProductImage(item.productId)
    }));

    const totals = calculateCartTotals(formattedItems);

    const checkoutCart = {
      userId: cart.userId,
      items: formattedItems,
      ...totals
    };

    // In a real application, you would process payment here
    // For simulation, we'll just clear the cart
    cart.items = [];
    cart.totalPrice = 0;
    await cart.save();

    res.status(200).json({
      message: 'Checkout successful',
      cart: checkoutCart,
      customerInfo: { name, email, address }
    });
  } catch (error) {
    console.error('Error during checkout:', error);
    res.status(500).json({ message: 'Server error during checkout' });
  }
};

// @desc    Merge guest cart with authenticated user cart
// @route   POST /api/cart/merge-guest
// @access  Public
const mergeGuestCart = async (req, res) => {
  try {
    const { guestUserId, authenticatedUserId } = req.body;

    if (!guestUserId || !authenticatedUserId) {
      return res.status(400).json({ 
        message: 'Both guestUserId and authenticatedUserId are required' 
      });
    }

    // Skip if trying to merge with same user
    if (guestUserId === authenticatedUserId) {
      return res.status(200).json({ 
        message: 'No merge needed - same user',
        cart: await Cart.findOne({ userId: authenticatedUserId }).populate('items.productId')
      });
    }

    // Get guest cart
    const guestCart = await Cart.findOne({ userId: guestUserId }).populate('items.productId');
    
    // If no guest cart, just return the authenticated user's cart
    if (!guestCart || guestCart.items.length === 0) {
      const userCart = await Cart.findOne({ userId: authenticatedUserId }).populate('items.productId');
      return res.status(200).json({ 
        message: 'No guest cart to merge',
        cart: userCart || { userId: authenticatedUserId, items: [], totalPrice: 0 }
      });
    }

    // Get or create authenticated user's cart
    let userCart = await Cart.findOne({ userId: authenticatedUserId });
    if (!userCart) {
      userCart = new Cart({ userId: authenticatedUserId, items: [], totalPrice: 0 });
    }

    // Merge items from guest cart to user cart
    for (const guestItem of guestCart.items) {
      const existingItemIndex = userCart.items.findIndex(
        item => item.productId.toString() === guestItem.productId._id.toString()
      );

      if (existingItemIndex >= 0) {
        // Item exists, add quantities
        userCart.items[existingItemIndex].quantity += guestItem.quantity;
      } else {
        // New item, add to cart
        userCart.items.push({
          productId: guestItem.productId._id,
          quantity: guestItem.quantity
        });
      }
    }

    // Recalculate total price
    await userCart.populate('items.productId');
    const totals = calculateCartTotals(userCart.items.map(item => ({
      price: item.productId.price,
      quantity: item.quantity
    })));
    
    userCart.totalPrice = parseFloat(totals.totalPrice);
    await userCart.save();

    // Clear the guest cart
    await Cart.findOneAndDelete({ userId: guestUserId });

    // Return the merged cart
    const finalCart = await Cart.findOne({ userId: authenticatedUserId }).populate('items.productId');
    
    res.status(200).json({
      message: 'Cart merged successfully',
      cart: finalCart,
      mergedItems: guestCart.items.length
    });

  } catch (error) {
    console.error('Error merging carts:', error);
    res.status(500).json({ message: 'Server error during cart merge' });
  }
};

module.exports = {
  getCart,
  addToCart,
  updateCartItem,
  removeFromCart,
  checkout,
  mergeGuestCart
};
