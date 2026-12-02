const reviewModel = require("../models/reviewModel");
const productModel = require("../models/productModel");

const isValidRating = (rating) => Number.isInteger(Number(rating)) && rating >= 1 && rating <= 5;
const canModify = (user, review) => user.role === 1 || user.id === review.member_id;

const getReviewsByProduct = async (req, res) => {
  try {
    const { productId } = req.params;
    const reviews = await reviewModel.getReviewsByProduct(productId);
    res.json({ success: true, reviews });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error." });
  }
};

const createReview = async (req, res) => {
  try {
    const { product_id, rating, review_text } = req.body;
    if (!product_id || rating === undefined) {
      return res.status(400).json({ success: false, message: "Product and rating are required." });
    }
    if (!isValidRating(rating)) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5." });
    }
    const product = await productModel.getProductById(product_id);
    if (!product) {
      return res.status(404).json({ success: false, message: "Product not found." });
    }
    const review = await reviewModel.createReview(product_id, req.user.id, Number(rating), review_text || null);
    res.status(201).json({ success: true, message: "Review created.", review });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error." });
  }
};

const updateReview = async (req, res) => {
  try {
    const { id, rating, review_text } = req.body;
    if (!id || rating === undefined) {
      return res.status(400).json({ success: false, message: "Review ID and rating are required." });
    }
    if (!isValidRating(rating)) {
      return res.status(400).json({ success: false, message: "Rating must be between 1 and 5." });
    }
    const existing = await reviewModel.getReviewById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Review not found." });
    }
    if (!canModify(req.user, existing)) {
      return res.status(403).json({ success: false, message: "You can only edit your own review." });
    }
    const review = await reviewModel.updateReview(id, Number(rating), review_text || null);
    res.json({ success: true, message: "Review updated.", review });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error." });
  }
};

const deleteReview = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) {
      return res.status(400).json({ success: false, message: "Review ID is required." });
    }
    const existing = await reviewModel.getReviewById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Review not found." });
    }
    if (!canModify(req.user, existing)) {
      return res.status(403).json({ success: false, message: "You can only delete your own review." });
    }
    await reviewModel.deleteReview(id);
    res.json({ success: true, message: "Review and its comments deleted." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error." });
  }
};

module.exports = { getReviewsByProduct, createReview, updateReview, deleteReview };
