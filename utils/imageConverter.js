const fs = require('fs');
const path = require('path');

/**
 * Dynamic Image Converter - Works for both existing and new products
 * No hardcoded mappings needed!
 */
class ImageConverter {
  
  /**
   * Convert uploaded files (from admin panel) to base64
   * @param {Array} files - Multer file objects
   * @returns {Array} Array of base64 strings
   */
  static convertUploadedFiles(files) {
    if (!files || files.length === 0) {
      return [];
    }

    return files.map(file => {
      try {
        // For uploaded files, buffer is already available
        const base64 = file.buffer.toString('base64');
        const mimeType = file.mimetype || 'image/jpeg';
        
        return `data:${mimeType};base64,${base64}`;
      } catch (error) {
        console.error('Error converting uploaded file:', error);
        return null;
      }
    }).filter(Boolean); // Remove null values
  }

  /**
   * Convert file path to base64 (for existing assets)
   * @param {string} filePath - Path to image file
   * @returns {string|null} Base64 string or null
   */
  static convertFileToBase64(filePath) {
    try {
      if (!fs.existsSync(filePath)) {
        console.warn(`Image not found: ${filePath}`);
        return null;
      }

      const imageBuffer = fs.readFileSync(filePath);
      const imageExtension = path.extname(filePath).toLowerCase();
      
      let mimeType = 'image/jpeg';
      if (imageExtension === '.png') mimeType = 'image/png';
      else if (imageExtension === '.gif') mimeType = 'image/gif';
      else if (imageExtension === '.webp') mimeType = 'image/webp';

      return `data:${mimeType};base64,${imageBuffer.toString('base64')}`;
    } catch (error) {
      console.error(`Error converting file ${filePath}:`, error);
      return null;
    }
  }

  /**
   * Auto-discover and convert images from assets folder
   * @param {string} productName - Name of the product
   * @param {string} assetsPath - Base assets path
   * @returns {Array} Array of base64 strings
   */
  static autoConvertFromAssets(productName, assetsPath = './assets') {
    const images = [];
    const foundFiles = new Set(); // Track already found files
    
    // Common folder name variations
    const folderVariations = [
      productName,
      productName.toLowerCase(),
      productName.charAt(0).toUpperCase() + productName.slice(1),
      productName === 'Bloddy' ? 'Bloody' : productName // Handle special cases
    ];

    // Try each folder variation
    for (const folderName of folderVariations) {
      const folderPath = path.join(assetsPath, folderName);
      
      if (fs.existsSync(folderPath)) {
        console.log(`📁 Found folder: ${folderName}`);
        
        // Scan for any jpg/png files in the folder
        try {
          const files = fs.readdirSync(folderPath);
          for (const file of files) {
            if (/\.(jpg|jpeg|png|gif|webp)$/i.test(file) && !foundFiles.has(file.toLowerCase())) {
              
              const imagePath = path.join(folderPath, file);
              const base64 = this.convertFileToBase64(imagePath);
              
              if (base64) {
                images.push(base64);
                foundFiles.add(file.toLowerCase());
                console.log(`   ✅ Converted: ${file} (${(base64.length / 1024).toFixed(1)}KB)`);
              }
            }
          }
        } catch (error) {
          console.warn(`Could not read folder ${folderPath}:`, error.message);
        }
        
        break; // Stop after finding the first valid folder
      }
    }

    return images.slice(0, 2); // Limit to 2 images max
  }

  /**
   * Get placeholder image
   * @returns {string} Base64 placeholder image
   */
  static getPlaceholder() {
    return 'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEAYABgAAD/2wBDAAEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/2wBDAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQH/wAARCAABAAEDASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAv/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAX/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwA/8A8A';
  }
}

module.exports = ImageConverter;
