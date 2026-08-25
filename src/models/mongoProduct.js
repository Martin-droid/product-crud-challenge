const mongoose = require('mongoose');

const productSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'A product must have a name'],
    trim: true,
  },
  price: {
    type: Number,
    required: [true, 'A product must have a price'],
    min: [0, 'Price cannot be negative'],
  },
  category: {
    type: String,
    trim: true,
    default: null,
  },
  inStock: {
    type: Boolean,
    default: true,
  },
});

module.exports = mongoose.model('Product', productSchema);
