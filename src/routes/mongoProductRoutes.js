const express = require('express');
const controller = require('../controllers/NoSQLcontroller');

const router = express.Router();

router.route('/').post(controller.createProduct).get(controller.getAllProducts);
router
  .route('/:id')
  .get(controller.getProduct)
  .put(controller.updateProduct)
  .delete(controller.deleteProduct);

module.exports = router;
