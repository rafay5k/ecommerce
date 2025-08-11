const express = require('express');
const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Session = require('../models/Session');
const { validateRegistration, validateLogin, handleValidationErrors } = require('../middleware/validate');
const { verifyToken, verifyAdmin } = require('../middleware/auth');

// JWT secret - consistent with middleware
const JWT_SECRET = process.env.JWT_SECRET || 'minicart_secret_key_2024';

const router = express.Router();

// @route   GET /api/users/test
// @desc    Test route to verify user routes are working
// @access  Public
router.get('/test', (req, res) => {
  res.json({
    success: true,
    message: 'User routes are working correctly',
    timestamp: new Date().toISOString()
  });
});

// @route   POST /api/users/register
// @desc    Register a new user
// @access  Public
router.post('/register', validateRegistration, handleValidationErrors, async (req, res) => {
  try {
    const { username, password, email, phoneNumber, gender } = req.body;

    // Check if user already exists by username
    const existingUser = await User.findOne({ username });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: 'Username already exists'
      });
    }

    // Check if email is provided and already exists
    if (email && email.trim()) {
      const existingEmailUser = await User.findOne({ email: email.trim().toLowerCase() });
      if (existingEmailUser) {
        return res.status(409).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    // Create new user
    const user = new User({
      username,
      password,
      email: email && email.trim() ? email.trim().toLowerCase() : undefined,
      phoneNumber,
      gender
    });

    await user.save();

    // Return user data (password excluded by toJSON method)
    res.status(201).json({
      success: true,
      message: 'User registered successfully',
      user: {
        _id: user._id,
        username: user.username,
        phoneNumber: user.phoneNumber,
        gender: user.gender,
        createdAt: user.createdAt
      }
    });

  } catch (error) {
    console.error('Registration error:', error);
    
    // Handle mongoose validation errors
    if (error.name === 'ValidationError') {
      const errors = Object.values(error.errors).map(err => ({
        field: err.path,
        message: err.message
      }));
      
      return res.status(400).json({
        success: false,
        message: 'Validation failed',
        errors
      });
    }

    // Handle duplicate key errors
    if (error.code === 11000) {
      const field = Object.keys(error.keyPattern)[0];
      return res.status(409).json({
        success: false,
        message: `${field.charAt(0).toUpperCase() + field.slice(1)} already exists`
      });
    }

    res.status(500).json({
      success: false,
      message: 'Server error during registration'
    });
  }
});

// @route   POST /api/users/login
// @desc    Login user and return JWT token (supports username or email)
// @access  Public
router.post('/login', validateLogin, handleValidationErrors, async (req, res) => {
  try {
    const { username, password } = req.body;
    console.log('Login attempt:', { username, passwordLength: password?.length });

    // Check if user exists by username or email
    const user = await User.findOne({
      $or: [
        { username: username },
        { email: username.toLowerCase() }
      ]
    });
    console.log('User found:', user ? { id: user._id, username: user.username, email: user.email } : 'No user found');
    
    if (!user) {
      console.log('Login failed: User not found');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check password
    console.log('Comparing passwords...');
    const isPasswordMatch = await user.comparePassword(password);
    console.log('Password match result:', isPasswordMatch);
    
    if (!isPasswordMatch) {
      console.log('Login failed: Password mismatch');
      return res.status(401).json({
        success: false,
        message: 'Invalid credentials'
      });
    }

    // Check if user account is disabled
    if (user.status === 'disabled') {
      console.log('Login failed: User account is disabled');
      return res.status(403).json({
        success: false,
        message: 'Your account has been disabled. Please contact support.'
      });
    }

    // Update user status to active and set last activity
    await User.findByIdAndUpdate(user._id, {
      status: 'active',
      isOnline: true,
      lastActivity: new Date()
    });

    // Generate JWT token
    const token = jwt.sign(
      { 
        userId: user._id, 
        username: user.username,
        role: user.role || 'user'
      },
      JWT_SECRET,
      { expiresIn: '1h' }
    );

    // Create session record
    const session = new Session({
      userId: user._id,
      username: user.username,
      token: token,
      ipAddress: req.ip || req.connection.remoteAddress,
      userAgent: req.get('User-Agent')
    });

    await session.save();
    console.log('Session created successfully');

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        _id: user._id,
        username: user.username,
        email: user.email,
        phoneNumber: user.phoneNumber,
        gender: user.gender,
        role: user.role || 'user'
      }
    });

  } catch (error) {
    console.error('Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during login'
    });
  }
});

// @route   POST /api/users/logout
// @desc    Logout user and remove session
// @access  Private
router.post('/logout', async (req, res) => {
  try {
    const token = req.header('Authorization')?.replace('Bearer ', '') || req.body.token;
    
    if (!token) {
      return res.status(400).json({
        success: false,
        message: 'No token provided'
      });
    }

    // Decode token to get user ID
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      
      // Update user status to inactive
      await User.findByIdAndUpdate(decoded.userId, {
        status: 'inactive',
        isOnline: false,
        lastActivity: new Date()
      });
      
      console.log(`User ${decoded.username} logged out - status set to inactive`);
    } catch (tokenError) {
      console.log('Token decode error during logout:', tokenError.message);
    }

    // Remove session from database
    await Session.findOneAndDelete({ token });

    res.status(200).json({
      success: true,
      message: 'Logout successful'
    });

  } catch (error) {
    console.error('Logout error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during logout'
    });
  }
});

// @route   GET /api/users/sessions
// @desc    Get all active sessions (for admin or debugging)
// @access  Public (for now)
router.get('/sessions', async (req, res) => {
  try {
    const sessions = await Session.find({ isActive: true })
      .select('-token')
      .sort({ loginTime: -1 });

    res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });

  } catch (error) {
    console.error('Sessions fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching sessions'
    });
  }
});

// Fix user password - Temporary endpoint for debugging
router.post('/fix-password', async (req, res) => {
    try {
        const { email, newPassword } = req.body;
        
        console.log(`\n=== PASSWORD FIX REQUEST ===`);
        console.log(`Email: ${email}`);
        console.log(`New password length: ${newPassword.length}`);
        
        // Find user
        const user = await User.findOne({ email: email.toLowerCase() });
        if (!user) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }
        
        console.log(`User found: ${user.username} (${user.email})`);
        console.log(`Current stored hash length: ${user.password ? user.password.length : 'NULL'}`);
        
        // Hash new password
        const saltRounds = 10;
        const hashedPassword = await bcrypt.hash(newPassword, saltRounds);
        console.log(`New hash created, length: ${hashedPassword.length}`);
        
        // Update user password directly in database to avoid pre-save hooks
        await User.updateOne(
            { _id: user._id },
            { $set: { password: hashedPassword } }
        );
        
        console.log(`Password updated successfully for user: ${user.username}`);
        
        // Test the new password
        const testResult = await bcrypt.compare(newPassword, hashedPassword);
        console.log(`Test comparison result: ${testResult}`);
        
        res.json({
            success: true,
            message: 'Password updated successfully',
            user: {
                id: user._id,
                username: user.username,
                email: user.email
            },
            testResult: testResult
        });
        
    } catch (error) {
        console.error('Password fix error:', error);
        res.status(500).json({
            success: false,
            message: 'Error fixing password',
            error: error.message
        });
    }
});

// @route   GET /api/users
// @desc    Get all users for admin panel
// @access  Private (requires JWT token)
router.get('/', verifyAdmin, async (req, res) => {
  try {
    // Fetch all users excluding password field
    const users = await User.find({}, {
      password: 0,
      __v: 0
    }).sort({ createdAt: -1 });

    res.status(200).json({
      success: true,
      count: users.length,
      users
    });

  } catch (error) {
    console.error('Users fetch error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching users'
    });
  }
});

// @route   GET /api/users/me
// @desc    Get current user information
// @access  Private
router.get('/me', verifyToken, async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select('-password');
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }
    
    res.status(200).json({
      success: true,
      user
    });
  } catch (error) {
    console.error('❌ Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error fetching user information'
    });
  }
});

// @route   PATCH /api/users/me
// @desc    Update current user information
// @access  Private
router.patch('/me', verifyToken, async (req, res) => {
  try {
    const { username, email, password, currentPassword } = req.body;
    
    // Get current user
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // If password is being changed, verify current password
    if (password) {
      if (!currentPassword) {
        return res.status(400).json({
          success: false,
          message: 'Current password is required to change password'
        });
      }
      
      const isCurrentPasswordValid = await bcrypt.compare(currentPassword, user.password);
      if (!isCurrentPasswordValid) {
        return res.status(401).json({
          success: false,
          message: 'Current password is incorrect'
        });
      }
    }

    // Check if username is being changed and already exists
    if (username && username !== user.username) {
      const existingUser = await User.findOne({ username });
      if (existingUser) {
        return res.status(409).json({
          success: false,
          message: 'Username already exists'
        });
      }
    }

    // Check if email is being changed and already exists
    if (email && email !== user.email) {
      const existingEmailUser = await User.findOne({ email: email.toLowerCase() });
      if (existingEmailUser) {
        return res.status(409).json({
          success: false,
          message: 'Email already exists'
        });
      }
    }

    // Update user fields
    if (username) user.username = username;
    if (email) user.email = email.toLowerCase();
    if (password) {
      // Set the plain text password - the pre-save hook will handle hashing
      console.log('📝 Setting new password (plain text length):', password.length);
      user.password = password;
    }

    await user.save();

    // Return updated user without password
    const updatedUser = await User.findById(user._id).select('-password');
    
    res.status(200).json({
      success: true,
      message: 'User information updated successfully',
      user: updatedUser
    });

  } catch (error) {
    console.error('❌ Update user error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating user information'
    });
  }
});

// @route   PATCH /api/users/:id
// @desc    Toggle user active/disabled status
// @access  Private (requires JWT token)
router.patch('/:id', verifyAdmin, async (req, res) => {
  try {
    const { id } = req.params;
    const { isActive } = req.body;

    console.log(`🔄 PATCH /api/users/${id} - User status update request`);
    console.log('- Request body:', req.body);
    console.log('- isActive value:', isActive, '(type:', typeof isActive, ')');
    console.log('- Admin user making request:', req.user?.username);

    // Validate isActive is boolean
    if (typeof isActive !== 'boolean') {
      console.log('❌ Validation failed: isActive is not boolean');
      return res.status(400).json({
        success: false,
        message: 'isActive must be a boolean value'
      });
    }

    // Determine new status based on isActive boolean
    const newStatus = isActive ? 'inactive' : 'disabled';
    const updateData = {
      status: newStatus
    };

    // If disabling user, also set them offline
    if (!isActive) {
      updateData.isOnline = false;
    }

    // Find and update user
    const user = await User.findByIdAndUpdate(
      id,
      updateData,
      { new: true, select: '-password -__v' }
    );

    if (!user) {
      console.log('❌ User not found with ID:', id);
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    console.log('✅ User status updated successfully!');
    console.log('- Updated user:', user.username);
    console.log('- New status:', user.status);
    console.log('- Is online:', user.isOnline);

    res.status(200).json({
      success: true,
      message: `User ${isActive ? 'enabled' : 'disabled'} successfully`,
      user
    });

  } catch (error) {
    console.error('❌ User update error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error updating user'
    });
  }
});

// @route   POST /api/users/verify-password
// @desc    Verify user's current password (for admin actions)
// @access  Private
router.post('/verify-password', verifyToken, async (req, res) => {
  try {
    const { password } = req.body;
    
    if (!password) {
      return res.status(400).json({
        success: false,
        message: 'Password is required'
      });
    }

    // Get current user
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(401).json({
        success: false,
        message: 'Invalid password'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Password verified successfully'
    });

  } catch (error) {
    console.error('❌ Password verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Server error during password verification'
    });
  }
});

module.exports = router;
