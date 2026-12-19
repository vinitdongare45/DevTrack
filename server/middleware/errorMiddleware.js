const notFound = (_req, res, next) => {
  const error = new Error('Not found')
  res.status(404)
  next(error)
}

const errorHandler = (error, _req, res, _next) => {
  const statusCode = res.statusCode >= 400 ? res.statusCode : 500
  res.status(statusCode).json({
    message: error.message,
    ...(process.env.NODE_ENV === 'development' && { stack: error.stack }),
  })
}

export { notFound, errorHandler }
