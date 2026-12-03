const { query } = require("../config/database");

// All business rules and validation live in the database functions.
const createReview = async (memberId, productId, rating, reviewText) => {
  const result = await query("SELECT * FROM public.create_review($1, $2, $3, $4)", [
    memberId, productId, rating, reviewText,
  ]);
  return result.rows[0];
};

const updateReview = async (memberId, reviewId, rating, reviewText) => {
  const result = await query("SELECT * FROM public.update_review($1, $2, $3, $4)", [
    memberId, reviewId, rating, reviewText,
  ]);
  return result.rows[0];
};

const deleteReview = async (memberId, reviewId) => {
  const result = await query("SELECT public.delete_review($1, $2) AS deleted_comments", [
    memberId, reviewId,
  ]);
  return result.rows[0].deletedComments;
};

// get_reviews(member, product): pass null to leave a filter off.
const getReviews = async (memberId, productId) => {
  const result = await query("SELECT * FROM public.get_reviews($1, $2)", [memberId, productId]);
  return result.rows;
};

module.exports = { createReview, updateReview, deleteReview, getReviews };
