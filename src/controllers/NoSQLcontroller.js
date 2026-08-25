const Product = require('../models/mongoProduct');
const AppError = require('../utils/AppError');
const catchAsync = require('../utils/catchAsync');

exports.createProduct = catchAsync(async (req, res, next) => {
  const { name, price, category, inStock } = req.body;

  if (typeof name !== 'string' || !name.trim() || typeof price !== 'number' || Number.isNaN(price)) {
    return next(new AppError('name (string) and price (number) are required.', 400));
  }

  const product = await Product.create({ name, price, category, inStock });
  res.status(201).json({ status: 'success', data: { product } });
});

exports.getAllProducts = catchAsync(async (req, res) => {
  const products = await Product.find();
  res.status(200).json({ status: 'success', results: products.length, data: { products } });
});

exports.getProduct = catchAsync(async (req, res, next) => {
  const product = await Product.findById(req.params.id);
  if (!product) return next(new AppError('No product found with that ID.', 404));
  res.status(200).json({ status: 'success', data: { product } });
});

exports.updateProduct = catchAsync(async (req, res, next) => {
  const { name, price, category, inStock } = req.body;

  const product = await Product.findByIdAndUpdate(
    req.params.id,
    { name, price, category, inStock },
    { returnDocument: 'after', runValidators: true, omitUndefined: true },
  );

  if (!product) return next(new AppError('No product found with that ID.', 404));
  res.status(200).json({ status: 'success', data: { product } });
});

exports.deleteProduct = catchAsync(async (req, res, next) => {
  const product = await Product.findByIdAndDelete(req.params.id);
  if (!product) return next(new AppError('No product found with that ID.', 404));
  res.status(204).end();
});
