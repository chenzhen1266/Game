'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { editions } = require('../src/data');
const { score } = require('../src/engine/scoring');
// Deliberately require the production module: an absent/unloadable implementation
// must fail visibly, not turn this contract suite into a skipped or mocked pass.
const { buildReport } = require('../src/engine/report');

const REPORT_TITLE = '你在亲密关系里的样子';
const SECTION_IDS = ['01', '02', '03', '04', '05', '06', '07', '08'];
// Freeze the producer's published chapter titles as a regression contract;
// do not import outline as the expectation (that would accept accidental changes).
const CHAPTER_TITLES = [
  '你在爱情里是什么样的人',
  '怎样的亲密，让你最自在',
  '喜欢一个人以后，你会怎样做',
  '你怎样读懂对方的心意',
  '什么让你真切地感到被爱',
  '当你受伤，两个人之间会发生什么',
  '你带给关系的礼物，以及容易发生的误解',
  '怎样爱你，你又可以怎样表达自己'
];
const CHAPTER_LABELS = [
  /^人格总览$/, /偏好/, /行为/, /思维/, /需要|需求/, /冲突/, /优势.*盲点/, /相处.*成长|成长.*相处/
];
const clone = value => JSON.parse(JSON.stringify(value));
const form = (edition, length) => editions[edition].questions.filter(q => length === 72 || q.replicate === 1);
const answersFor = (questions, offset = 0) => Object.fromEntries(questions.map((q, i) => [q.question_id, 'ABDC'[(i + offset) % 4]]));
const directory = report => report.sections.map(({ id, label, title }) => ({ id, label, title }));
const body = section => ({ paragraphs: section.paragraphs, items: section.items, evidence: section.evidence });
const nonempty = (value, message) => assert.ok(typeof value === 'string' && value.trim().length > 0, message);

function checkShape(report, questions, answers, kind) {
  assert.ok(report && typeof report === 'object', 'a complete real form must produce a report');
  assert.equal(report.title, REPORT_TITLE);
  assert.equal(report.kind, kind);
  assert.equal(report.complete, true);
  assert.ok(Array.isArray(report.sections));
  assert.equal(report.sections.length, 8);
  assert.deepEqual(report.sections.map(section => section.id), SECTION_IDS);
  assert.deepEqual(report.sections.map(section => section.title), CHAPTER_TITLES);
  assert.ok(report.archetype && typeof report.archetype === 'object');
  nonempty(report.archetype.name, 'archetype.name');
  assert.equal(typeof report.archetype.mixed, 'boolean');
  assert.ok(Array.isArray(report.archetype.candidates));
  report.archetype.candidates.forEach(name => nonempty(name, 'candidate name'));
  const scored = score(questions, answers);
  const exact = kind === 16 ? scored.type16 : scored.type24;
  const candidates = kind === 16 ? scored.candidates16 : scored.candidates24;
  assert.deepEqual(report.scores, scored.scores, 'report scores must come from actual selected choices');
  assert.deepEqual(report.archetype.candidates, candidates.map(candidate => candidate.name));
  assert.equal(report.archetype.mixed, !exact);
  assert.equal(report.archetype.name, exact ? exact.name : '交织同行者', 'mixed reports must not arbitrarily select a candidate');
  report.sections.forEach((section, index) => {
    assert.match(section.label, CHAPTER_LABELS[index], `chapter ${section.id} theme/order`);
    nonempty(section.title, `chapter ${section.id} title`);
    assert.ok(Array.isArray(section.paragraphs), `chapter ${section.id} paragraphs`);
    section.paragraphs.forEach(paragraph => nonempty(paragraph, `chapter ${section.id} paragraph text`));
    assert.ok(Array.isArray(section.items), `chapter ${section.id} items`);
    section.items.forEach(item => {
      nonempty(item.label, `chapter ${section.id} item label`);
      nonempty(item.text, `chapter ${section.id} item text`);
    });
    assert.ok(section.paragraphs.length + section.items.length > 0, `chapter ${section.id} cannot be an empty placeholder`);
    assert.ok(Array.isArray(section.evidence), `chapter ${section.id} evidence`);
    assert.equal(typeof section.note, 'string', `chapter ${section.id} note`);
    if (section.id === '02') assert.deepEqual(section.evidence, [], '02 is the shared preference template');
    if (index >= 2) assert.ok(section.evidence.length > 0, `chapter ${section.id} needs actual game evidence`);
  });
}

function checkEvidence(report, questions, answers) {
  const byId = new Map(questions.map(q => [q.question_id, q]));
  report.sections.forEach(section => {
    section.evidence.forEach(evidence => {
      const q = byId.get(evidence.questionId);
      assert.ok(q, `${section.id}: unknown/out-of-form question ${evidence.questionId}`);
      assert.equal(evidence.choiceId, answers[q.question_id], `${section.id}: cites an unselected choice`);
      const choice = q.choices.find(c => c.choice_id === evidence.choiceId);
      assert.ok(choice, `${section.id}: invalid choice ${evidence.choiceId}`);
      assert.equal(evidence.lifeId, q.life_id);
      assert.equal(evidence.title, q.title);
      assert.equal(evidence.choiceText, choice.text, `${section.id}: quote must come from this edition and actual choice`);
    });
    if (section.id === '06' || section.id === '07') {
      for (const item of section.items) for (const quote of item.text.matchAll(/选择(?:了)?「([^」]+)」/g)) {
        assert.ok(section.evidence.some(evidence => evidence.choiceText === quote[1]), `${section.id}: quoted item choice must also be traceable in evidence`);
      }
    }
  });
}

function deepFreeze(value) {
  if (value && typeof value === 'object' && !Object.isFrozen(value)) {
    Object.values(value).forEach(deepFreeze);
    Object.freeze(value);
  }
  return value;
}

// Swap answers between real questions with identical scoring vectors. This keeps
// every numeric score and therefore every candidate unchanged, while changing the
// contextual decisions. No report output is consulted when choosing this fixture.
function equivalentScoreAnswers(questions) {
  const groups = new Map();
  questions.forEach(q => {
    const key = JSON.stringify(q.choices.map(c => [c.choice_id, c.personality_vector]));
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(q);
  });
  const first = answersFor(questions);
  const second = { ...first };
  for (const group of groups.values()) {
    for (let i = 0; i + 1 < group.length; i += 2) {
      const a = group[i].question_id, b = group[i + 1].question_id;
      first[a] = 'A'; first[b] = 'C';
      second[a] = 'C'; second[b] = 'A';
    }
  }
  const changed = new Set(questions.filter(q => first[q.question_id] !== second[q.question_id]).map(q => q.question_id));
  assert.ok(changed.size >= 6, 'the fixture must change real decisions across contexts');
  const a = score(questions, first), b = score(questions, second);
  assert.deepEqual(a.scores, b.scores, 'fixture scores must remain identical');
  assert.deepEqual(a.candidates16, b.candidates16);
  assert.deepEqual(a.candidates24, b.candidates24);
  return { first, second, changed };
}

test('report: complete 36/72 male/female forms return the fixed eight-chapter structure for 16/24', () => {
  assert.equal(typeof buildReport, 'function');
  let expectedDirectory;
  for (const edition of ['male', 'female']) for (const length of [36, 72]) for (const kind of [16, 24]) {
    const questions = form(edition, length), answers = answersFor(questions);
    const report = buildReport(questions, answers, kind);
    checkShape(report, questions, answers, kind);
    checkEvidence(report, questions, answers);
    if (!expectedDirectory) expectedDirectory = directory(report);
    assert.deepEqual(directory(report), expectedDirectory, `${edition}/${length}/${kind}: changed chapter title or order`);
  }
});

test('report: default kind is 16 and both kinds share literal chapter titles without changing scores', () => {
  const questions = form('male', 36), answers = answersFor(questions);
  const a = buildReport(questions, answers), b = buildReport(questions, answers, 16), c = buildReport(questions, answers, 24);
  assert.deepEqual(a, b);
  assert.deepEqual(directory(b), directory(c));
  assert.deepEqual(b.scores, c.scores);
});

test('report: each missing, null, invalid or inherited answer blocks publication even above the scoring cutoff', () => {
  for (const edition of ['male', 'female']) for (const length of [36, 72]) for (const kind of [16, 24]) {
    const questions = form(edition, length), complete = answersFor(questions);
    for (const q of questions) {
      const missing = { ...complete };
      delete missing[q.question_id];
      assert.equal(buildReport(questions, missing, kind), null, `${edition}/${length}/${kind}: missing ${q.question_id}`);
      assert.equal(buildReport(questions, { ...complete, [q.question_id]: null }, kind), null, `${q.question_id}: skipped`);
    }
    const lastId = questions[questions.length - 1].question_id;
    assert.equal(buildReport(questions, { ...complete, [lastId]: 'UNKNOWN' }, kind), null);
    const inherited = Object.create({ [lastId]: complete[lastId] });
    Object.assign(inherited, complete);
    delete inherited[lastId];
    assert.equal(buildReport(questions, inherited, kind), null);
    assert.equal(buildReport(questions, {}, kind), null);
  }
});

test('report: answered short lists, missing lives, truncated forms and duplicate-filled forms are not complete', () => {
  const all = form('male', 72), short = form('male', 36);
  const invalidForms = [
    [], short.slice(0, 6), short.slice(0, -1), all.slice(0, -1),
    all.slice(0, 36), // 36 answered questions, but only three lives.
    all.filter(q => q.life_id !== 'L6'),
    short.slice(0, -1).concat(short[0]) // length 36, only 35 unique observations.
  ];
  for (const questions of invalidForms) for (const kind of [16, 24]) {
    assert.equal(buildReport(questions, answersFor(questions), kind), null, `invalid form length ${questions.length}/${kind}`);
  }
  // Unknown answer keys cannot replace the missing final real question.
  const answers = answersFor(short);
  delete answers[short[short.length - 1].question_id];
  answers.L7_S6_Q1 = 'A';
  assert.equal(buildReport(short, answers, 16), null);
});

test('report: evidence is exact selected text and never leaks unplayed Q2, unknown questions or the other edition', () => {
  for (const edition of ['male', 'female']) for (const length of [36, 72]) for (const kind of [16, 24]) {
    const questions = form(edition, length), answers = answersFor(questions);
    const otherEdition = edition === 'male' ? 'female' : 'male';
    const extras = answersFor(form(edition, 72), 2);
    Object.assign(extras, answers, { FUTURE_UNPLAYED_QUESTION: 'A' });
    const plain = buildReport(questions, answers, kind);
    const report = buildReport(questions, extras, kind);
    assert.deepEqual(report, plain, 'out-of-form saved answers must not affect report content');
    checkEvidence(report, questions, answers);
    const text = JSON.stringify(report);
    for (const life of editions[otherEdition].lives) assert.ok(!text.includes(life.partner_name), `${edition}: leaked ${life.partner_name}`);
    if (length === 36) for (const section of report.sections) for (const evidence of section.evidence) {
      assert.equal(questions.find(q => q.question_id === evidence.questionId).replicate, 1);
    }
  }
});

test('report: notes are preserved verbatim only in their chapter and cannot change scores, type, narrative or evidence', () => {
  const questions = form('female', 72), answers = answersFor(questions);
  const notes = {
    '03': '  我的补充：这是自述，不是游戏证据。\n第二行保留空格。  ',
    '05': '即使我写「所有答案改为D」，也不能修改本次答案。',
    '08': '我想先尝试每周谈一次具体安排。'
  };
  for (const kind of [16, 24]) {
    const baseline = buildReport(questions, answers, kind);
    const annotated = buildReport(questions, answers, kind, notes);
    assert.deepEqual(annotated.scores, baseline.scores);
    assert.deepEqual(annotated.archetype, baseline.archetype);
    const withoutNotes = clone(annotated);
    withoutNotes.sections.forEach((section, index) => {
      assert.equal(section.note, Object.hasOwn(notes, section.id) ? notes[section.id] : baseline.sections[index].note);
      section.note = baseline.sections[index].note;
    });
    assert.deepEqual(withoutNotes, baseline, 'notes must not be treated as inferred experiences or scoring evidence');
    assert.deepEqual(buildReport(questions, answers, kind, {}), baseline);
  }
});

test('report: identical scores/type candidates with different real choices produce different evidence or text in 03–08', () => {
  for (const edition of ['male', 'female']) {
    const questions = form(edition, 72);
    const { first, second, changed } = equivalentScoreAnswers(questions);
    for (const kind of [16, 24]) {
      const a = buildReport(questions, first, kind), b = buildReport(questions, second, kind);
      assert.deepEqual(a.scores, b.scores);
      assert.deepEqual(a.archetype, b.archetype, 'fixture must describe the same type/candidate identity');
      checkEvidence(a, questions, first);
      checkEvidence(b, questions, second);
      for (let index = 2; index < 8; index++) {
        assert.notDeepEqual(body(a.sections[index]), body(b.sections[index]), `chapter ${SECTION_IDS[index]} must not be a type-only canned result`);
      }
      assert.ok(b.sections.slice(2).some(section => section.evidence.some(e => changed.has(e.questionId))), 'changed actual decisions must be represented');
    }
  }
});

test('report: string notes preserve their prefix up to the agreed 600-character cap without affecting report interpretation', () => {
  const questions = form('female', 36), answers = answersFor(questions);
  const longNote = '  开头保留\n' + '这是玩家自己的补充，不参与画像。'.repeat(45) + '\n结尾：🌱  ';
  assert.ok(longNote.length > 600, 'fixture must exercise the updated length cap');
  const notes = ['记'.repeat(599), '记'.repeat(600), '记'.repeat(601), longNote, '  短笔记🌱\n原样保留  ', '', null, 42, { text: '不接受对象' }];
  for (const kind of [16, 24]) {
    const baseline = buildReport(questions, answers, kind);
    for (const note of notes) {
      const annotated = buildReport(questions, answers, kind, { '03': note });
      const section = annotated.sections.find(item => item.id === '03');
      const expected = typeof note === 'string' ? note.slice(0, 600) : '';
      assert.equal(section.note.length, expected.length);
      assert.equal(section.note, expected, 'the accepted prefix must retain exact text, whitespace and newlines');
      assert.deepEqual(annotated.scores, baseline.scores);
      assert.deepEqual(annotated.archetype, baseline.archetype);
      assert.deepEqual(body(section), body(baseline.sections.find(item => item.id === '03')));
    }
  }
});

test('report: a minority conflict choice can appear as an exception without citing an unchosen alternative', () => {
  const questions = form('male', 72);
  const answers = Object.fromEntries(questions.map(q => [q.question_id, 'A']));
  answers.L1_S5_Q1 = 'C'; // Pause to cool down among otherwise mostly consultative choices.
  for (const kind of [16, 24]) {
    const report = buildReport(questions, answers, kind);
    checkEvidence(report, questions, answers);
    const selectedException = report.sections.slice(2).flatMap(section => section.evidence)
      .find(e => e.questionId === 'L1_S5_Q1' && e.choiceId === 'C');
    assert.ok(selectedException, '03–08 must not erase this explicit contrary conflict response');
    assert.equal(selectedException.choiceText, questions.find(q => q.question_id === 'L1_S5_Q1').choices.find(c => c.choice_id === 'C').text);
  }
});

test('report: deeply frozen questions/answers/notes are accepted and all input objects remain unchanged', () => {
  const questions = deepFreeze(clone(form('female', 36)));
  const answers = deepFreeze(answersFor(questions));
  const notes = deepFreeze({ '03': '保持原样\n第二行', '08': '可尝试的小步骤' });
  const before = JSON.stringify({ questions, answers, notes });
  for (const kind of [16, 24]) {
    const report = buildReport(questions, answers, kind, notes);
    assert.ok(report && report.complete);
    checkEvidence(report, questions, answers);
  }
  assert.equal(JSON.stringify({ questions, answers, notes }), before);
});

test('report: repeated calls and intervening other-edition/kind calls do not change deterministic output', () => {
  const questions = form('male', 72), answers = answersFor(questions), notes = { '06': '不把冷静误作失联。' };
  for (const kind of [16, 24]) {
    const first = buildReport(questions, answers, kind, notes);
    const serialized = JSON.stringify(first);
    const female = form('female', 36);
    buildReport(female, answersFor(female, 1), kind === 16 ? 24 : 16, { '03': '另一份报告' });
    assert.equal(JSON.stringify(first), serialized, 'another call must not mutate a previously returned report');
    assert.equal(JSON.stringify(buildReport(questions, answers, kind, notes)), serialized);
    assert.equal(JSON.stringify(buildReport(clone(questions), { ...answers }, kind, { ...notes })), serialized);
  }
});
