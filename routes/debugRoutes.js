const express = require('express');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const router = express.Router();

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
        
        // Update user password
        user.password = hashedPassword;
        await user.save();
        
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

module.exports = router;
