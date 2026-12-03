const adminModel = require("../models/adminModel");
const { handleDbError } = require("../utils/dbErrors");

const getSaleOrderSummary = async (req, res) => {
  try {
    const rows = await adminModel.getSaleOrderSummary(req.query);
    res.json({ success: true, data: rows });
  } catch (err) {
    handleDbError(err, res);
  }
};

module.exports = { getSaleOrderSummary };
