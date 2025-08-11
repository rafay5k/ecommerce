require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');

// Placeholder base64 string (1x1 pixel JPEG)
const PLACEHOLDER_BASE64 = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/8A8A';

// Product data
const products = [
  {
    name: 'Bloody Style Shirt',
    price: 1200,
    actualPrice: 1200,
    discountedPrice: 1020,
    discountPercentage: 15,
    imageUrl: '/assets/Bloody/Bloody.jpg',
    altImageUrl: '/assets/Bloody/Bloody_alt.jpg',
    images: ['/assets/Bloody/Bloody.jpg', '/assets/Bloody/Bloody_alt.jpg'],
    category: 'shirts',
    sizes: ['S', 'M', 'L'],
    description: 'Stylish bloody design shirt',
    stock: 25,
    inStock: true,
    isNewArrival: true,
    isPopular: true
  },
  {
    name: 'Butterfly Design Tee',
    price: 1500,
    actualPrice: 1500,
    discountedPrice: 1200,
    discountPercentage: 20,
    imageUrl: '/assets/Butterfly/butterfly.jpg',
    altImageUrl: '/assets/Butterfly/butterfly_alt.jpg',
    images: ['/assets/Butterfly/butterfly.jpg', '/assets/Butterfly/butterfly_alt.jpg'],
    category: 'shirts',
    sizes: ['S', 'M', 'L'],
    description: 'Beautiful butterfly design t-shirt',
    stock: 30,
    inStock: true,
    isNewArrival: true,
    isPopular: true
  },
  {
    name: 'Chillout Casual Wear',
    price: 1800,
    actualPrice: 1800,
    discountedPrice: 1620,
    discountPercentage: 10,
    imageUrl: '/assets/Chillout/Chillout.jpg',
    altImageUrl: '/assets/Chillout/Chillout_alt.jpg',
    images: ['/assets/Chillout/Chillout.jpg', '/assets/Chillout/Chillout_alt.jpg'],
    category: 'casual',
    sizes: ['S', 'M', 'L'],
    description: 'Comfortable chillout style clothing',
    stock: 20,
    inStock: true,
    isNewArrival: false,
    isPopular: false
  },
  {
    name: 'Goku Anime Shirt',
    price: 2000,
    actualPrice: 2000,
    discountedPrice: 1500,
    discountPercentage: 25,
    imageUrl: '/assets/Goku/Goku.jpg',
    altImageUrl: '/assets/Goku/Goku_alt.jpg',
    images: ['/assets/Goku/Goku.jpg', '/assets/Goku/Goku_alt.jpg'],
    category: 'anime',
    sizes: ['S', 'M', 'L'],
    description: 'Dragon Ball Goku themed shirt',
    stock: 15,
    inStock: true,
    isNewArrival: true,
    isPopular: true
  },
  {
    name: 'Gym Workout Gear',
    price: 1600,
    actualPrice: 1600,
    discountedPrice: 1408,
    discountPercentage: 12,
    imageUrl: '/assets/Gym/Gym.jpg',
    altImageUrl: '/assets/Gym/Gym_alt.jpg',
    images: ['/assets/Gym/Gym.jpg', '/assets/Gym/Gym_alt.jpg'],
    category: 'fitness',
    sizes: ['S', 'M', 'L'],
    description: 'Premium gym workout clothing',
    stock: 40,
    inStock: true,
    isNewArrival: true,
    isPopular: true
  },
  {
    name: 'Sukuna Anime Collection',
    price: 2200,
    actualPrice: 2200,
    discountedPrice: 1804,
    discountPercentage: 18,
    imageUrl: '/assets/Sukuna/Sukuna.jpg',
    altImageUrl: '/assets/Sukuna/Sukuna_alt.jpg',
    images: ['/assets/Sukuna/Sukuna.jpg', '/assets/Sukuna/Sukuna_alt.jpg'],
    category: 'anime',
    sizes: ['S', 'M', 'L'],
    description: 'Jujutsu Kaisen Sukuna themed apparel',
    stock: 18,
    inStock: true,
    isNewArrival: true,
    isPopular: true
  }
];

const seedProducts = async () => {
  try {
    // Connect to MongoDB
    await mongoose.connect(process.env.MONGO_URI);
    console.log('MongoDB Connected for seeding...');

    // Clear existing products
    await Product.deleteMany({});
    console.log('Cleared existing products');

    // Insert new products
    const insertedProducts = await Product.insertMany(products);
    console.log(`Successfully inserted ${insertedProducts.length} products:`);
    
    insertedProducts.forEach(product => {
      console.log(`- ${product.name} (${product.inStock ? 'In Stock' : 'Out of Stock'})`);
    });

    console.log('\n📝 Note: Replace placeholder base64 strings with actual images using:');
    console.log('const fs = require("fs");');
    console.log('const base64 = fs.readFileSync("path/to/image.jpg").toString("base64");');
    console.log('const dataUri = `data:image/jpeg;base64,${base64}`;');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding products:', error);
    process.exit(1);
  }
};

// Run the seeding function
seedProducts();

// Instructions for converting actual images to base64:
/*
To replace placeholder images with actual base64 strings:

1. Install fs module (already available in Node.js)
2. Use this code to convert images:

const fs = require('fs');
const path = require('path');

// Convert image to base64
function imageToBase64(imagePath) {
  const imageBuffer = fs.readFileSync(imagePath);
  const imageExtension = path.extname(imagePath).toLowerCase();
  const mimeType = imageExtension === '.png' ? 'image/png' : 'image/jpeg';
  return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
}

// Example usage:
const bloddyBase64 = imageToBase64('./assets/Bloody/Bloody.jpg');
const bloddyAltBase64 = imageToBase64('./assets/Bloody/Bloody_alt.jpg');

3. Replace the PLACEHOLDER_BASE64 strings in the products array above
4. Re-run the seeding script: npm run seed
*/
