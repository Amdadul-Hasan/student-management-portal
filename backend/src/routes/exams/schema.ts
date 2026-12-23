import Joi from 'joi';

export const bodySchema = Joi.object({
  title: Joi.string().required().messages({
    'any.required': 'title is required',
    'string.base': 'title is required',
    'string.empty': 'title is required',
  }),
  questions: Joi.array().min(1).required().items(
    Joi.object({
      type: Joi.string().valid('single', 'multiple').default('single').messages({
        'string.base': '"type" must be "single" or "multiple"',
        'string.empty': '"type" must be "single" or "multiple"',
        'any.only': '"type" must be "single" or "multiple"',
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
      answer: Joi.when('type', {
        is: 'single',
        then: Joi.number().integer().min(0).less(Joi.ref('options.length')).required().messages({
          'any.required': '"answer" must be a valid option index',
          'number.base': '"answer" must be a valid option index',
          'number.integer': '"answer" must be a valid option index',
          'number.min': '"answer" must be a valid option index',
          'number.less': '"answer" must be a valid option index',
        }),
        otherwise: Joi.forbidden(),
      }),
      answers: Joi.when('type', {
        is: 'multiple',
        then: Joi.array().min(1).unique().items(
          Joi.number().integer().min(0).messages({
            'number.base': '"answers" must contain unique valid option indexes',
            'number.integer': '"answers" must contain unique valid option indexes',
            'number.min': '"answers" must contain unique valid option indexes',
          }),
        ).required().messages({
          'any.required': '"answers" must contain at least one valid option index',
          'array.base': '"answers" must contain at least one valid option index',
          'array.min': '"answers" must contain at least one valid option index',
          'array.unique': '"answers" must contain unique option indexes',
        }),
        otherwise: Joi.forbidden(),
      }),
      marks: Joi.number().greater(0).required().messages({
        'any.required': '"marks" must be a positive number',
        'number.base': '"marks" must be a positive number',
        'number.greater': '"marks" must be a positive number',
      }),
    }).custom((question, helpers) => {
      if (question.type === 'multiple' && question.answers.some((answer: number) => answer >= question.options.length)) {
        return helpers.message({ custom: '"answers" must contain unique valid option indexes' });
      }

      return question;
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
