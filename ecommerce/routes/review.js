const express = require("express");
const router = express.Router();
const reviewController = require("../controllers/reviewController");
const { verifyToken } = require("../middleware/auth");

router.get("/retrieve/all/:productId", verifyToken, reviewController.getReviewsByProduct);
router.post("/create", verifyToken, reviewController.createReview);
router.put("/update", verifyToken, reviewController.updateReview);
router.delete("/delete", verifyToken, reviewController.deleteReview);

module.exports = router;
