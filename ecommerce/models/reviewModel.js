const { query } = require("../config/database");

const getReviewsByProduct = async (productId) => {
  const reviews = await query(
    `SELECT r.id, r.product_id, r.member_id, r.rating, r.review_text, r.updated_at,
            m.username AS member_username
     FROM public.review r
     JOIN public.member m ON r.member_id = m.id
     WHERE r.product_id = $1
     ORDER BY r.updated_at DESC`,
    [productId]
  );
  const comments = await query(
    `SELECT c.id, c.review_id, c.member_id, c.comment_text, c.created_at,
            m.username AS member_username
     FROM public.comment c
     JOIN public.member m ON c.member_id = m.id
     JOIN public.review r ON c.review_id = r.id
     WHERE r.product_id = $1
     ORDER BY c.created_at ASC`,
    [productId]
  );
  return reviews.rows.map((review) => ({
    ...review,
    comments: comments.rows.filter((c) => c.review_id === review.id),
  }));
};

const getReviewById = async (id) => {
  const result = await query("SELECT * FROM public.review WHERE id = $1", [id]);
  return result.rows[0];
};

const createReview = async (productId, memberId, rating, reviewText) => {
  const result = await query(
    `INSERT INTO public.review (product_id, member_id, rating, review_text)
     VALUES ($1, $2, $3, $4)
     RETURNING id, product_id, member_id, rating, review_text, updated_at`,
    [productId, memberId, rating, reviewText]
  );
  return result.rows[0];
};

const updateReview = async (id, rating, reviewText) => {
  const result = await query(
    `UPDATE public.review
     SET rating = $2, review_text = $3, updated_at = NOW()
     WHERE id = $1
     RETURNING id, product_id, member_id, rating, review_text, updated_at`,
    [id, rating, reviewText]
  );
  return result.rows[0];
};

// Deletes the review's comments first, then the review itself.
const deleteReview = async (id) => {
  await query("DELETE FROM public.comment WHERE review_id = $1", [id]);
  const result = await query("DELETE FROM public.review WHERE id = $1 RETURNING id", [id]);
  return result.rows[0];
};

module.exports = {
  getReviewsByProduct,
  getReviewById,
  createReview,
  updateReview,
  deleteReview,
};
