const commentModel = require("../models/commentModel");
const { handleDbError } = require("../utils/dbErrors");

const createComment = async (req, res) => {
  try {
    const { review_id, parent_comment_id, comment_text } = req.body;
    const comment = await commentModel.createComment(
      req.user.id,
      review_id ?? null,
      parent_comment_id ?? null,
      comment_text ?? null
    );
    res.status(201).json({ success: true, message: "Comment posted.", comment });
  } catch (err) {
    handleDbError(err, res);
  }
};

const getComments = async (req, res) => {
  try {
    const comments = await commentModel.getComments(req.params.reviewId, null);
    res.json({ success: true, comments });
  } catch (err) {
    handleDbError(err, res);
  }
};

const deleteComment = async (req, res) => {
  try {
    const removed = await commentModel.deleteComment(req.user.id, req.body.id ?? null);
    res.json({
      success: true,
      message: removed > 1 ? `Comment and ${removed - 1} repl${removed === 2 ? "y" : "ies"} deleted.` : "Comment deleted.",
    });
  } catch (err) {
    handleDbError(err, res);
  }
};

module.exports = { createComment, getComments, deleteComment };
