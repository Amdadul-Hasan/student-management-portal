import Joi from 'joi';

export const bodySchema = Joi.object({
  title: Joi.string().required().messages({
    'any.required': 'title is required',
    'string.base': 'title is required',
    'string.empty': 'title is required',
  }),
  questions: Joi.array().min(1).required().items(
    Joi.object({
      type: Joi.string().valid('single').messages({
        'string.base': '"type" must be "single"',
        'string.empty': '"type" must be "single"',
        'any.only': '"type" must be "single"',
      }),
      // non-empty once trimmed; pattern (not .trim()) so the stored text stays as sent
      question: Joi.string().pattern(/\S/).required().messages({
        'any.required': '"question" must be a non-empty string',
        'string.base': '"question" must be a non-empty string',
        'string.empty': '"question" must be a non-empty string',
        'string.pattern.base': '"question" must be a non-empty string',
      }),
      options: Joi.array().min(2).required().items(Joi.string().allow('')).messages({
        'any.required': '"options" must be an array of at least 2 strings',
        'array.base': '"options" must be an array of at least 2 strings',
        'array.min': '"options" must be an array of at least 2 strings',
        'string.base': '"options" must be an array of at least 2 strings',
      }),
      // a valid index into this question's own options
      answer: Joi.number().integer().min(0).less(Joi.ref('options.length')).required().messages({
        'any.required': '"answer" must be a valid option index',
        'number.base': '"answer" must be a valid option index',
        'number.integer': '"answer" must be a valid option index',
        'number.min': '"answer" must be a valid option index',
        'number.less': '"answer" must be a valid option index',
      }),
      marks: Joi.number().greater(0).required().messages({
        'any.required': '"marks" must be a positive number',
        'number.base': '"marks" must be a positive number',
        'number.greater': '"marks" must be a positive number',
      }),
    }).unknown(true),
  ).messages({
    'any.required': 'questions must be a non-empty array',
    'array.base': 'questions must be a non-empty array',
    'array.min': 'questions must be a non-empty array',
  }),
  // isoDate, not Joi.date(): convert: false makes Joi.date() reject every string
  starts_at: Joi.string().isoDate().required().messages({
    'any.required': 'starts_at must be an ISO 8601 date-time',
    'string.base': 'starts_at must be an ISO 8601 date-time',
    'string.empty': 'starts_at must be an ISO 8601 date-time',
    'string.isoDate': 'starts_at must be an ISO 8601 date-time',
  }),
  ends_at: Joi.string().isoDate().required().messages({
    'any.required': 'ends_at must be an ISO 8601 date-time',
    'string.base': 'ends_at must be an ISO 8601 date-time',
    'string.empty': 'ends_at must be an ISO 8601 date-time',
    'string.isoDate': 'ends_at must be an ISO 8601 date-time',
  }),
  story: Joi.string().allow('', null).messages({
    'string.base': 'story must be a string',
  }),
});

// Legacy exams have null window boundaries. Only updates may preserve them.
export const updateBodySchema = bodySchema.fork(['starts_at', 'ends_at'], (field) => field.allow(null));
