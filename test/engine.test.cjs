'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { editions, story, model, types16, types24 } = require('../src/data');
const { score } = require('../src/engine/scoring');
const { relationship, ending, feedback, nextQuestion } = require('../src/engine/story');
const behaviors = require('../src/data/behaviors');
const dims = model.dimensions.map(d => d.id);
const clone = value => JSON.parse(JSON.stringify(value));
const answersFor = (qs, id = 'A') => Object.fromEntries(qs.map(q => [q.question_id, id]));
function synthetic(count, value = 2) {
  return Array.from({ length: count }, (_, i) => ({ question_id: `q${i}`, life_id: `L${i % 2 + 1}`, title: `证据${i}`, choices: [
    { choice_id: 'A', text: `行为${i}`, personality_vector: Object.fromEntries(dims.map(d => [d, value])) }
  ] }));
}
function axisQuestions(axisValue) {
  const qs = synthetic(10, axisValue / 25);
  qs.forEach(q => {
    q.choices[0].personality_vector.autonomy = (100 - axisValue) / 25;
    q.choices[0].personality_vector.flexibility = (100 - axisValue) / 25;
  });
  return qs;
}

test('data contract: two equivalent 72-item editions, 36 replicate=1, six complete lives', () => {
  assert.equal(dims.length, 9);
  assert.equal(types16.length, 16);
  assert.equal(types24.length, 24);
  for (const edition of Object.values(editions)) {
    assert.equal(edition.lives.length, 6);
    for (const life of edition.lives) for (const key of ['id', 'name', 'background', 'partner_name', 'partner_profile']) assert.ok(life[key]);
    assert.equal(edition.questions.length, 72);
    assert.equal(new Set(edition.questions.map(q => q.question_id)).size, 72);
    assert.equal(edition.questions.filter(q => q.replicate === 1).length, 36);
    for (const q of edition.questions) {
      assert.equal(q.choices.length, 4);
      assert.ok(!('image_prompt' in q));
      assert.ok(!('measurement_note' in q));
      assert.ok(q.story && q.prompt && q.stage_id);
      q.choices.forEach(c => assert.ok(behaviors[q.question_id][c.choice_id].length));
    }
  }
  editions.male.questions.forEach((q, i) => {
    const other = editions.female.questions[i];
    assert.equal(q.question_id, other.question_id);
    q.choices.forEach((c, j) => {
      assert.deepEqual(c.personality_vector, other.choices[j].personality_vector);
      assert.deepEqual(c.relationship_effect, other.choices[j].relationship_effect);
    });
    const text = JSON.stringify(other);
    for (const life of editions.male.lives) assert.ok(!text.includes(life.partner_name));
    assert.ok(!text.includes('她'), q.question_id);
  });
  const friend = editions.female.questions.find(q => q.question_id === 'L3_S4_Q2').choices[1].text;
  assert.ok(friend.includes('不让他替自己'));
});

test('empty, skipped and unknown answers do not manufacture neutral scores or a classification', () => {
  for (const qs of [[], editions.male.questions, editions.male.questions.filter(q => q.replicate === 1)]) {
    const result = score(qs, { unknown: 'A', L1_S1_Q1: null, L1_S1_Q2: 'not-a-choice' });
    assert.equal(result.answered, 0);
    assert.equal(result.expected, qs.length);
    assert.equal(result.coverage, 0);
    assert.equal(result.confidence, 0);
    assert.equal(result.insufficient, true);
    assert.ok(Object.values(result.scores).every(value => value === null));
    assert.ok(Object.values(result.axes).every(value => value === null));
    assert.equal(result.type16, null);
    assert.equal(result.type24, null);
    assert.deepEqual(result.candidates16, []);
    assert.deepEqual(result.candidates24, []);
  }
});

test('0..4 extremes and reverse-coded A/D axes use the specified formulas', () => {
  for (const value of [0, 4]) {
    const qs = synthetic(6, value);
    const result = score(qs, answersFor(qs));
    assert.ok(Object.values(result.scores).every(v => v === value * 25));
    assert.deepEqual(result.axes, { A: 50, B: value * 25, C: value * 25, D: 50 });
    assert.equal(result.confidence, 1);
    assert.equal(result.mixed, true);
    assert.equal(result.candidates16.length, 4);
  }
  const qs = axisQuestions(80);
  assert.deepEqual(score(qs, answersFor(qs)).axes, { A: 80, B: 80, C: 80, D: 80 });
});

test('inclusive 45..55 mixed band; outside the band explicit axes select the type', () => {
  for (const value of [45, 50, 55]) {
    const qs = axisQuestions(value), result = score(qs, answersFor(qs));
    assert.equal(result.mixed, true);
    assert.equal(result.type16, null);
    assert.equal(result.candidates16.length, 16);
  }
  for (const [value, id, bit] of [[44.99, 'T01', 0], [55.01, 'T16', 1]]) {
    const qs = axisQuestions(value), result = score(qs, answersFor(qs));
    assert.equal(result.mixed, false);
    assert.equal(result.type16.type_id, id);
    assert.ok(Object.values(result.type16.axes).every(v => v === bit));
    assert.equal(result.type16.description_source, 'explicit_axes');
    assert.ok(result.type16.description.includes(bit ? '长期共建' : '弹性探索'));
  }
});

test('all sixteen explicit axis combinations are reachable without an arithmetic type-id shortcut', () => {
  for (const type of types16) {
    const qs = synthetic(4);
    qs.forEach(q => Object.assign(q.choices[0].personality_vector, {
      closeness: type.axes.A ? 4 : 0, autonomy: type.axes.A ? 0 : 4,
      reassurance: type.axes.B ? 4 : 0, communication: type.axes.C ? 4 : 0,
      commitment: type.axes.D ? 4 : 0, flexibility: type.axes.D ? 0 : 4
    }));
    assert.equal(score(qs, answersFor(qs)).type16.type_id, type.type_id);
  }
});

test('valid-only denominator, exact 60% cutoff, and no single-item classification', () => {
  const qs = synthetic(10, 4), answers = answersFor(qs);
  for (let i = 5; i < 10; i++) answers[`q${i}`] = null;
  let result = score(qs, answers);
  assert.equal(result.insufficient, true);
  assert.equal(result.coverage, 0.5);
  assert.equal(result.scores.trust, 100);
  answers.q5 = 'A'; result = score(qs, answers);
  assert.equal(result.insufficient, false);
  assert.equal(result.coverage, 0.6);
  assert.equal(result.confidence, 0.6);
  assert.ok(result.candidates16.length);
  const one = synthetic(1, 4);
  assert.equal(score(one, answersFor(one)).insufficient, true);
});

test('missing/invalid vector entries have independent denominators and suppress insufficient classification', () => {
  const qs = synthetic(10, 4);
  [null, '4', NaN, Infinity, -1].forEach((value, i) => { qs[i].choices[0].personality_vector.trust = value; });
  let result = score(qs, answersFor(qs));
  assert.equal(result.answered, 10);
  assert.equal(result.scores.trust, 100);
  assert.equal(result.insufficient, true);
  assert.deepEqual(result.candidates16, []);
  qs[4].choices[0].personality_vector.trust = 0;
  result = score(qs, answersFor(qs));
  assert.equal(result.insufficient, false);
  assert.ok(Math.abs(result.scores.trust - 25 * 20 / 6) < 1e-10);
  qs.forEach(q => { delete q.choices[0].personality_vector.trust; });
  assert.equal(score(qs, answersFor(qs)).scores.trust, null);
});

test('duplicate question IDs, overwritten answer keys and inherited keys cannot double count', () => {
  const qs = synthetic(3, 4), answers = JSON.parse('{"q0":"wrong","q0":"A","q1":"A"}');
  const result = score(qs.concat(qs, [null]), answers);
  assert.equal(result.expected, 3);
  assert.equal(result.answered, 2);
  assert.equal(result.scores.closeness, 100);
  assert.equal(score(qs, Object.create({ q0: 'A' })).answered, 0);
  assert.equal(score(qs, { q0: { choice_id: 'A' } }).answered, 0);
});

test('24-type ties remain candidates; unique strategy and expression can classify', () => {
  let qs = synthetic(6, 2), result = score(qs, answersFor(qs));
  assert.equal(result.type24, null);
  assert.equal(result.candidates24.length, 24);
  qs = synthetic(6, 0);
  qs.forEach(q => Object.assign(q.choices[0].personality_vector, { closeness: 4, commitment: 4, reciprocity: 4, emotional_expression: 4 }));
  result = score(qs, answersFor(qs));
  assert.equal(result.type24.type_id, 'E04');
  assert.equal(result.candidates24.length, 1);
});

test('prototype confidence reports consistency rather than an invented certainty', () => {
  const qs = synthetic(10, 0);
  qs.slice(5).forEach(q => dims.forEach(d => { q.choices[0].personality_vector[d] = 4; }));
  const result = score(qs, answersFor(qs));
  assert.equal(result.coverage, 1);
  assert.equal(result.confidence, 0);
  assert.ok(model.prototype.confidence_label.includes('不是准确率'));
});

test('36/72 gender equivalence, by-life denominators, evidence traceability and nonmutation', () => {
  for (const length of [36, 72]) {
    const male = editions.male.questions.filter(q => length === 72 || q.replicate === 1);
    const female = editions.female.questions.filter(q => length === 72 || q.replicate === 1);
    const answers = Object.fromEntries(male.map((q, i) => [q.question_id, i % 9 === 0 ? null : 'ABCD'[i % 4]]));
    const before = JSON.stringify([male, answers]);
    const a = score(male, answers), b = score(female, answers);
    for (const key of ['answered', 'expected', 'coverage', 'confidence', 'scores', 'insufficient', 'axes', 'mixed', 'type16', 'type24', 'candidates16', 'candidates24', 'byLife']) assert.deepEqual(a[key], b[key]);
    assert.equal(a.expected, length);
    assert.equal(a.byLife.length, 6);
    assert.ok(a.byLife.every(life => life.expected === length / 6));
    assert.equal(a.byLife.reduce((sum, life) => sum + life.answered, 0), a.answered);
    for (const e of a.evidence) for (const example of e.examples) assert.ok(male.some(q => q.title === example.title && q.choices.some(c => c.choice_id === answers[q.question_id] && c.text === example.text)));
    assert.equal(JSON.stringify([male, answers]), before);
    for (const life of editions.male.lives) {
      assert.deepEqual(relationship(male, answers, life.id), relationship(female, answers, life.id));
      assert.equal(ending(male, answers, life.id).id, ending(female, answers, life.id).id);
    }
  }
});

test('relationship uses six real states, deduplicates, clamps, ignores invalid answers and replays deterministically', () => {
  const qs = editions.male.questions;
  assert.deepEqual(relationship(qs, {}, 'L1'), story.initial_relationship);
  const answers = { L1_S1_Q1: 'B', L2_S1_Q1: 'A', L1_S2_Q1: 'bad' };
  assert.deepEqual(relationship(qs, answers, 'L1'), {
    intimacy: 30, trust: 41, commitment: 22, conflict_debt: 10, autonomy_balance: 50, life_pressure: 49
  });
  assert.deepEqual(relationship(qs.concat(qs), answers, 'L1'), relationship(qs, answers, 'L1'));
  assert.deepEqual(relationship(qs.slice().reverse(), answers, 'L1'), relationship(qs, answers, 'L1'));
  const extreme = clone(qs.slice(0, 1));
  extreme[0].choices[0].relationship_effect = { trust: 1000, intimacy: -1000, life_pressure: NaN };
  const state = relationship(extreme, answersFor(extreme), 'L1');
  assert.equal(state.trust, 100);
  assert.equal(state.intimacy, 0);
  assert.ok(Object.values(state).every(Number.isFinite));
});

test('all four endings reachable for every life in both forms, including together without any A', () => {
  // Enumerate the real six stage choices. Full-form Q2 answers are held at B;
  // this is a compact executable reachability proof, not a synthetic story.
  for (const length of [36, 72]) for (const life of editions.male.lives) {
    const qs = editions.male.questions.filter(q => q.life_id === life.id && (length === 72 || q.replicate === 1));
    const anchors = qs.filter(q => q.replicate === 1);
    const found = new Set();
    let noATogether = false;
    for (let mask = 0; mask < 4096 && (found.size < 4 || !noATogether); mask++) {
      const answers = answersFor(qs, 'B');
      anchors.forEach((q, i) => { answers[q.question_id] = 'ABCD'[(mask >> (2 * i)) & 3]; });
      const result = ending(qs, answers, life.id);
      found.add(result.id);
      if (result.id.endsWith('_together') && !Object.values(answers).includes('A')) noATogether = true;
      const female = editions.female.questions.filter(q => qs.some(m => m.question_id === q.question_id));
      assert.equal(result.id, ending(female, answers, life.id).id);
    }
    assert.deepEqual([...found].sort(), ['hidden', 'open', 'space', 'together'].map(id => `${life.id}_${id}`).sort(), `${length}/${life.id}`);
    assert.ok(noATogether, `${length}/${life.id} needs a non-A together path`);
  }
});

test('endings combine behavior and relationship states, never personality scores; incomplete stages stay pending', () => {
  const qs = clone(editions.male.questions.filter(q => q.life_id === 'L1' && q.replicate === 1));
  const allA = answersFor(qs);
  assert.equal(ending(qs, {}, 'L1').kind, 'pending');
  const incomplete = { ...allA, L1_S5_Q1: null };
  assert.equal(ending(qs, incomplete, 'L1').kind, 'pending');
  const before = ending(qs, allA, 'L1');
  assert.equal(before.id, 'L1_together');
  qs.forEach(q => q.choices.forEach(c => { c.personality_vector = {}; }));
  assert.deepEqual(ending(qs, allA, 'L1'), before);
  qs[0].choices[0].relationship_effect.trust = -30;
  qs[0].choices[0].relationship_effect.conflict_debt = 30;
  assert.equal(ending(qs, allA, 'L1').id, 'L1_space');
  const hidden = answersFor(qs, 'B');
  Object.assign(hidden, { L1_S3_Q1: 'D', L1_S5_Q1: 'D', L1_S6_Q1: 'D' });
  assert.equal(ending(qs, hidden, 'L1').kind, 'hidden');
  qs[0].choices[1].relationship_effect.trust = -30;
  assert.notEqual(ending(qs, hidden, 'L1').kind, 'hidden');
});

test('feedback is choice-linked, has no repeated choice prefix, respects privacy and records only actual prior same-life choices', () => {
  const qs = editions.male.questions, current = qs.find(q => q.question_id === 'L2_S5_Q2');
  const responses = current.choices.map(c => feedback(current, c, qs, answersFor(qs)));
  assert.equal(new Set(responses.map(r => r.text)).size, 4);
  for (const result of responses) {
    assert.ok(!result.text.startsWith('你选择了'));
    assert.match(result.text, /越界|侵犯|同意|受侵犯/);
    assert.ok(!result.text.includes('家族惯例让我安心'));
    assert.ok(result.memory.includes('家族联姻传闻'));
    assert.ok(!result.memory.includes('婚前财务安排'));
  }
  const first = qs[0];
  assert.equal(feedback(first, 'A', qs, answersFor(qs)).memory, '');
  assert.equal(feedback(first, null, [], {}).speaker, '旁白');
  assert.equal(feedback(first, { choice_id: 'fake', text: 'tampered' }, [], {}).memory, '');
  const partner = editions.female.questions.find(q => q.question_id === 'L3_S4_Q2');
  const female = feedback(partner, 'B', [], {});
  assert.equal(female.speaker, '旁白');
  assert.ok(female.text.includes('许辰'));
  for (const edition of Object.values(editions)) for (const q of edition.questions) for (const c of q.choices) {
    const result = feedback(q, c, [], {});
    assert.ok(result.text.length > 10 && result.speaker);
    assert.ok(!result.text.includes('undefined'));
  }
});

test('36/72 flow converges to existing selected questions and ends each life without _NEXT stubs', () => {
  for (const edition of Object.values(editions)) for (const length of [36, 72]) {
    const qs = edition.questions.filter(q => length === 72 || q.replicate === 1);
    qs.forEach((q, index) => {
      const next = qs[index + 1];
      const expected = next && next.life_id === q.life_id ? next.question_id : null;
      assert.equal(nextQuestion(qs, q.question_id), expected);
      if (length === 72) q.choices.forEach(c => assert.equal(c.next_node, expected));
      q.choices.forEach(c => assert.ok(c.next_node === null || edition.questions.some(item => item.question_id === c.next_node)));
    });
    assert.equal(nextQuestion(qs, 'unknown'), null);
  }
});

test('runtime modules contain no DOM, platform storage, random, time or external dependency imports', () => {
  for (const directory of ['src/engine', 'src/data']) for (const filename of fs.readdirSync(path.join(__dirname, '..', directory)).filter(f => f.endsWith('.js'))) {
    const content = fs.readFileSync(path.join(__dirname, '..', directory, filename), 'utf8');
    assert.ok(!/\b(?:window|document|localStorage|wx|Date)\s*\.|Math\.random\s*\(/.test(content), filename);
    const requires = [...content.matchAll(/require\(['"]([^'"]+)['"]\)/g)].map(m => m[1]);
    assert.ok(requires.every(module => module.startsWith('.')), filename);
  }
});
