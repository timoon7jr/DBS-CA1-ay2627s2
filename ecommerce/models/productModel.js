const { query } = require("../config/database");

const getAllProducts = async () => {
  const result = await query("SELECT * FROM public.product ORDER BY id");
  return result.rows;
};

const getProductById = async (id) => {
  const result = await query("SELECT * FROM public.product WHERE id = $1", [id]);
  return result.rows[0];
};

// Reviews come from get_reviews() and their threaded comments from get_comments();
// each review gets a flat, display-ordered `comments` array (see `depth`).
const getProductWithReviews = async (id) => {
  const product = await query("SELECT * FROM public.product WHERE id = $1", [id]);
  if (!product.rows[0]) return { product: undefined, reviews: [] };
  const reviews = await query("SELECT * FROM public.get_reviews(NULL, $1)", [id]);
  const comments = await query("SELECT * FROM public.get_comments(NULL, $1)", [id]);
  return {
    product: product.rows[0],
    reviews: reviews.rows.map((review) => ({
      ...review,
      comments: comments.rows.filter((c) => c.reviewId === review.id),
    })),
  };
};

module.exports = { getAllProducts, getProductById, getProductWithReviews };