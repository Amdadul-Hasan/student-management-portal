import Joi from 'joi';

export const materialFields = {
  category: Joi.string().trim().min(1).required(),
  title: Joi.string().trim().min(1).required(),
  url: Joi.string()
    .trim()
    .uri({ scheme: ['https'] })
    .max(2048)
    .custom((value: string, helpers) => {
      try {
        const parsed = new URL(value);
        return parsed.protocol === 'https:' && parsed.hostname ? value : helpers.error('string.uriCustomScheme');
      } catch {
        return helpers.error('string.uri');
      }
    })
    .required()
    .messages({
      'string.uriCustomScheme': 'url must start with https://',
      'string.uri': 'url must start with https://',
    }),
};
