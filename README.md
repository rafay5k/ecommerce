# Mini E-commerce Cart API

A complete Node.js/Express API for a mini e-commerce cart application with MongoDB integration, featuring product browsing, cart functionality, and checkout simulation.

## Features

### Core Features
- **Product Management**: Browse products with images, prices, and stock status
- **Cart Functionality**: Add, update, remove items with quantity management
- **State Management**: Cart persistence using MongoDB
- **Out-of-Stock Handling**: Prevents adding unavailable products
- **Guest User Support**: Temporary user system with `guest_user` ID

### Bonus Features
- **Cart Count Badge**: Total item count for navigation
- **Discount System**: 10% discount for orders over 10,000 PKR
- **Checkout Simulation**: Form validation for name, email, and address
- **Price Formatting**: Consistent price display (e.g., 2199.00)

## Project Structure

```
/backend
  /config
    - db.js                 # Database connection
  /controllers
    - productController.js  # Product CRUD operations
    - cartController.js     # Cart and checkout logic
  /models
    - Product.js           # Product schema
    - Cart.js             # Cart schema
  /routes
    - productRoutes.js    # Product API routes
    - cartRoutes.js       # Cart API routes
  /data
    - seedProducts.js     # Database seeding script
  /uploads/images         # Image upload directory
  .env                    # Environment variables
  .env.example           # Environment template
  server.js              # Application entry point
  package.json           # Dependencies and scripts
```

## Installation

1. **Clone and Setup**
   ```bash
   cd MiniCart
   npm install
   ```

2. **Environment Configuration**
   ```bash
   # Copy environment template
   copy .env.example .env
   
   # Edit .env with your MongoDB URI
   MONGO_URI=mongodb://localhost:27017/ecom
   PORT=5000
   ```

3. **Database Setup**
   ```bash
   # Seed the database with sample products
   npm run seed
   ```

4. **Start the Server**
   ```bash
   # Development mode
   npm run dev
   
   # Production mode
   npm start
   ```

## API Endpoints

### Products

#### GET `/api/products`
- **Description**: Fetch all products
- **Response**: Array of products with formatted prices
- **Status Codes**: 200 OK, 500 Server Error

#### POST `/api/products`
- **Description**: Add new product (admin functionality)
- **Content-Type**: `multipart/form-data`
- **Body**: 
  ```json
  {
    "name": "Product Name",
    "actualPrice": 2899,
    "discountedPrice": 2199,
    "inStock": true,
    "images": ["file1.jpg", "file2.jpg"]
  }
  ```
- **Status Codes**: 201 Created, 400 Bad Request, 500 Server Error

#### GET `/api/products/:id`
- **Description**: Get single product by ID
- **Response**: Product object with formatted prices
- **Status Codes**: 200 OK, 404 Not Found, 500 Server Error

### Cart Management

#### GET `/api/cart/:userId`
- **Description**: Fetch user's cart
- **Response**: 
  ```json
  {
    "userId": "guest_user",
    "items": [
      {
        "productId": "...",
        "name": "Product Name",
        "price": "2199.00",
        "quantity": 2,
        "image": "data:image/jpeg;base64,..."
      }
    ],
    "totalPrice": "4398.00",
    "totalItems": 2,
    "discountApplied": false
  }
  ```
- **Status Codes**: 200 OK, 404 Not Found, 500 Server Error

#### POST `/api/cart/:userId`
- **Description**: Add item to cart
- **Body**: 
  ```json
  {
    "productId": "product_id_here",
    "quantity": 1
  }
  ```
- **Status Codes**: 200 OK, 400 Bad Request (invalid data/out of stock), 500 Server Error

#### PUT `/api/cart/:userId`
- **Description**: Update item quantity
- **Body**: 
  ```json
  {
    "productId": "product_id_here",
    "quantity": 3
  }
  ```
- **Status Codes**: 200 OK, 400 Bad Request, 404 Not Found, 500 Server Error

#### DELETE `/api/cart/:userId/:productId`
- **Description**: Remove item from cart
- **Status Codes**: 200 OK, 404 Not Found, 500 Server Error

### Checkout

#### POST `/api/checkout/:userId`
- **Description**: Simulate checkout with form validation
- **Body**: 
  ```json
  {
    "name": "John Doe",
    "email": "john@example.com",
    "address": "123 Main St, City, Country"
  }
  ```
- **Response**: 
  ```json
  {
    "message": "Checkout successful",
    "cart": { /* cart object */ },
    "customerInfo": { /* customer details */ }
  }
  ```
- **Status Codes**: 200 OK, 400 Bad Request (validation errors), 404 Not Found, 500 Server Error

## Database Schema

### Products Collection
```javascript
{
  name: String (required),
  actualPrice: Number (required),
  discountedPrice: Number (required),
  images: [String], // base64 encoded images
  inStock: Boolean (required, default: true)
}
```

### Carts Collection
```javascript
{
  userId: String (required),
  items: [{
    productId: ObjectId (ref: Product, required),
    quantity: Number (required, min: 1)
  }],
  totalPrice: Number (required, default: 0)
}
```

## Sample Data

The seeding script creates 6 T-shirt products:
- **Bloddy**: ₨2899 → ₨2199 (In Stock)
- **Butterfly**: ₨2899 → ₨2199 (In Stock)
- **Chillout**: ₨2899 → ₨2199 (In Stock)
- **Goku**: ₨2899 → ₨2199 (In Stock)
- **Gym**: ₨2899 → ₨2199 (In Stock)
- **Sukuna**: ₨2899 → ₨2199 (Out of Stock - for testing)

## Business Logic

### Discount System
- **Threshold**: Orders over ₨10,000
- **Discount**: 10% off total price
- **Application**: Automatic during cart calculation

### Cart Management
- **Duplicate Prevention**: Adding existing products increases quantity
- **Stock Validation**: Prevents adding out-of-stock items
- **Price Consistency**: All prices formatted to 2 decimal places

### Guest User System
- **Temporary ID**: Uses `guest_user` for cart operations
- **Future Compatibility**: Easily replaceable with authenticated user IDs
- **Frontend Integration**: Can be stored in localStorage

## Testing with Postman

### Import Collection
1. Import `MiniEcommerceCartAPI.postman_collection.json`
2. Import `MiniEcommerceCartAPI.postman_environment.json`
3. Set environment variables:
   - `baseUrl`: http://localhost:5000
   - `userId`: guest_user

### Test Scenarios
1. **Health Check**: Verify API is running
2. **Product Fetching**: Get all products, verify Sukuna is out of stock
3. **Cart Operations**: Add items, test duplicate handling, update quantities
4. **Stock Validation**: Try adding out-of-stock items (should fail)
5. **Discount Testing**: Add 5+ items to trigger 10% discount
6. **Checkout Validation**: Test valid/invalid form submissions

### Key Tests
- ✅ Price formatting (2199.00)
- ✅ Out-of-stock handling
- ✅ Duplicate item prevention
- ✅ Discount application
- ✅ Form validation
- ✅ Cart persistence

## Image Handling

### Current Implementation
- **Format**: Base64 encoded strings
- **Storage**: MongoDB documents
- **Placeholder**: 1x1 pixel JPEG for seeded data

### Converting Real Images
```javascript
const fs = require('fs');

function imageToBase64(imagePath) {
  const imageBuffer = fs.readFileSync(imagePath);
  const mimeType = 'image/jpeg'; // or 'image/png'
  return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
}

// Example usage
const bloddyImage = imageToBase64('./assets/Bloody/Bloody.jpg');
```

## Future Enhancements

### User Authentication
- Replace `guest_user` with authenticated user IDs
- Implement JWT-based authentication
- User registration and login endpoints

### Admin Panel
- Product management interface
- Order management
- Analytics dashboard

### Frontend Integration
- React.js frontend implementation
- State management (useReducer/Context API)
- Cart persistence in localStorage

### Scalability Considerations
- Image storage optimization (CDN/cloud storage)
- Database indexing for better performance
- Caching layer for frequently accessed data

## Error Handling

The API implements comprehensive error handling:
- **Input Validation**: Required fields, data types
- **Business Logic**: Stock availability, cart constraints
- **Database Errors**: Connection issues, query failures
- **HTTP Status Codes**: Proper response codes for all scenarios

## Dependencies

```json
{
  "express": "^4.18.2",
  "mongoose": "^7.5.0",
  "dotenv": "^16.3.1",
  "cors": "^2.8.5",
  "multer": "^1.4.5"
}
```

## Scripts

- `npm start`: Start production server
- `npm run dev`: Start development server with nodemon
- `npm run seed`: Populate database with sample data

## Contributing

1. Fork the repository
2. Create feature branch
3. Make changes with tests
4. Submit pull request

## License

MIT License - see LICENSE file for details
