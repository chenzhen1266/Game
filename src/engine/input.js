'use strict';

const own = (object, key) => object != null && Object.prototype.hasOwnProperty.call(object, key);
const finite = value => typeof value === 'number' && Number.isFinite(value);
const vectorValue = value => finite(value) && value >= 0 && value <= 4;
const clamp = value => Math.max(0, Math.min(100, value));

function uniqueQuestions(questions) {
  const seen = new Set();
  return (Array.isArray(questions) ? questions : []).filter(question => {
    if (!question || typeof question.question_id !== 'string' || !question.question_id || seen.has(question.question_id)) return false;
    seen.add(question.question_id);
    return true;
  });
}

function chosen(question, answers) {
  if (!own(answers, question.question_id)) return null;
  const id = answers[question.question_id];
  if (typeof id !== 'string') return null;
  return (Array.isArray(question.choices) ? question.choices : []).find(choice => choice && choice.choice_id === id) || null;
}

function records(questions, answers) {
  return uniqueQuestions(questions).map(question => ({ question, choice: chosen(question, answers) }));
}

function position(question) {
  const stage = Number(String(question.stage_id || '').replace(/^S/, ''));
  return (Number.isFinite(stage) ? stage : 0) * 10 + (Number(question.replicate) || 0);
}

module.exports = { own, finite, vectorValue, clamp, uniqueQuestions, chosen, records, position };
