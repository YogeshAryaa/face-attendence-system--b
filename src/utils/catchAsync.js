// Wraps async route handlers so rejected promises hit the error middleware.
export default (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);
