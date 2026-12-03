const reviewModel = require("../models/reviewModel");
const { handleDbError } = require("../utils/dbErrors");

// The member always comes from the verified token, never from the request body.
const createReview = async (req, res) => {
  try {
    const { product_id, rating, review_text } = req.body;
    const review = await reviewModel.createReview(req.user.id, product_id ?? null, rating ?? null, review_text ?? null);
    res.status(201).json({ success: true, message: "Review created.", review });
  } catch (err) {
    handleDbError(err, res);
  }
};

const updateReview = async (req, res) => {
  try {
    const { id, rating, review_text } = req.body;
    const review = await reviewModel.updateReview(req.user.id, id ?? null, rating ?? null, review_text ?? null);
    res.json({ success: true, message: "Review updated.", review });
  } catch (err) {
    handleDbError(err, res);
  }
};

const deleteReview = async (req, res) => {
  try {
    const deletedComments = await reviewModel.deleteReview(req.user.id, req.body.id ?? null);
    res.json({
      success: true,
      message: `Review deleted along with ${deletedComments} comment(s).`,
    });
  } catch (err) {
    handleDbError(err, res);
  }
};

// All reviews written by the logged-in member.
const getMyReviews = async (req, res) => {
  try {
    const reviews = await reviewModel.getReviews(req.user.id, null);
    res.json({ success: true, reviews });
  } catch (err) {
    handleDbError(err, res);
  }
};

module.exports = { createReview, updateReview, deleteReview, getMyReviews };
