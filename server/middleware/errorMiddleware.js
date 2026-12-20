const notFound = (_req, res, next) => {
  const error = new Error('Not found')
  error.statusCode = 404
  next(error)
}

const errorHandler = (error, _req, res, _next) => {
  const statusCode =
    error.statusCode ||
    (error.type === 'entity.too.large'
      ? 413
      : error.code === 11000
        ? 409
        : error.name === 'ValidationError'
          ? 400
          : res.statusCode >= 400
            ? res.statusCode
            : 500)

  const message =
    statusCode === 413
      ? 'Request body too large'
      : statusCode >= 500
        ? 'Internal server error'
        : error.message

  if (statusCode >= 500) {
    console.error('Unhandled server error:', error.name)
  }

  res.status(statusCode).json({
    message,
    ...(statusCode < 500 && error.details && {
      details: error.details,
    }),
  })
}

export { notFound, errorHandler }