'use strict';

const male = require('./male.json');
const female = require('./female.json');
const { story, model, types16, types24 } = require('./common.json');

module.exports = { editions: { male, female }, story, model, types16, types24 };
