const commentModel = require("../models/commentModel");
const reviewModel = require("../models/reviewModel");

const createComment = async (req, res) => {
  try {
    const { review_id, comment_text } = req.body;
    if (!review_id || !comment_text || !comment_text.trim()) {
      return res.status(400).json({ success: false, message: "Review ID and comment text are required." });
    }
    const review = await reviewModel.getReviewById(review_id);
    if (!review) {
      return res.status(404).json({ success: false, message: "Review not found." });
    }
    const comment = await commentModel.createComment(review_id, req.user.id, comment_text.trim());
    res.status(201).json({ success: true, message: "Comment created.", comment });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error." });
  }
};

const deleteComment = async (req, res) => {
  try {
    const { id } = req.body;
    if (!id) {
      return res.status(400).json({ success: false, message: "Comment ID is required." });
    }
    const existing = await commentModel.getCommentById(id);
    if (!existing) {
      return res.status(404).json({ success: false, message: "Comment not found." });
    }
    if (req.user.role !== 1 && req.user.id !== existing.member_id) {
      return res.status(403).json({ success: false, message: "You can only delete your own comment." });
    }
    await commentModel.deleteComment(id);
    res.json({ success: true, message: "Comment deleted." });
  } catch (err) {
    console.error(err);
    res.status(500).json({ success: false, message: "Server error." });
  }
};

module.exports = { createComment, deleteComment };
