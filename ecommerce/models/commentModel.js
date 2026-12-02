const { query } = require("../config/database");

const getCommentById = async (id) => {
  const result = await query("SELECT * FROM public.comment WHERE id = $1", [id]);
  return result.rows[0];
};

const createComment = async (reviewId, memberId, commentText) => {
  const result = await query(
    `INSERT INTO public.comment (review_id, member_id, comment_text)
     VALUES ($1, $2, $3)
     RETURNING id, review_id, member_id, comment_text, created_at`,
    [reviewId, memberId, commentText]
  );
  return result.rows[0];
};

const deleteComment = async (id) => {
  const result = await query("DELETE FROM public.comment WHERE id = $1 RETURNING id", [id]);
  return result.rows[0];
};

module.exports = { getCommentById, createComment, deleteComment };
