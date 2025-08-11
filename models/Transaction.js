const mongoose = require('mongoose');

const transactionSchema = new mongoose.Schema({
  sessionId: { 
    type: String, 
    required: true, 
    unique: true 
  },
  userId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: 'User', 
    required: true 
  },
  orderId: {
    type: String,
    required: false
  },
  customerInfo: {
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String },
    originalFormData: {
      province: String,
      city: String,
      address: String
    },
    finalStripeData: {
      country: String,
      state: String,
      city: String,
      address: String,
      postalCode: String
    }
  },
  cart: [{
    productId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Product', 
      required: true 
    },
    name: { 
      type: String, 
      required: true 
    },
    price: { 
      type: Number, 
      required: true 
    },
    discountedPrice: { 
      type: Number 
    },
    quantity: { 
      type: Number, 
      required: true 
    },
    size: { 
      type: String, 
      default: 'N/A'
    }
  }],
  productDetails: [{
    index: Number,
    name: String,
    price: String,
    quantity: String,
    size: String,
    productId: String,
    subtotal: String
  }],
  orderSummary: {
    totalItems: { type: Number },
    totalAmount: { type: Number, required: true },
    orderSource: { type: String, default: 'Web App' },
    currency: { type: String, default: 'PKR' },
    paymentMethod: { type: String, default: 'card' },
    itemCount: { type: Number }
  },
  enhancedMetadata: {
    hasProductMetadata: { type: Boolean, default: false },
    metadataVersion: String,
    metadataTimestamp: String,
    totalFromMetadata: Number
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded'],
    default: 'pending'
  },
  stripeSessionData: {
    paymentStatus: String,
    customerDetails: mongoose.Schema.Types.Mixed,
    shippingDetails: mongoose.Schema.Types.Mixed,
    fullMetadata: mongoose.Schema.Types.Mixed
  },
  metadata: {
    type: Map,
    of: String
  },
  createdAt: { 
    type: Date, 
    default: Date.now 
  },
  updatedAt: { 
    type: Date, 
    default: Date.now 
  }
});

// Update the updatedAt field before saving
transactionSchema.pre('save', function(next) {
  this.updatedAt = Date.now();
  next();
});

module.exports = mongoose.model('Transaction', transactionSchema);
