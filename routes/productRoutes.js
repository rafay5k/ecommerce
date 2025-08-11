const express = require('express');
const router = express.Router();
const { verifyAdmin } = require('../middleware/auth');
const { 
  getProducts, 
  addProduct,
  addProductDynamic,
  updateProduct,
  deleteProduct,
  getProduct,
  upload 
} = require('../controllers/productController');

// @route   GET /api/products
// @desc    Get all products
// @access  Public
router.get('/', getProducts);

// @route   GET /api/products/search
// @desc    Search products by name
// @access  Public
router.get('/search', async (req, res) => {
  try {
    const { q } = req.query;
    
    if (!q || q.trim() === '') {
      return res.status(400).json({ message: 'Query parameter "q" is required' });
    }
    
    const Product = require('../models/Product');
    
    // Search products by name (case-insensitive, partial match)
    // Sort by relevance first, then by creation time (newest first)
    const products = await Product.find({ 
      name: { $regex: q.trim(), $options: 'i' } 
    }).sort({ createdAt: -1 });
    
    // Format products similar to getProducts
    const formattedProducts = products.map(product => ({
      _id: product._id,
      name: product.name,
      actualPrice: product.actualPrice ? product.actualPrice.toFixed(2) : '0.00',
      discountedPrice: product.discountedPrice ? product.discountedPrice.toFixed(2) : '0.00',
      images: product.images || [],
      inStock: product.inStock !== false,
      stock: product.stock || 0,
      imageUrl: product.images && product.images[0] ? product.images[0] : (product.imageUrl || ''),
      imageUrl2: product.imageUrl2 || '',
      isPopular: product.isPopular || false,
      description: product.description || '',
      sizes: product.sizes || ['S', 'M', 'L'],
      isNewArrival: product.isNewArrival || false
    }));
    
    console.log(`Search query: "${q}" - Found ${formattedProducts.length} products`);
    res.json(formattedProducts);
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ message: 'Server error during search', error: err.message });
  }
});

// @route   POST /api/products
// @desc    Add new product (ADMIN READY - supports file uploads and auto-discovery)
// @access  Admin
router.post('/', verifyAdmin, upload.array('images', 2), addProductDynamic);

// @route   PUT /api/products/:id
// @desc    Update product (ADMIN READY - supports file uploads and auto-discovery)
// @access  Admin
router.put('/:id', verifyAdmin, upload.array('images', 2), updateProduct);

// @route   PATCH /api/products/:id
// @desc    Update product fields (ADMIN READY - for admin panel size management)
// @access  Admin
router.patch('/:id', verifyAdmin, updateProduct);

// @route   DELETE /api/products/:id
// @desc    Delete product
// @access  Admin
router.delete('/:id', verifyAdmin, deleteProduct);

// @route   GET /api/products/:id
// @desc    Get single product
// @access  Public
router.get('/:id', getProduct);

module.exports = router;
