require('dotenv').config();
const express = require('express');
const cors = require('cors');
const path = require('path');
const jwt = require('jsonwebtoken');
const Product = require('./models/Product');

console.log('🚀 Starting Mini E-commerce Cart Server...');

const app = express();

// In-memory store for payment confirmations (in production, use Redis or database)
const paymentConfirmations = new Map();

// Function to store payment confirmation
function storePaymentConfirmation(sessionId, userId, status = 'completed', orderId = null) {
  const confirmation = {
    sessionId,
    userId,
    status,
    orderId,
    timestamp: new Date().toISOString(),
    cartCleared: false
  };
  paymentConfirmations.set(sessionId, confirmation);
  
  // Auto-cleanup after 1 hour
  setTimeout(() => {
    paymentConfirmations.delete(sessionId);
  }, 60 * 60 * 1000);
  
  console.log(`💾 Stored payment confirmation for session ${sessionId}`);
  return confirmation;
}

// Function to get payment confirmation
function getPaymentConfirmation(sessionId) {
  return paymentConfirmations.get(sessionId);
}

// Function to mark cart as cleared
function markCartCleared(sessionId) {
  const confirmation = paymentConfirmations.get(sessionId);
  if (confirmation) {
    confirmation.cartCleared = true;
    paymentConfirmations.set(sessionId, confirmation);
    console.log(`✅ Marked cart as cleared for session ${sessionId}`);
  }
}

// Middleware
app.use(cors({
  origin: true, // Allow all origins for now
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With', 'Accept', 'Origin'],
  optionsSuccessStatus: 200
}));
app.use(express.json({ limit: '50mb' }));
app.use(express.urlencoded({ extended: true, limit: '50mb' }));

// Add preflight handler
app.options('*', cors());

// Add request logging for debugging
app.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`);
  next();
});

// JWT Authentication Middleware
const authenticateToken = (req, res, next) => {
  const authHeader = req.headers.authorization;
  const token = authHeader && authHeader.split(' ')[1]; // Bearer TOKEN
  
  if (!token) {
    return res.status(401).json({ message: 'Authorization token required' });
  }
  
  try {
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret');
    req.user = { id: decoded.userId, username: decoded.username, role: decoded.role };
    console.log('Authenticated user:', req.user);
    next();
  } catch (err) {
    console.error('JWT verification error:', err.message);
    return res.status(401).json({ message: `Invalid or expired token: ${err.message}` });
  }
};

// Database connection
const connectDB = require('./config/db');

// Connect to MongoDB for user authentication
if (process.env.MONGO_URI) {
  connectDB().then(() => {
    console.log('🗄️  Database connected successfully');
  }).catch((err) => {
    console.error('🗄️  Database connection failed:', err.message);
    console.log('⚠️  Continuing without database - some features may not work');
  });
} else {
  console.log('⚠️  MONGO_URI not found - continuing without database');
}

// Import routes
const userRoutes = require('./routes/userRoutes');
const productRoutes = require('./routes/productRoutes');
const cartRoutes = require('./routes/cartRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const orderRoutes = require('./routes/orderRoutes');
const categoryRoutes = require('./routes/categoryRoutes');
const webhookRoutes = require('./routes/webhookRoutes');

// Mount routes
app.use('/api/users', userRoutes);
app.use('/api/products', productRoutes);
app.use('/api/categories', categoryRoutes);
app.use('/api/cart', authenticateToken, cartRoutes); // Protect cart routes with JWT
app.use('/api/orders', authenticateToken, orderRoutes); // Protect order routes with JWT
app.use('/api/payments', paymentRoutes); // Payment routes handle their own auth
app.use('/api/webhooks', webhookRoutes); // Stripe webhook handler

// Add payment status check endpoint
app.get('/api/payments/check-status/:sessionId', authenticateToken, (req, res) => {
  try {
    const { sessionId } = req.params;
    const userId = req.user.id;
    
    console.log(`🔍 Checking payment status for session ${sessionId}, user ${userId}`);
    
    const confirmation = getPaymentConfirmation(sessionId);
    
    if (!confirmation) {
      console.log(`❌ No payment confirmation found for session ${sessionId}`);
      return res.json({ 
        status: 'not_found', 
        shouldClearCart: false,
        message: 'Payment session not found' 
      });
    }
    
    // Verify the session belongs to the authenticated user
    if (confirmation.userId !== userId) {
      console.log(`❌ Session ${sessionId} belongs to different user`);
      return res.status(403).json({ 
        status: 'forbidden', 
        shouldClearCart: false,
        message: 'Session does not belong to authenticated user' 
      });
    }
    
    const shouldClearCart = confirmation.status === 'completed' && !confirmation.cartCleared;
    
    if (shouldClearCart) {
      markCartCleared(sessionId);
    }
    
    console.log(`✅ Payment status for session ${sessionId}: ${confirmation.status}, shouldClearCart: ${shouldClearCart}`);
    
    res.json({
      status: confirmation.status,
      shouldClearCart,
      orderId: confirmation.orderId,
      timestamp: confirmation.timestamp,
      message: confirmation.status === 'completed' ? 'Payment completed successfully' : 'Payment not completed'
    });
  } catch (error) {
    console.error('❌ Error checking payment status:', error);
    res.status(500).json({ 
      status: 'error', 
      shouldClearCart: false,
      message: 'Error checking payment status' 
    });
  }
});

// Expose payment confirmation functions globally for webhook use
global.storePaymentConfirmation = storePaymentConfirmation;
global.getPaymentConfirmation = getPaymentConfirmation;
global.markCartCleared = markCartCleared;

// Static file serving
app.use(express.static(path.join(__dirname), {
  index: 'index.html',
  setHeaders: (res, path) => {
    if (path.endsWith('.html')) {
      res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    }
  }
}));

// Mock authentication middleware
const mockAuth = (req, res, next) => {
  req.user = {
    _id: '64f8a1b2c3d4e5f6a7b8c9d0',
    username: 'testuser',
    email: 'test@example.com'
  };
  next();
};

// Static file serving
app.use(express.static(path.join(__dirname, '.')));
app.use('/assets', express.static(path.join(__dirname, 'assets')));

// Test images route
app.get('/test-images.html', (req, res) => {
  res.send(`
    <!DOCTYPE html>
    <html>
    <head>
      <title>Image Test</title>
    </head>
    <body>
      <h1>Testing Image Assets</h1>
      <div>
        <h2>Bloody</h2>
        <img src="/assets/Bloody/Bloody.jpg" alt="Bloody" style="width: 200px;">
        <img src="/assets/Bloody/Bloody_alt.jpg" alt="Bloody Alt" style="width: 200px;">
      </div>
      <div>
        <h2>Butterfly</h2>
        <img src="/assets/Butterfly/butterfly.jpg" alt="Butterfly" style="width: 200px;">
        <img src="/assets/Butterfly/butterfly_alt.jpg" alt="Butterfly Alt" style="width: 200px;">
      </div>
    </body>
    </html>
  `);
});

// Catch-all route for serving index.html (only for non-HTML files)
app.get('*', (req, res) => {
  // Don't serve index.html for API routes
  if (req.path.startsWith('/api/')) {
    return res.status(404).json({ message: 'API endpoint not found' });
  }
  
  // Don't serve index.html for .html files - let static middleware handle them
  if (req.path.endsWith('.html')) {
    return res.status(404).send('Page not found');
  }
  
  res.sendFile(path.join(__dirname, 'index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error('Unhandled error:', err);
  res.status(500).json({ 
    message: 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
  });
});

// Server setup with automatic port selection
let PORT = process.env.PORT || 5000;

console.log('🔧 Server configuration complete');
console.log('📁 Assets directory:', path.join(__dirname, 'assets'));

function startServer(port) {
  const server = app.listen(port, () => {
    console.log(`✅ Server running successfully on port ${port}`);
    console.log(`🔗 Access your app at: http://localhost:${port}`);
    console.log(`🧪 Test images at: http://localhost:${port}/test-images.html`);
    console.log('🛠️  Server is running with Stripe integration enabled');
  }).on('error', (err) => {
    if (err.code === 'EADDRINUSE') {
      console.log(`⚠️ Port ${port} is in use, trying port ${port + 1}...`);
      if (port < 5010) { // Try up to port 5010
        startServer(port + 1);
      } else {
        console.error('❌ Could not find an available port between 5000-5010');
        console.error('Please free up some ports or restart your computer');
        process.exit(1);
      }
    } else {
      console.error('❌ Server failed to start:', err.message);
      process.exit(1);
    }
  });
  
  return server;
}

const server = startServer(PORT);

// Handle uncaught exceptions
process.on('uncaughtException', (err) => {
  console.error('❌ Uncaught Exception:', err);
  process.exit(1);
});

// Handle unhandled promise rejections
process.on('unhandledRejection', (err) => {
  console.error('❌ Unhandled Rejection:', err);
  server.close(() => {
    process.exit(1);
  });
});
