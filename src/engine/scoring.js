'use strict';

const { model, types16, types24 } = require('../data');
const { records, vectorValue } = require('./input');
const dimensions = model.dimensions.map(dimension => dimension.id);
const axisIds = ['A', 'B', 'C', 'D'];
const mean = values => values.reduce((sum, value) => sum + value, 0) / values.length;

function summarize(rows) {
  const values = {};
  const scores = {};
  dimensions.forEach(id => {
    values[id] = rows.filter(row => row.choice && row.choice.personality_vector && vectorValue(row.choice.personality_vector[id]))
      .map(row => row.choice.personality_vector[id]);
    scores[id] = values[id].length ? mean(values[id]) * 25 : null;
  });
  return { scores, values, answered: rows.filter(row => row.choice).length, expected: rows.length };
}

function axesFor(scores) {
  return {
    A: scores.closeness === null || scores.autonomy === null ? null : (scores.closeness + 100 - scores.autonomy) / 2,
    B: scores.reassurance,
    C: scores.communication,
    D: scores.commitment === null || scores.flexibility === null ? null : (scores.commitment + 100 - scores.flexibility) / 2
  };
}

function nearBest(groups, scores) {
  const entries = Object.keys(groups).map(name => ({ name, score: mean(groups[name].map(id => scores[id])) }));
  const best = Math.max(...entries.map(entry => entry.score));
  return entries.filter(entry => best - entry.score <= model.prototype.type24_tie_margin);
}

function score(questions, answers) {
  const rows = records(questions, answers);
  const summary = summarize(rows);
  const { scores, values, answered, expected } = summary;
  const coverage = expected ? answered / expected : 0;
  // One response is not repeated evidence, even for a one-item caller-supplied form.
  const insufficient = !expected || dimensions.some(id => values[id].length < 2 || values[id].length / expected < 0.6);
  const consistency = dimensions.map(id => {
    const observations = values[id];
    if (observations.length < 2) return 0;
    const average = mean(observations);
    const variance = mean(observations.map(value => (value - average) ** 2));
    return Math.max(0, 1 - Math.sqrt(variance) / 2);
  });
  // Descriptive prototype index, never a probability of correctness or clinical reliability.
  const confidence = coverage * mean(consistency);
  const axes = axesFor(scores);
  const mixed = axisIds.some(id => axes[id] !== null && Math.abs(axes[id] - 50) <= 5);
  const candidates16 = insufficient ? [] : types16.filter(type => axisIds.every(id => {
    if (Math.abs(axes[id] - 50) <= 5) return true;
    return type.axes[id] === (axes[id] > 55 ? 1 : 0);
  })).map(type => ({ ...type, axes: { ...type.axes } }));
  let candidates24 = [];
  if (!insufficient) {
    const bases = nearBest(model['24_base_scores'], scores);
    const modifiers = nearBest(model['24_modifiers'], scores);
    candidates24 = types24.filter(type => bases.some(base => base.name === type.base_style) && modifiers.some(modifier => modifier.name === type.modifier))
      .map(type => ({ ...type,
        base_score: bases.find(base => base.name === type.base_style).score,
        modifier_score: modifiers.find(modifier => modifier.name === type.modifier).score
      }));
  }
  const evidence = model.dimensions.map(dimension => {
    const eligible = rows.filter(row => row.choice && row.choice.personality_vector && vectorValue(row.choice.personality_vector[dimension.id]));
    // Prefer observations characteristic of the actual mean, with different life contexts.
    eligible.sort((a, b) => Math.abs(a.choice.personality_vector[dimension.id] * 25 - scores[dimension.id]) - Math.abs(b.choice.personality_vector[dimension.id] * 25 - scores[dimension.id]));
    const examples = [];
    const seenLives = new Set();
    for (const row of eligible) {
      if (seenLives.has(row.question.life_id)) continue;
      seenLives.add(row.question.life_id);
      examples.push({ title: row.question.title || row.question.question_id, text: row.choice.text || '' });
      if (examples.length === 3) break;
    }
    // A single-life run can still cite several distinct choices.
    if (seenLives.size === 1) {
      examples.length = 0;
      eligible.slice(0, 3).forEach(row => examples.push({ title: row.question.title || row.question.question_id, text: row.choice.text || '' }));
    }
    return { dimension: dimension.id, name: dimension.name, score: scores[dimension.id], examples };
  });
  const lifeIds = [...new Set(rows.map(row => row.question.life_id))];
  const byLife = lifeIds.map(life_id => {
    const local = summarize(rows.filter(row => row.question.life_id === life_id));
    return { life_id, scores: local.scores, answered: local.answered, expected: local.expected };
  });
  return {
    answered, expected, coverage, confidence, scores, insufficient, axes, mixed,
    type16: candidates16.length === 1 ? candidates16[0] : null, candidates16,
    type24: candidates24.length === 1 ? candidates24[0] : null, candidates24,
    evidence, byLife
  };
}

module.exports = { score };
