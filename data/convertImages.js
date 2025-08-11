const fs = require('fs');
const path = require('path');

/**
 * Helper script to convert actual images to base64 format for seeding
 * Run this script to replace placeholder images with real ones
 */

// Base path to assets folder
const assetsPath = './assets';

// Product image mapping
const productImages = {
  'Bloddy': ['Bloody.jpg', 'Bloody_alt.jpg'],
  'Butterfly': ['Butterfly.jpg', 'Butterfly_alt.jpg'],
  'Chillout': ['Chillout.jpg', 'Chillout_alt.jpg'],
  'Goku': ['Goku.jpg', 'Goku_alt.jpg'],
  'Gym': ['Gym.jpg', 'Gym_alt.jpg'],
  'Sukuna': ['Sukuna.jpg', 'Sukuna_alt.jpg']
};

/**
 * Convert image file to base64 data URI
 * @param {string} imagePath - Path to the image file
 * @returns {string} Base64 data URI
 */
function imageToBase64(imagePath) {
  try {
    if (!fs.existsSync(imagePath)) {
      console.warn(`⚠️  Image not found: ${imagePath}`);
      return null;
    }

    const imageBuffer = fs.readFileSync(imagePath);
    const imageExtension = path.extname(imagePath).toLowerCase();
    
    // Determine MIME type
    let mimeType = 'image/jpeg';
    if (imageExtension === '.png') {
      mimeType = 'image/png';
    } else if (imageExtension === '.gif') {
      mimeType = 'image/gif';
    } else if (imageExtension === '.webp') {
      mimeType = 'image/webp';
    }

    return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
  } catch (error) {
    console.error(`❌ Error converting ${imagePath}:`, error.message);
    return null;
  }
}

/**
 * Generate base64 images for all products
 * @returns {object} Object with product names as keys and base64 arrays as values
 */
function generateBase64Images() {
  const base64Images = {};

  console.log('🔄 Converting images to base64...\n');

  Object.entries(productImages).forEach(([productName, imageFiles]) => {
    console.log(`📸 Processing ${productName}:`);
    base64Images[productName] = [];

    imageFiles.forEach(imageFile => {
      const imagePath = path.join(assetsPath, productName, imageFile);
      const base64 = imageToBase64(imagePath);
      
      if (base64) {
        base64Images[productName].push(base64);
        console.log(`   ✅ ${imageFile} converted successfully`);
      } else {
        // Use placeholder if image not found
        const placeholder = 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/8A8A';
        base64Images[productName].push(placeholder);
        console.log(`   ⚠️  ${imageFile} not found, using placeholder`);
      }
    });

    console.log('');
  });

  return base64Images;
}

/**
 * Generate updated seed data with actual images
 */
function generateSeedData() {
  const base64Images = generateBase64Images();
  
  const products = [
    {
      name: 'Bloddy',
      actualPrice: 2899,
      discountedPrice: 2199,
      images: base64Images['Bloddy'] || [],
      inStock: true
    },
    {
      name: 'Butterfly',
      actualPrice: 2899,
      discountedPrice: 2199,
      images: base64Images['Butterfly'] || [],
      inStock: true
    },
    {
      name: 'Chillout',
      actualPrice: 2899,
      discountedPrice: 2199,
      images: base64Images['Chillout'] || [],
      inStock: true
    },
    {
      name: 'Goku',
      actualPrice: 2899,
      discountedPrice: 2199,
      images: base64Images['Goku'] || [],
      inStock: true
    },
    {
      name: 'Gym',
      actualPrice: 2899,
      discountedPrice: 2199,
      images: base64Images['Gym'] || [],
      inStock: true
    },
    {
      name: 'Sukuna',
      actualPrice: 2899,
      discountedPrice: 2199,
      images: base64Images['Sukuna'] || [],
      inStock: false // Out of stock for testing
    }
  ];

  // Write updated seed data to file
  const seedDataPath = './data/seedProductsWithImages.js';
  const seedFileContent = `require('dotenv').config();
const mongoose = require('mongoose');
const Product = require('../models/Product');

// Generated product data with actual base64 images
const products = ${JSON.stringify(products, null, 2)};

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
    console.log(\`Successfully inserted \${insertedProducts.length} products:\`);
    
    insertedProducts.forEach(product => {
      console.log(\`- \${product.name} (\${product.inStock ? 'In Stock' : 'Out of Stock'})\`);
    });

    process.exit(0);
  } catch (error) {
    console.error('Error seeding products:', error);
    process.exit(1);
  }
};

// Run the seeding function
seedProducts();
`;

  fs.writeFileSync(seedDataPath, seedFileContent);
  console.log(`📁 Generated seed file: ${seedDataPath}`);
  console.log('🚀 Run with: node data/seedProductsWithImages.js\n');

  return products;
}

/**
 * Main execution
 */
if (require.main === module) {
  console.log('🎨 Mini E-commerce Cart - Image Converter\n');
  console.log('This script converts your actual product images to base64 format.\n');

  // Check if assets directory exists
  if (!fs.existsSync(assetsPath)) {
    console.error(`❌ Assets directory not found: ${assetsPath}`);
    console.log('Make sure you have the assets folder with product images.');
    process.exit(1);
  }

  try {
    const seedData = generateSeedData();
    console.log('✅ Image conversion completed successfully!');
    console.log('📄 Check the generated seedProductsWithImages.js file.');
  } catch (error) {
    console.error('❌ Error during image conversion:', error);
    process.exit(1);
  }
}

module.exports = {
  imageToBase64,
  generateBase64Images,
  generateSeedData
};
