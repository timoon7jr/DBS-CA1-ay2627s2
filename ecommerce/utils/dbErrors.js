// Maps the custom SQLSTATE codes raised by the database functions
// (see FunctionsAndProcedures.sql) to HTTP statuses. The message itself is
// written by the database, so the app only passes it on.
const STATUS_BY_CODE = {
  RV400: 400, // invalid input
  RV403: 403, // not allowed
  RV404: 404, // not found
  RV409: 409, // conflict
};

const handleDbError = (err, res) => {
  if (err.code === "22P02") {
    // e.g. a non-numeric id was sent where an integer is expected
    return res.status(400).json({ success: false, message: "Invalid input." });
  }
  const status = STATUS_BY_CODE[err.code];
  if (status) {
    return res.status(status).json({ success: false, message: err.message });
  }
  console.error(err);
  return res.status(500).json({ success: false, message: "Server error." });
};

module.exports = { handleDbError };
