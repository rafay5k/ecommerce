const Product = require('../models/Product');
const Category = require('../models/Category');
const ImageConverter = require('../utils/imageConverter');
const multer = require('multer');

// Configure multer for image uploads (ADMIN PANEL READY)
const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5MB limit
    files: 2 // Max 2 images per product
  },
  fileFilter: (req, file, cb) => {
    if (file.mimetype.startsWith('image/')) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed'));
    }
  }
});

// Helper function to convert buffer to base64
const bufferToBase64 = (buffer, mimetype) => {
  return `data:${mimetype};base64,${buffer.toString('base64')}`;
};

// Enhanced helper function to resolve product image for consistent display
const resolveProductImageUrl = (product) => {
  // Priority: imageUrl (for base64 data), then images[0], then fallback
  if (product.imageUrl && product.imageUrl.startsWith('data:')) {
    return product.imageUrl; // Base64 data URL (watches)
  } else if (product.imageUrl && !product.imageUrl.startsWith('data:')) {
    return product.imageUrl; // Regular file path (clothing)
  } else if (product.images && Array.isArray(product.images) && product.images.length > 0) {
    return product.images[0];
  } else {
    // Fallback based on category and name
    const categoryName = product.category?.name?.toLowerCase() || 'default';
    const productName = product.name ? product.name.split(' ')[0].toLowerCase() : 'product';
    return `/assets/${categoryName}/${productName}.jpg`;
  }
};

// @desc    Get all products with optional category filtering
// @route   GET /api/products
// @access  Public
const getProducts = async (req, res) => {
  try {
    const { categoryId } = req.query;
    
    // Build query filter
    let filter = {};
    if (categoryId && categoryId !== 'all') {
      filter.category = categoryId;
    }
    
    // Sort by creation time descending (newest first) and add index for performance
    const products = await Product.find(filter)
      .populate('category', 'name description')
      .sort({ createdAt: -1 }); // Sort newest first
    
    // Format response with proper price formatting and consistent image URL resolution
    const formattedProducts = products.map(product => {
      return {
        _id: product._id,
        name: product.name,
        actualPrice: product.actualPrice.toFixed(2),
        discountedPrice: product.discountedPrice.toFixed(2),
        images: product.images,
        inStock: product.inStock,
        stock: product.stock || 0,
        imageUrl: resolveProductImageUrl(product), // Use helper function for consistent resolution
        imageUrl2: product.imageUrl2 || '',
        isPopular: product.isPopular || false,
        description: product.description || '',
        sizes: product.sizes || ['S', 'M', 'L'],
        isNewArrival: product.isNewArrival || false,
        category: product.category || null,
        categoryName: product.category ? product.category.name : (product.categoryName || 'Clothing'),
        createdAt: product.createdAt,
        updatedAt: product.updatedAt
      };
    });

    res.status(200).json(formattedProducts);
  } catch (error) {
    console.error('Error fetching products:', error);
    res.status(500).json({ message: 'Server error while fetching products' });
  }
};

// @desc    Add a new product with enhanced image handling
// @route   POST /api/products
// @access  Admin (for future implementation)
const addProduct = async (req, res) => {
  try {
    const { 
      name, 
      actualPrice, 
      discountedPrice, 
      inStock, 
      stock,
      description,
      sizes,
      isPopular,
      isNewArrival,
      category, 
      categoryName 
    } = req.body;

    // Validate required fields
    if (!name || !actualPrice || !discountedPrice) {
      return res.status(400).json({ 
        error: 'Missing required fields: name, actualPrice, discountedPrice are required',
        code: 'MISSING_REQUIRED_FIELDS'
      });
    }

    // Validate price values
    const parsedActualPrice = parseFloat(actualPrice);
    const parsedDiscountedPrice = parseFloat(discountedPrice);
    
    if (isNaN(parsedActualPrice) || isNaN(parsedDiscountedPrice) || parsedActualPrice <= 0 || parsedDiscountedPrice <= 0) {
      return res.status(400).json({ 
        error: 'Invalid price values. Prices must be positive numbers.',
        code: 'INVALID_PRICE'
      });
    }

    // Handle image uploads - convert to base64 for consistent storage
    let images = [];
    let imageUrl = '';
    
    if (req.files && req.files.length > 0) {
      if (req.files.length > 2) {
        return res.status(400).json({ 
          error: 'Maximum 2 images allowed per product',
          code: 'TOO_MANY_IMAGES'
        });
      }
      
      // Convert files to base64
      images = req.files.map(file => {
        if (!file.mimetype.startsWith('image/')) {
          throw new Error('Only image files are allowed');
        }
        return bufferToBase64(file.buffer, file.mimetype);
      });
      
      // Set primary image URL
      imageUrl = images[0];
    } else {
      // Fallback: try to generate default image path based on category and name
      const categoryPath = categoryName ? categoryName.toLowerCase() : 'default';
      const productPath = name ? name.split(' ')[0].toLowerCase() : 'product';
      imageUrl = `/assets/${categoryPath}/${productPath}.jpg`;
      images = [imageUrl];
    }

    // Create new product with timestamp
    const product = new Product({
      name: name.trim(),
      price: parsedActualPrice,
      actualPrice: parsedActualPrice,
      discountedPrice: parsedDiscountedPrice,
      images,
      imageUrl, // Primary image for consistency
      inStock: inStock !== false && inStock !== 'false',
      stock: parseInt(stock) || 0,
      description: description || '',
      sizes: Array.isArray(sizes) ? sizes : (sizes ? sizes.split(',').map(s => s.trim()) : ['S', 'M', 'L']),
      isPopular: isPopular === true || isPopular === 'true',
      isNewArrival: isNewArrival === true || isNewArrival === 'true',
      category: category || null,
      categoryName: categoryName || 'Clothing',
      createdAt: new Date() // Current timestamp (around 03:55 PM PKT on July 31, 2025)
    });

    const savedProduct = await product.save();
    console.log('Product created successfully:', savedProduct.name, 'at', new Date().toLocaleString());
    
    // Format response with resolved image URL
    const formattedProduct = {
      _id: savedProduct._id,
      name: savedProduct.name,
      actualPrice: savedProduct.actualPrice.toFixed(2),
      discountedPrice: savedProduct.discountedPrice.toFixed(2),
      images: savedProduct.images,
      imageUrl: resolveProductImageUrl(savedProduct), // Use helper function
      inStock: savedProduct.inStock,
      stock: savedProduct.stock,
      description: savedProduct.description,
      sizes: savedProduct.sizes,
      isPopular: savedProduct.isPopular,
      isNewArrival: savedProduct.isNewArrival,
      category: savedProduct.category,
      categoryName: savedProduct.categoryName,
      createdAt: savedProduct.createdAt
    };

    res.status(201).json(formattedProduct);
  } catch (error) {
    console.error('Error adding product:', error);
    
    if (error.message.includes('image files')) {
      return res.status(400).json({ 
        error: 'Invalid image file format. Only image files are allowed.',
        code: 'INVALID_IMAGE_FORMAT'
      });
    }
    
    res.status(500).json({ 
      error: 'Server error while adding product. Please try again.',
      code: 'SERVER_ERROR'
    });
  }
};

// @desc    Get single product
// @route   GET /api/products/:id
// @access  Public
const getProduct = async (req, res) => {
  try {
    const product = await Product.findById(req.params.id).populate('category', 'name description');
    
    if (!product) {
      return res.status(404).json({ 
        message: 'Product not found',
        code: 'PRODUCT_NOT_FOUND',
        productId: req.params.id
      });
    }

    const formattedProduct = {
      _id: product._id,
      name: product.name,
      actualPrice: product.actualPrice.toFixed(2),
      discountedPrice: product.discountedPrice.toFixed(2),
      images: product.images,
      inStock: product.inStock,
      stock: product.stock || 0,
      description: product.description || '',
      imageUrl: resolveProductImageUrl(product), // Use helper function for consistency
      imageUrl2: product.imageUrl2 || '',
      isPopular: product.isPopular || false,
      sizes: product.sizes || ['S', 'M', 'L'],
      isNewArrival: product.isNewArrival || false,
      category: product.category || null,
      categoryName: product.category ? product.category.name : (product.categoryName || 'Clothing'),
      createdAt: product.createdAt,
      updatedAt: product.updatedAt
    };

    res.status(200).json(formattedProduct);
  } catch (error) {
    console.error('Error fetching product:', error);
    
    if (error.name === 'CastError') {
      return res.status(400).json({ 
        message: 'Invalid product ID format',
        code: 'INVALID_PRODUCT_ID_FORMAT',
        productId: req.params.id
      });
    }
    
    res.status(500).json({ 
      message: 'Server error while fetching product',
      code: 'SERVER_ERROR'
    });
  }
};

// @desc    Add new product (ADMIN PANEL READY)
// @route   POST /api/products
// @access  Admin
const addProductDynamic = async (req, res) => {
  try {
    console.log('📥 Received product data:', req.body);
    console.log('📎 Received files:', req.files ? req.files.length : 0);
    
    const { name, actualPrice, discountedPrice, inStock, isPopular, sizes, isNewArrival, category, categoryName } = req.body;
    
    console.log('🔍 Extracted values:');
    console.log('  - name:', name);
    console.log('  - actualPrice:', actualPrice, typeof actualPrice);
    console.log('  - discountedPrice:', discountedPrice, typeof discountedPrice);
    console.log('  - inStock:', inStock, typeof inStock);
    console.log('  - category:', category);
    console.log('  - categoryName:', categoryName);

    // Enhanced validation with detailed error messages
    const errors = [];
    
    console.log('🔍 Starting validation...');
    
    if (!name || name.trim() === '') {
      errors.push('Product name is required and cannot be empty');
      console.log('❌ Name validation failed:', name);
    }
    
    if (!actualPrice || isNaN(parseFloat(actualPrice)) || parseFloat(actualPrice) <= 0) {
      errors.push('Actual price must be a positive number');
      console.log('❌ Actual price validation failed:', actualPrice);
    }
    
    if (!discountedPrice || isNaN(parseFloat(discountedPrice)) || parseFloat(discountedPrice) <= 0) {
      errors.push('Discounted price must be a positive number');
      console.log('❌ Discounted price validation failed:', discountedPrice);
    }
    
    if (parseFloat(discountedPrice) > parseFloat(actualPrice)) {
      errors.push('Discounted price cannot be higher than actual price');
      console.log('❌ Price comparison failed:', discountedPrice, '>', actualPrice);
    }
    
    if (inStock === undefined || inStock === null) {
      errors.push('Stock status (inStock) is required');
      console.log('❌ InStock validation failed:', inStock);
    }
    
    console.log('✅ Validation complete. Errors found:', errors.length);

    // If errors found, return detailed response
    if (errors.length > 0) {
      console.log('❌ Validation errors:', errors);
      return res.status(400).json({ 
        error: 'Validation failed',
        details: errors,
        receivedData: { name, actualPrice, discountedPrice, inStock, category, categoryName }
      });
    }

    // Check new arrival limit (maximum 7)
    console.log('🔍 Checking new arrival limit...');
    const isNewArrivalBool = typeof isNewArrival === 'string' ? isNewArrival.toLowerCase() === 'true' : Boolean(isNewArrival);
    if (isNewArrivalBool) {
      const newArrivalCount = await Product.countDocuments({ isNewArrival: true });
      console.log(`📊 Current new arrivals: ${newArrivalCount}/7`);
      if (newArrivalCount >= 7) {
        console.log('❌ New arrival limit exceeded');
        return res.status(400).json({ 
          error: 'Maximum new arrivals limit reached',
          message: 'Cannot add more than 7 new arrival products. Please set "New Arrival" to false or remove an existing new arrival product first.',
          details: [`Current new arrivals: ${newArrivalCount}/7`],
          code: 'NEW_ARRIVAL_LIMIT_EXCEEDED',
          currentNewArrivals: newArrivalCount,
          maxNewArrivals: 7
        });
      }
    }

    let images = [];

    console.log('🔍 Processing images...');
    
    // Method 1: Handle uploaded files (from admin panel)
    if (req.files && req.files.length > 0) {
      console.log(`📤 Converting ${req.files.length} uploaded files...`);
      images = ImageConverter.convertUploadedFiles(req.files);
      console.log(`✅ Converted ${images.length} images from uploads`);
    }
    
    // Method 2: Auto-discover from assets folder (for existing products)
    else {
      console.log(`🔍 Auto-discovering images for product: ${name}`);
      images = ImageConverter.autoConvertFromAssets(name);
      console.log(`✅ Auto-discovered ${images.length} images`);
    }

    // Method 3: Use placeholder if no images found
    if (images.length === 0) {
      console.log(`📷 No images found, using placeholder for: ${name}`);
      images = [ImageConverter.getPlaceholder()];
      console.log(`✅ Using placeholder image`);
    }

    // Handle sizes - can be JSON string from FormData or array
    let sizesArray = ['S', 'M', 'L']; // Default
    if (sizes !== undefined) {
      if (typeof sizes === 'string') {
        try {
          sizesArray = JSON.parse(sizes);
        } catch (e) {
          sizesArray = ['S', 'M', 'L']; // Default fallback on parse error
        }
      } else if (Array.isArray(sizes)) {
        sizesArray = sizes;
      }
      
      // Validate and filter sizes
      sizesArray = sizesArray.filter(size => ['S', 'M', 'L'].includes(size));
      if (sizesArray.length === 0) {
        sizesArray = ['S', 'M', 'L']; // Default if all sizes are invalid
      }
    }

    // Enhanced category handling with automatic creation
    console.log('🔍 Processing category...');
    let categoryId = category;
    let categoryNameToUse = categoryName || 'Clothing';
    
    // Handle category selection and creation
    if (!categoryId || categoryId === '' || categoryId === 'undefined' || categoryId === 'add_new') {
      console.log('🔍 Finding or creating category:', categoryNameToUse);
      
      // Try to find existing category by name
      let existingCategory = await Category.findOne({ 
        name: { $regex: new RegExp(`^${categoryNameToUse}$`, 'i') } 
      });
      
      if (existingCategory) {
        categoryId = existingCategory._id;
        categoryNameToUse = existingCategory.name;
        console.log('✅ Found existing category:', categoryNameToUse);
      } else {
        // Create new category
        const newCategory = new Category({
          name: categoryNameToUse.trim(),
          description: `${categoryNameToUse} products`
        });
        
        try {
          const savedCategory = await newCategory.save();
          categoryId = savedCategory._id;
          categoryNameToUse = savedCategory.name;
          console.log('✅ Created new category:', categoryNameToUse, 'with ID:', categoryId);
        } catch (categoryError) {
          console.error('❌ Error creating category:', categoryError);
          // Fall back to default category
          let defaultCategory = await Category.findOne({ name: 'Clothing' });
          if (!defaultCategory) {
            defaultCategory = new Category({ name: 'Clothing', description: 'Default clothing category' });
            await defaultCategory.save();
          }
          categoryId = defaultCategory._id;
          categoryNameToUse = 'Clothing';
          console.log('✅ Using default category due to error:', categoryNameToUse);
        }
      }
    } else {
      // Validate provided category ID
      try {
        const existingCategory = await Category.findById(categoryId);
        if (!existingCategory) {
          return res.status(400).json({
            error: 'Invalid category ID',
            details: ['The specified category does not exist']
          });
        }
        categoryNameToUse = existingCategory.name;
        console.log('✅ Using provided category:', categoryNameToUse);
      } catch (error) {
        return res.status(400).json({
          error: 'Invalid category ID format',
          details: ['Category ID must be a valid MongoDB ObjectId']
        });
      }
    }

    // Create new product with all validated data
    console.log('🔍 Creating new product...');
    const newProduct = new Product({
      name: name.trim(),
      price: Number(actualPrice), // Required field - set to actualPrice
      actualPrice: Number(actualPrice),
      discountedPrice: Number(discountedPrice),
      images: images,
      inStock: typeof inStock === 'string' ? inStock.toLowerCase() === 'true' : Boolean(inStock),
      isPopular: typeof isPopular === 'string' ? isPopular.toLowerCase() === 'true' : Boolean(isPopular || false),
      sizes: sizesArray,
      isNewArrival: isNewArrivalBool,
      category: categoryId,
      categoryName: categoryNameToUse,
      stock: 10 // Default stock value
    });

    console.log('💾 Saving product to database...');
    const savedProduct = await newProduct.save();
    console.log('✅ Product saved successfully!');
    
    console.log(`✅ Product created successfully: ${name} with ${images.length} images`);
    console.log(`📂 Category: ${categoryNameToUse} (${categoryId})`);
    
    // Populate category information for response
    await savedProduct.populate('category', 'name description');
    
    // Format response to match frontend expectations
    const formattedProduct = {
      _id: savedProduct._id,
      name: savedProduct.name,
      actualPrice: savedProduct.actualPrice.toFixed(2),
      discountedPrice: savedProduct.discountedPrice.toFixed(2),
      images: savedProduct.images,
      inStock: savedProduct.inStock,
      isPopular: savedProduct.isPopular,
      isNewArrival: savedProduct.isNewArrival,
      sizes: savedProduct.sizes,
      category: savedProduct.category,
      categoryName: savedProduct.categoryName,
      stock: savedProduct.stock,
      createdAt: savedProduct.createdAt
    };
    
    res.status(201).json({
      success: true,
      message: 'Product created successfully',
      ...formattedProduct
    });

  } catch (error) {
    console.error('❌ Error adding product:', error);
    
    // Handle specific MongoDB validation errors
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        error: 'Product validation failed',
        message: 'Please check the following fields and try again.',
        details: validationErrors,
        code: 'VALIDATION_ERROR',
        type: 'ValidationError'
      });
    }
    
    // Handle MongoDB duplicate key errors
    if (error.code === 11000) {
      const duplicateField = error.message.includes('name') ? 'name' : 'unknown field';
      return res.status(400).json({ 
        error: 'Duplicate product detected',
        message: `A product with this ${duplicateField} already exists. Please use a different ${duplicateField}.`,
        details: [`Duplicate ${duplicateField} detected`],
        code: 'DUPLICATE_PRODUCT',
        type: 'DuplicateError'
      });
    }
    
    // Handle cast errors (invalid ObjectId)
    if (error.name === 'CastError') {
      return res.status(400).json({ 
        error: 'Invalid category selection',
        message: 'The selected category is invalid. Please choose a valid category.',
        details: ['Invalid category ID format'],
        code: 'INVALID_CATEGORY',
        type: 'CastError'
      });
    }
    
    // Handle image processing errors
    if (error.message && error.message.includes('image')) {
      return res.status(400).json({
        error: 'Image processing failed',
        message: 'There was an issue processing the uploaded images. Please check the image format and size.',
        details: [error.message],
        code: 'IMAGE_PROCESSING_ERROR',
        type: 'ImageError'
      });
    }
    
    // Generic server error with more helpful message
    console.error('🔥 Unexpected error during product creation:', error.stack);
    res.status(500).json({ 
      error: 'Server error while creating product',
      message: 'An unexpected error occurred while creating the product. Please try again or contact support if the issue persists.',
      details: [error.message || 'Unknown server error'],
      code: 'INTERNAL_SERVER_ERROR',
      type: 'ServerError',
      timestamp: new Date().toISOString()
    });
  }
};

// @desc    Update existing product (ADMIN PANEL READY) - Enhanced for category updates
// @route   PUT /api/products/:id
// @access  Admin
const updateProduct = async (req, res) => {
  try {
    const { id } = req.params;
    console.log(`📝 Updating product with ID: ${id}`);
    console.log('📥 Update request body:', req.body);
    
    const { 
      name, 
      actualPrice, 
      discountedPrice, 
      inStock, 
      isPopular, 
      stock, 
      description, 
      sizes, 
      isNewArrival, 
      category, 
      categoryName 
    } = req.body;

    // Enhanced validation for product ID
    if (!id || id === 'undefined' || id === 'null') {
      return res.status(400).json({ 
        error: 'Product ID is required for update',
        code: 'MISSING_PRODUCT_ID'
      });
    }

    // Find existing product
    const product = await Product.findById(id).populate('category', 'name description');
    if (!product) {
      console.log(`❌ Product not found with ID: ${id}`);
      return res.status(404).json({ 
        error: 'Product not found',
        code: 'PRODUCT_NOT_FOUND',
        productId: id
      });
    }

    console.log(`✅ Found product: ${product.name} (created: ${product.createdAt})`);

    // Validate category if being updated
    if (category !== undefined && category !== null && category !== '') {
      try {
        const Category = require('../models/Category');
        const categoryExists = await Category.findById(category);
        if (!categoryExists) {
          return res.status(400).json({ 
            error: 'Invalid category ID - category does not exist',
            code: 'INVALID_CATEGORY_ID',
            categoryId: category
          });
        }
        console.log(`✅ Category validation passed: ${categoryExists.name}`);
      } catch (categoryError) {
        return res.status(400).json({ 
          error: 'Invalid category ID format',
          code: 'INVALID_CATEGORY_FORMAT',
          categoryId: category
        });
      }
    }

    // Check new arrival limit (maximum 7) only if changing to true
    const isNewArrivalBool = typeof isNewArrival === 'string' ? 
      isNewArrival.toLowerCase() === 'true' : Boolean(isNewArrival);
    
    if (isNewArrivalBool && !product.isNewArrival) {
      const newArrivalCount = await Product.countDocuments({ 
        isNewArrival: true, 
        _id: { $ne: id } // Exclude current product from count
      });
      if (newArrivalCount >= 7) {
        return res.status(400).json({ 
          error: 'Maximum 7 new arrivals allowed',
          code: 'MAX_NEW_ARRIVALS_EXCEEDED',
          currentCount: newArrivalCount 
        });
      }
    }

    // Track what fields are being updated
    const updatedFields = [];

    // Update basic fields with validation
    if (name !== undefined && name.trim() !== '') {
      product.name = name.trim();
      updatedFields.push('name');
    }
    
    if (actualPrice !== undefined) {
      const parsedActualPrice = parseFloat(actualPrice);
      if (isNaN(parsedActualPrice) || parsedActualPrice <= 0) {
        return res.status(400).json({ 
          error: 'Actual price must be a positive number',
          code: 'INVALID_ACTUAL_PRICE',
          value: actualPrice
        });
      }
      product.actualPrice = parsedActualPrice;
      product.price = parsedActualPrice; // Also update the required price field
      updatedFields.push('actualPrice');
    }
    
    if (discountedPrice !== undefined) {
      const parsedDiscountedPrice = parseFloat(discountedPrice);
      if (isNaN(parsedDiscountedPrice) || parsedDiscountedPrice <= 0) {
        return res.status(400).json({ 
          error: 'Discounted price must be a positive number',
          code: 'INVALID_DISCOUNTED_PRICE',
          value: discountedPrice
        });
      }
      
      // Validate that discounted price is not higher than actual price
      const currentActualPrice = actualPrice !== undefined ? parseFloat(actualPrice) : product.actualPrice;
      if (parsedDiscountedPrice > currentActualPrice) {
        return res.status(400).json({ 
          error: 'Discounted price cannot be higher than actual price',
          code: 'INVALID_PRICE_RELATIONSHIP',
          discountedPrice: parsedDiscountedPrice,
          actualPrice: currentActualPrice
        });
      }
      
      product.discountedPrice = parsedDiscountedPrice;
      updatedFields.push('discountedPrice');
    }
    
    if (inStock !== undefined) {
      product.inStock = typeof inStock === 'string' ? 
        inStock.toLowerCase() === 'true' : Boolean(inStock);
      updatedFields.push('inStock');
    }
    
    if (isPopular !== undefined) {
      product.isPopular = typeof isPopular === 'string' ? 
        isPopular.toLowerCase() === 'true' : Boolean(isPopular);
      updatedFields.push('isPopular');
    }
    
    if (stock !== undefined) {
      const parsedStock = parseInt(stock);
      if (isNaN(parsedStock) || parsedStock < 0) {
        return res.status(400).json({ 
          error: 'Stock must be a non-negative number',
          code: 'INVALID_STOCK',
          value: stock
        });
      }
      product.stock = parsedStock;
      updatedFields.push('stock');
    }
    
    if (description !== undefined) {
      product.description = description;
      updatedFields.push('description');
    }
    
    if (isNewArrival !== undefined) {
      product.isNewArrival = isNewArrivalBool;
      updatedFields.push('isNewArrival');
    }

    // Handle sizes update with validation
    if (sizes !== undefined) {
      let sizesArray;
      if (typeof sizes === 'string') {
        try {
          sizesArray = JSON.parse(sizes);
        } catch (e) {
          return res.status(400).json({ 
            error: 'Invalid sizes format - must be valid JSON array',
            code: 'INVALID_SIZES_FORMAT',
            value: sizes
          });
        }
      } else if (Array.isArray(sizes)) {
        sizesArray = sizes;
      } else {
        return res.status(400).json({ 
          error: 'Sizes must be an array',
          code: 'INVALID_SIZES_TYPE',
          value: sizes
        });
      }
      
      // Validate and filter sizes
      const validSizes = sizesArray.filter(size => ['S', 'M', 'L'].includes(size));
      if (validSizes.length === 0) {
        return res.status(400).json({ 
          error: 'At least one valid size (S, M, L) is required',
          code: 'NO_VALID_SIZES',
          providedSizes: sizesArray
        });
      }
      
      product.sizes = validSizes;
      updatedFields.push('sizes');
    }

    // Handle category updates - Enhanced for recently added products
    if (category !== undefined) {
      product.category = category || null;
      updatedFields.push('category');
    }
    
    if (categoryName !== undefined) {
      product.categoryName = categoryName || 'Clothing';
      updatedFields.push('categoryName');
    }

    // Handle image updates
    if (req.files && req.files.length > 0) {
      console.log(`📤 Updating with ${req.files.length} new uploaded files...`);
      
      if (req.files.length > 2) {
        return res.status(400).json({ 
          error: 'Maximum 2 images allowed per product',
          code: 'TOO_MANY_IMAGES',
          fileCount: req.files.length
        });
      }
      
      // Convert files to base64
      const newImages = req.files.map(file => {
        if (!file.mimetype.startsWith('image/')) {
          throw new Error('Only image files are allowed');
        }
        return bufferToBase64(file.buffer, file.mimetype);
      });
      
      product.images = newImages;
      product.imageUrl = newImages[0]; // Update primary image URL
      updatedFields.push('images');
    }

    // Set updatedAt timestamp
    product.updatedAt = new Date();

    // Save the updated product
    const updatedProduct = await product.save();
    console.log(`✅ Product updated successfully: ${updatedProduct.name}`);
    console.log(`📝 Updated fields: ${updatedFields.join(', ')}`);
    
    // Populate category information for response
    await updatedProduct.populate('category', 'name description');
    
    // Format response using the helper function for consistent image URL
    const formattedProduct = {
      _id: updatedProduct._id,
      name: updatedProduct.name,
      actualPrice: updatedProduct.actualPrice.toFixed(2),
      discountedPrice: updatedProduct.discountedPrice.toFixed(2),
      images: updatedProduct.images,
      imageUrl: resolveProductImageUrl(updatedProduct), // Use helper function
      inStock: updatedProduct.inStock,
      stock: updatedProduct.stock,
      isPopular: updatedProduct.isPopular,
      description: updatedProduct.description,
      sizes: updatedProduct.sizes,
      isNewArrival: updatedProduct.isNewArrival,
      category: updatedProduct.category,
      categoryName: updatedProduct.categoryName,
      createdAt: updatedProduct.createdAt,
      updatedAt: updatedProduct.updatedAt
    };
    
    res.status(200).json({
      success: true,
      message: 'Product updated successfully',
      updatedFields,
      ...formattedProduct
    });

  } catch (error) {
    console.error('❌ Error updating product:', error);
    
    // Handle specific error types
    if (error.message && error.message.includes('image files')) {
      return res.status(400).json({ 
        error: 'Invalid image file format. Only image files are allowed.',
        code: 'INVALID_IMAGE_FORMAT'
      });
    }
    
    if (error.name === 'ValidationError') {
      const validationErrors = Object.values(error.errors).map(err => err.message);
      return res.status(400).json({ 
        error: 'Validation failed',
        code: 'VALIDATION_ERROR',
        details: validationErrors
      });
    }
    
    if (error.name === 'CastError') {
      return res.status(400).json({ 
        error: 'Invalid product ID format',
        code: 'INVALID_PRODUCT_ID_FORMAT',
        productId: req.params.id
      });
    }
    
    // Generic server error
    res.status(500).json({ 
      error: 'Server error while updating product. Please try again.',
      code: 'SERVER_ERROR',
      message: error.message
    });
  }
};

// @desc    Delete product
// @route   DELETE /api/products/:id
// @access  Admin
const deleteProduct = async (req, res) => {
  try {
    const { id } = req.params;
    
    const deletedProduct = await Product.findByIdAndDelete(id);
    if (!deletedProduct) {
      return res.status(404).json({ error: 'Product not found' });
    }

    console.log(`🗑️ Product deleted: ${deletedProduct.name}`);
    res.status(200).json({ 
      success: true, 
      message: 'Product deleted successfully' 
    });

  } catch (error) {
    console.error('Error deleting product:', error);
    res.status(500).json({ error: 'Failed to delete product' });
  }
};

module.exports = {
  getProducts,
  addProduct,
  addProductDynamic,
  updateProduct,
  deleteProduct,
  getProduct,
  upload
};
