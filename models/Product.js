const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true 
  },
  price: { 
    type: Number, 
    required: true 
  },
  actualPrice: { 
    type: Number, 
    required: true 
  },
  discountedPrice: { 
    type: Number, 
    default: null
  },
  images: [{ 
    type: String 
  }], // base64 strings
  imageUrl: {
    type: String,
    default: ''
  },
  imageUrl2: {
    type: String,
    default: ''
  },
  inStock: { 
    type: Boolean, 
    required: true,
    default: true
  },
  stock: {
    type: Number,
    required: true,
    default: 10,
    min: 0
  },
  isPopular: {
    type: Boolean,
    default: false
  },
  sizes: {
    type: [String],
    default: ['S', 'M', 'L'],
    validate: {
      validator: function(sizes) {
        // Allow empty array or only valid sizes
        return sizes.every(size => ['S', 'M', 'L'].includes(size));
      },
      message: 'Sizes can only contain S, M, or L'
    }
  },
  isNewArrival: {
    type: Boolean,
    default: false
  },
  description: {
    type: String,
    default: ''
  },
  category: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true
  },
  categoryName: {
    type: String,
    required: true,
    default: 'Clothing'
  }
}, {
  timestamps: true
});

// Index for performance - sort by creation time descending
productSchema.index({ createdAt: -1 });

// Index for category filtering with creation time
productSchema.index({ category: 1, createdAt: -1 });

module.exports = mongoose.model('Product', productSchema);
