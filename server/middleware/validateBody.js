const validateBody = (schema) => (req, _res, next) => {
  const result = schema.safeParse(req.body)
  if (!result.success) {
    const error = new Error('Validation failed')
    error.statusCode = 400
    error.details = result.error.issues.map(({ path, message }) => ({
      field: path.join('.'),
      message,
    }))
    return next(error)
  }

  req.body = result.data
  return next()
}

export default validateBody
