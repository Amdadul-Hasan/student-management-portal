import Joi from 'joi';

const assignmentFields = {
  title: Joi.string().pattern(/\S/).required().messages({
    'any.required': 'title is required',
    'string.base': 'title must be a non-empty string',
    'string.empty': 'title must be a non-empty string',
    'string.pattern.base': 'title must be a non-empty string',
  }),
  description: Joi.string().allow('').messages({
    'string.base': 'description must be a string',
  }),
  due_at: Joi.string().isoDate().required().messages({
    'any.required': 'due_at must be an ISO 8601 date-time',
    'string.base': 'due_at must be an ISO 8601 date-time',
    'string.empty': 'due_at must be an ISO 8601 date-time',
    'string.isoDate': 'due_at must be an ISO 8601 date-time',
  }),
  max_marks: Joi.number().integer().min(1).required().messages({
    'any.required': 'max_marks must be a positive integer',
    'number.base': 'max_marks must be a positive integer',
    'number.integer': 'max_marks must be a positive integer',
    'number.min': 'max_marks must be a positive integer',
  }),
  is_team: Joi.boolean().required().messages({
    'any.required': 'is_team is required',
    'boolean.base': 'is_team must be true or false',
  }),
  submission_type: Joi.string().valid('link', 'file').required().messages({
    'any.required': 'submission_type is required',
    'any.only': 'submission_type must be either link or file',
    'string.base': 'submission_type must be either link or file',
    'string.empty': 'submission_type must be either link or file',
  }),
};

export const createAssignmentSchema = Joi.object({
  semester_id: Joi.number().integer().min(1).messages({
    'number.base': 'semester_id must be a positive integer',
    'number.integer': 'semester_id must be a positive integer',
    'number.min': 'semester_id must be a positive integer',
  }),
  ...assignmentFields,
}).unknown(true);

export const updateAssignmentSchema = Joi.object(assignmentFields).unknown(true);
