const validate = (schema, source) => (req, _res, next) => {
  const result = schema.safeParse(req[source])
  if (!result.success) {
    const error = new Error('Validation failed')
    error.statusCode = 400
    error.details = result.error.issues.map(({ path, message }) => ({
      field: path.join('.'),
      message,
    }))
    return next(error)
  }

  if (source === 'query') {
    req.validatedQuery = result.data
  } else {
    req[source] = result.data
  }
  return next()
}

const validateBody = (schema) => validate(schema, 'body')
const validateQuery = (schema) => validate(schema, 'query')
const validateParams = (schema) => validate(schema, 'params')

export { validateParams, validateQuery }
export default validateBody
