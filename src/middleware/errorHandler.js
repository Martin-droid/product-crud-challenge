const AppError = require('../utils/AppError');

function handleCastErrorDB(err) {
  return new AppError(`Invalid ${err.path}: ${err.value}.`, 400);
}

function handleValidationErrorDB(err) {
  const messages = Object.values(err.errors).map((el) => el.message);
  return new AppError(`Invalid input data. ${messages.join('. ')}`, 400);
}

module.exports = function globalErrorHandler(err, req, res, next) { // eslint-disable-line no-unused-vars
  let error = err;
  error.statusCode = error.statusCode || 500;
  error.status = error.status || 'error';

  if (error.name === 'CastError') error = handleCastErrorDB(error);
  if (error.name === 'ValidationError') error = handleValidationErrorDB(error);

  if (error.isOperational) {
    return res.status(error.statusCode).json({ status: error.status, message: error.message });
  }

  console.error('UNEXPECTED ERROR:', err);
  return res.status(500).json({ status: 'error', message: 'Something went wrong.' });
};
