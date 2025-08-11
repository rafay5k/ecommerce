
const express = require('express');
const bodyParser = require('body-parser');
const cors = require('cors');
const { MongoClient, ObjectId } = require('mongodb');
const app = express();
const PORT = 3000;

app.use(cors());
app.use(bodyParser.json());

const MONGO_URL = 'mongodb://localhost:27017';
const DB_NAME = 'app';
const USER_COLLECTION = 'users';
const ADMIN_COLLECTION = 'admins';
const WRITER_COLLECTION = 'writers';
const LOGGEDIN_COLLECTION = 'loggedin';
const BLOG_COLLECTION = 'blogs';
const COMMENT_COLLECTION = 'comments';
let db, userCollection, adminCollection, writerCollection, loggedInCollection, blogCollection, commentCollection;

MongoClient.connect(MONGO_URL, { useUnifiedTopology: true })
  .then(client => {
    db = client.db(DB_NAME);
    userCollection = db.collection(USER_COLLECTION);
    adminCollection = db.collection(ADMIN_COLLECTION);
    writerCollection = db.collection(WRITER_COLLECTION);
    loggedInCollection = db.collection(LOGGEDIN_COLLECTION);
    blogCollection = db.collection(BLOG_COLLECTION);
    commentCollection = db.collection(COMMENT_COLLECTION);
    app.listen(PORT, () => {
      console.log(`Server running on http://localhost:${PORT}`);
    });
  })
  .catch(err => {
    console.error('Failed to connect to MongoDB', err);
    process.exit(1);
  });

const jwt = require('jsonwebtoken');
const JWT_SECRET = 'your_jwt_secret'; // Change to a secure secret in production

// Middleware to verify JWT and role permissions
function authorize(allowedRoles) {
  return (req, res, next) => {
    const authHeader = req.headers['authorization'];
    if (!authHeader) return res.status(401).json({ error: 'No token provided.' });
    const token = authHeader.split(' ')[1];
    try {
      const decoded = jwt.verify(token, JWT_SECRET);
      if (!allowedRoles.includes(decoded.role)) {
        return res.status(403).json({ error: 'Permission denied.' });
      }
      req.user = decoded;
      next();
    } catch (err) {
      return res.status(401).json({ error: 'Invalid token.' });
    }
  };
}

// Register (no token stored)
app.post('/register', async (req, res) => {
  const { name, email, password, role = 'user' } = req.body;
  if (!name || !email || !password) return res.status(400).json({ error: 'Name, email, and password required.' });
  
  // Validate username format (optional - you can remove this if not needed)
  if (name.trim().length < 2) return res.status(400).json({ error: 'Username must be at least 2 characters long.' });
  if (name.trim().length > 50) return res.status(400).json({ error: 'Username must be less than 50 characters.' });
  if (!/^[a-zA-Z0-9_\s]+$/.test(name.trim())) return res.status(400).json({ error: 'Username can only contain letters, numbers, underscores, and spaces.' });
  
  // Check for existing email across all collections
  const existingUserByEmail = await userCollection.findOne({ email }) || 
                              await adminCollection.findOne({ email }) || 
                              await writerCollection.findOne({ email });
  if (existingUserByEmail) return res.status(409).json({ error: 'Email already exists.' });
  
  // Check for existing username across all collections (case-insensitive)
  const trimmedName = name.trim();
  const existingUserByName = await userCollection.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } }) || 
                             await adminCollection.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } }) || 
                             await writerCollection.findOne({ name: { $regex: new RegExp(`^${trimmedName}$`, 'i') } });
  if (existingUserByName) return res.status(409).json({ error: 'Username already exists.' });
  
  let collection;
  if (role === 'admin') collection = adminCollection;
  else if (role === 'writer') collection = writerCollection;
  else collection = userCollection;
  
  await collection.insertOne({ name: trimmedName, email, password, role });
  res.json({ message: 'User registered successfully.', name: trimmedName, email, password, role });
});

// Login (store token in loggedin collection)
app.post('/login', async (req, res) => {
  const { email, password } = req.body;
  const user = await userCollection.findOne({ email, password }) || await adminCollection.findOne({ email, password }) || await writerCollection.findOne({ email, password });
  if (!user) return res.status(401).json({ error: 'Invalid credentials.' });
  
  // Check if user is disabled
  if (user.disabled === true) {
    return res.status(403).json({ error: 'Account has been disabled. Please contact administrator.' });
  }
  
  const token = jwt.sign({ email, password, role: user.role }, JWT_SECRET, { expiresIn: '1h' });
  await loggedInCollection.insertOne({ email, role: user.role, token });
  res.json({ message: 'Login successful.', token, name: user.name, role: user.role });
});

// Logout (remove from loggedin collection)
app.post('/logout', async (req, res) => {
  const { email } = req.body;
  const result = await loggedInCollection.deleteMany({ email });
  if (result.deletedCount === 0) return res.status(404).json({ error: 'User not found or already logged out.' });
  res.json({ message: 'Logout successful.' });
});

// Forget Password
app.post('/forget', async (req, res) => {
  const { email } = req.body;
  const user = await userCollection.findOne({ email });
  if (!user) return res.status(404).json({ error: 'User not found.' });
  // For demo, just respond with a message
  res.json({ message: 'Password reset link sent (demo).' });
});

// Reset Password
app.post('/reset', async (req, res) => {
  const { email, newPassword } = req.body;
  const result = await userCollection.updateOne({ email }, { $set: { password: newPassword } });
  if (result.matchedCount === 0) return res.status(404).json({ error: 'User not found.' });
  res.json({ message: 'Password reset successful.' });
});

// Read User (user, writer, admin)
app.post('/read-user', authorize(['user', 'writer', 'admin']), async (req, res) => {
  const { email } = req.body;
  let user = await userCollection.findOne({ email });
  if (!user) user = await writerCollection.findOne({ email });
  if (!user) user = await adminCollection.findOne({ email });
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ user });
});

// Update User (writer, admin, superadmin)
app.post('/update-user', authorize(['writer', 'admin', 'superadmin']), async (req, res) => {
  try {
    const { email, newData } = req.body;
    const userRole = req.user.role;
    const userEmail = req.user.email;

    // SuperAdmin has unrestricted access to update any user
    if (userRole === 'superadmin') {
      // SuperAdmin can update any user without restrictions
    } else if (userRole === 'writer' && userEmail !== email) {
      // Writers can only update their own profile
      return res.status(403).json({ error: 'Writers can only update their own profile.' });
    } else if (userRole === 'admin') {
      // Admin can update users and writers, but not other admins
      const targetUser = await userCollection.findOne({ email }) || 
                        await writerCollection.findOne({ email }) || 
                        await adminCollection.findOne({ email });
      
      if (targetUser && targetUser.role === 'admin') {
        return res.status(403).json({ error: 'Admins cannot update other admin accounts.' });
      }
    }

    // Update user in the appropriate collection
    let result = await userCollection.updateOne({ email }, { $set: newData });
    if (result.matchedCount === 0) {
      result = await writerCollection.updateOne({ email }, { $set: newData });
    }
    if (result.matchedCount === 0) {
      result = await adminCollection.updateOne({ email }, { $set: newData });
    }

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: 'User not found.' });
    }

    res.json({ message: 'User updated successfully.' });
  } catch (err) {
    console.error('Error updating user:', err);
    res.status(500).json({ error: 'Internal server error.' });
  }
});

// Delete User (admin only)
app.post('/delete-user', authorize(['admin']), async (req, res) => {
  const { email } = req.body;
  const result = await userCollection.deleteOne({ email });
  if (result.deletedCount === 0) return res.status(404).json({ error: 'User not found.' });
  res.json({ message: 'User deleted successfully.' });
});

// Create Blog (writer, admin)
app.post('/create-blog', authorize(['writer', 'admin']), async (req, res) => {
  const { title, content, author } = req.body;
  if (!title || !content || !author) return res.status(400).json({ error: 'Title, content, and author required.' });
  await blogCollection.insertOne({ title, content, author });
  res.json({ message: 'Blog created successfully.' });
});

// Read Blogs (no authentication required)
app.get('/blogs', async (req, res) => {
  const blogs = await blogCollection.find().toArray();
  // For each blog, fetch its comments
  const blogsWithComments = await Promise.all(
    blogs.map(async (blog) => {
      const comments = await commentCollection.find({ blogId: blog._id.toString() }).toArray();
      return { ...blog, comments };
    })
  );
  res.json({ blogs: blogsWithComments });
});

// Update Blog (writer, admin)
app.put('/update-blog', authorize(['writer', 'admin']), async (req, res) => {
  const { id, title, content } = req.body;
  const result = await blogCollection.updateOne({ _id: new ObjectId(id) }, { $set: { title, content } });
  if (result.matchedCount === 0) return res.status(404).json({ error: 'Blog not found.' });
  res.json({ message: 'Blog updated successfully.' });
});

// Delete Blog (admin only)
app.delete('/delete-blog', authorize(['admin']), async (req, res) => {
  const { id } = req.body;
  const result = await blogCollection.deleteOne({ _id: new ObjectId(id) });
  if (result.deletedCount === 0) return res.status(404).json({ error: 'Blog not found.' });
  res.json({ message: 'Blog deleted successfully.' });
});

// Add Comment (no authentication required)
app.post('/add-comment', async (req, res) => {
  const { blogId, author, content } = req.body;
  if (!blogId || !author || !content) return res.status(400).json({ error: 'blogId, author, and content required.' });
  await commentCollection.insertOne({ blogId, author, content, createdAt: new Date() });
  res.json({ message: 'Comment added successfully.' });
});

// Get Comments for a Blog (no authentication required)
app.get('/comments/:blogId', async (req, res) => {
  const { blogId } = req.params;
  const comments = await commentCollection.find({ blogId }).toArray();
  res.json({ comments });
});

// Get All Users (SuperAdmin only)
app.get('/users', authorize(['admin', 'superadmin']), async (req, res) => {
  try {
    // Check if the user is SuperAdmin (either by role or email)
    if (req.user.role !== 'superadmin' && req.user.email !== 'superadmin@example.com') {
      return res.status(403).json({ error: 'Access denied. SuperAdmin only.' });
    }
    
    // Fetch users from all collections
    const users = await userCollection.find({}, { projection: { password: 0 } }).toArray();
    const writers = await writerCollection.find({}, { projection: { password: 0 } }).toArray();
    const admins = await adminCollection.find({}, { projection: { password: 0 } }).toArray();
    
    // Fetch currently logged-in users
    const loggedInUsers = await loggedInCollection.find({}).toArray();
    const loggedInEmails = new Set(loggedInUsers.map(user => user.email));
    
    // Combine all users and add activity status
    const allUsers = [
      ...users.map(user => ({ ...user, collection: 'users', isActive: loggedInEmails.has(user.email) })),
      ...writers.map(writer => ({ ...writer, collection: 'writers', isActive: loggedInEmails.has(writer.email) })),
      ...admins.map(admin => ({ ...admin, collection: 'admins', isActive: loggedInEmails.has(admin.email) }))
    ];
    
    res.json({ users: allUsers });
  } catch (error) {
    res.status(500).json({ error: 'Failed to fetch users.' });
  }
});

// The server is started after MongoDB connection is established above.
