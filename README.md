# Basic Node.js Authentication App

This is a simple Node.js application using Express and MongoDB that provides:
- User authentication (Register, Login, Forget Password, Reset Password)
- Role-based access (user, writer, admin)
- Blog CRUD (create, read, update, delete)
- Comments on blogs (add, view)

User data is stored in MongoDB database `app` with collections:
- `users`, `admins`, `writers`, `loggedin`, `blogs`, `comments`

## Getting Started

1. Install dependencies:
   ```powershell
   npm install
   ```
2. Start the server:
   ```powershell
   node index.js
   ```



## API Endpoints
### User Endpoints
- `POST /register` - Register a new user (role: user, writer, admin)
- `POST /login` - Login with email and password
- `POST /logout` - Logout user
- `POST /forget` - Request password reset
- `POST /reset` - Reset password
- `POST /read-user` - Read user details by email (roles: user, writer, admin)
- `POST /update-user` - Update user details by email (roles: writer, admin)
- `POST /delete-user` - Delete user by email (role: admin)

### Blog Endpoints
- `POST /create-blog` - Create a blog (roles: writer, admin)
- `GET /blogs` - Read all blogs (no authentication; includes comments)
- `PUT /update-blog` - Update a blog (roles: writer, admin)
- `DELETE /delete-blog` - Delete a blog (role: admin)

### Comment Endpoints
- `POST /add-comment` - Add a comment to a blog (no authentication)

> When reading blogs via `GET /blogs`, each blog includes its comments in the response.



## Database Setup
Make sure MongoDB is running locally on the default port (27017).
The app will use database `app` and collections: `users`, `admins`, `writers`, `loggedin`, `blogs`, `comments`.


## Example Requests
All endpoints accept and return JSON. Example request bodies:

**Register:**
```
{
  "email": "user@example.com",
  "password": "password123",
  "role": "user" // or "writer", "admin"
}
```

**Login:**
```
{
  "email": "user@example.com",
  "password": "password123"
}
```

**Create Blog:**
```
{
  "title": "My First Blog",
  "content": "Blog content here...",
  "author": "user@example.com"
}
```

**Add Comment:**
```
{
  "blogId": "<blog_id>",
  "author": "user@example.com",
  "content": "This is my comment."
}
```

**Read Blogs (response example):**
```
[
  {
    "_id": "...",
    "title": "My First Blog",
    "content": "Blog content here...",
    "author": "user@example.com",
    "comments": [
      {
        "_id": "...",
        "blogId": "...",
        "author": "user@example.com",
        "content": "This is my comment.",
        "createdAt": "2025-07-15T12:00:00.000Z"
      }
    ]
  }
]
```


## Note
This app is for demonstration only. Do not use in production without proper security and validation.
