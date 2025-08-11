const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  username: {
    type: String,
    required: [true, 'Username is required'],
    unique: true,
    trim: true,
    lowercase: true,
    minlength: [3, 'Username must be at least 3 characters long'],
    maxlength: [30, 'Username cannot exceed 30 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    trim: true,
    lowercase: true,
    unique: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please enter a valid email']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [6, 'Password must be at least 6 characters long']
  },
  phoneNumber: {
    type: String,
    required: [true, 'Phone number is required'],
    validate: {
      validator: function(v) {
        // Validate Pakistani phone number format: 03xxxxxxxxx (11 characters total)
        return /^03[0-9]{9}$/.test(v);
      },
      message: 'Phone number must be in Pakistani format: 03xxxxxxxxx (11 digits total)'
    }
  },
  gender: {
    type: String,
    required: [true, 'Gender is required'],
    enum: {
      values: ['male', 'female', 'other'],
      message: 'Gender must be male, female, or other'
    },
    lowercase: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  status: {
    type: String,
    enum: ['active', 'inactive', 'disabled'],
    default: 'inactive'
  },
  lastActivity: {
    type: Date,
    default: Date.now
  },
  isOnline: {
    type: Boolean,
    default: false
  },
  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user'
  },
  stripeCustomerId: {
    type: String,
    default: null
  },
  cart: [{
    productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    discountedPrice: { type: Number },
    quantity: { type: Number, required: true },
    size: { type: String, required: true },
    imageUrl: { type: String, default: '' }
  }]
});

// Hash password before saving
userSchema.pre('save', async function(next) {
  // Fix cart items missing imageUrl field
  if (this.cart && this.cart.length > 0) {
    this.cart.forEach(item => {
      if (!item.imageUrl) {
        item.imageUrl = '';
      }
    });
  }
  
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified('password')) return next();
  
  try {
    console.log('Hashing password for user:', this.username);
    console.log('Original password length:', this.password?.length);
    
    // Hash password with cost of 10
    const saltRounds = 10;
    this.password = await bcrypt.hash(this.password, saltRounds);
    
    console.log('Password hashed successfully, hash length:', this.password?.length);
    next();
  } catch (error) {
    console.error('Password hashing error:', error);
    next(error);
  }
});

// Method to check password
userSchema.methods.comparePassword = async function(candidatePassword) {
  console.log('Comparing password for user:', this.username);
  console.log('Candidate password length:', candidatePassword?.length);
  console.log('Stored hash exists:', !!this.password);
  
  try {
    const result = await bcrypt.compare(candidatePassword, this.password);
    console.log('bcrypt.compare result:', result);
    return result;
  } catch (error) {
    console.error('Password comparison error:', error);
    return false;
  }
};

// Transform output to exclude password
userSchema.methods.toJSON = function() {
  const userObject = this.toObject();
  delete userObject.password;
  delete userObject.__v;
  return userObject;
};

module.exports = mongoose.model('User', userSchema);
