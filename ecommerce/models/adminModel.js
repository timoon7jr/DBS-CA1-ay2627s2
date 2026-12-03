const { query } = require("../config/database");

// Filtering, sorting, joining and aggregation are all done by the
// get_sale_order_summary() database function.
const getSaleOrderSummary = async (f) => {
  const result = await query(
    "SELECT * FROM public.get_sale_order_summary($1, $2, $3, $4, $5, $6, $7, $8)",
    [
      f.startDate || null,
      f.endDate || null,
      f.productType || null,
      f.gender || null,
      f.status || null,
      f.ageGroup || null,
      f.sortBy || null,
      f.groupBy || null,
    ]
  );
  return result.rows;
};

module.exports = { getSaleOrderSummary };
