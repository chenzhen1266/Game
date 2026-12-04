'use strict';

// Build-time only. The mini-game loads the generated JSON through static require().
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');

function prepare(sourceRoot = path.resolve(__dirname, '../../平行人生_恋爱人格游戏_男女双版本完整研发包')) {
  const read = relative => JSON.parse(fs.readFileSync(path.join(sourceRoot, relative), 'utf8'));
  const sourceStory = read('data/story_bible.json');
  const sourceModel = read('data/scoring_model.json');
  const configs = { male: read('gender_versions/male/edition_config.json'), female: read('gender_versions/female/edition_config.json') };
  const sourceQuestions = read('gender_versions/male/questions_72.json').questions;
  const femaleSource = read('gender_versions/female/questions_72.json').questions;
  const names = configs.male.lives.map((life, index) => [life.partner_name, configs.female.lives[index].partner_name]);
  assert.equal(sourceQuestions.length, 72);
  assert.equal(new Set(sourceQuestions.map(q => q.question_id)).size, 72);
  assert.equal(sourceQuestions.filter(q => q.replicate === 1).length, 36);
  sourceQuestions.forEach(question => {
    const counterpart = femaleSource.find(q => q.question_id === question.question_id);
    assert.ok(counterpart, `Missing female question ${question.question_id}`);
    question.choices.forEach(choice => {
      const other = counterpart.choices.find(c => c.choice_id === choice.choice_id);
      assert.deepEqual(choice.personality_vector, other.personality_vector);
      assert.deepEqual(choice.relationship_effect, other.relationship_effect);
      sourceModel.dimensions.forEach(({ id }) => assert.ok(Number.isFinite(choice.personality_vector[id]) && choice.personality_vector[id] >= 0 && choice.personality_vector[id] <= 4));
    });
  });

  // Reviewed all 72 story/prompt/title fields and 288 choices: every 她 refers to
  // the partner. No maternal/林雪/林可 pronoun needs an exception in this source.
  // Preserve existing 他, especially the male friend in L3_S4_Q2/B.
  const swap = text => names.reduce((result, [from, to]) => result.split(from).join(to), text).replace(/她/g, '他');
  function clean(value, female) {
    if (typeof value === 'string') return female ? swap(value) : value;
    if (Array.isArray(value)) return value.map(item => clean(item, female));
    if (!value || typeof value !== 'object') return value;
    const result = {};
    for (const key of Object.keys(value)) {
      if (key === 'image_prompt' || key === 'measurement_note') continue;
      result[key] = clean(value[key], female);
    }
    return result;
  }

  const editions = {};
  for (const edition of ['male', 'female']) {
    const config = configs[edition];
    const lives = sourceStory.lives.map(life => {
      const partner = config.lives.find(item => item.life_id === life.id);
      return { ...clean(life, edition === 'female'), ...partner, id: life.id, name: life.name,
        love_interest: partner.partner_name, love_interest_profile: partner.partner_profile };
    });
    const questions = sourceQuestions.map(question => {
      const output = clean(question, edition === 'female');
      const life = lives.find(item => item.id === question.life_id);
      output.edition = edition;
      output.player_gender = config.player_gender;
      output.romantic_partner_gender = config.romantic_partner_gender;
      output.partner_name = life.partner_name;
      return output;
    });
    questions.forEach((question, index) => {
      const next = questions[index + 1];
      question.choices.forEach(choice => { choice.next_node = next && next.life_id === question.life_id ? next.question_id : null; });
    });
    editions[edition] = { lives, questions };
  }

  const model = { ...sourceModel,
    scoring_method: { ...sourceModel.scoring_method, per_choice: sourceModel.scoring_method.per_choice.replace('8个', '9个') },
    prototype: {
      axis_cutpoint: 50, axis_mixed_margin: 5, type24_tie_margin: 5, minimum_coverage: 0.6,
      confidence_label: '原型描述指标（覆盖率 × 跨题一致性；不是准确率、心理测量信度或诊断概率）',
      consistency_formula: '九维平均 max(0, 1 - populationSD(valid 0..4 values) / 2)；不足两次观测的维度为0。',
      axes_formula: { A: '(closeness + 100 - autonomy) / 2', B: 'reassurance', C: 'communication', D: '(commitment + 100 - flexibility) / 2' },
      type16_editorial_note: '原16型名称保留作档案标签；源description/tagline/strengths与axes存在错配，停止展示，改为显式axes对应的中性文字。见src/engine/engine-notes.md。'
    }
  };
  const types16 = read('data/personality_types_16.json').types.map(type => {
    const labels = model['16_type_axes'].map(axis => axis[type.axes[axis.id] ? 'high' : 'low']);
    return { type_id: type.type_id, name: type.name, axes: type.axes,
      description: `本次选择更接近：${labels.join('、')}。这是情境中的偏好线索，不是固定身份。`,
      tagline: labels.join(' · '), description_source: 'explicit_axes', legacy_name: true };
  });
  const types24 = read('data/personality_types_24.json').types.map(type => ({
    type_id: type.type_id, name: type.name, base_style: type.base_style, modifier: type.modifier,
    description: type.description, caveat: type.caveat
  }));
  const story = { ...sourceStory,
    initial_relationship: { intimacy: 30, trust: 40, commitment: 20, conflict_debt: 10, autonomy_balance: 50, life_pressure: 50 },
    flow: { mode: 'sequential_convergent',
      rule: '每次选择先呈现对应反馈，再汇流至所选题单的下一题；本人生最后一题之后结算。next_node指72题原序列内的真实题号或null，36题请使用引擎nextQuestion或按筛选后的数组推进。' }
  };
  const destination = path.resolve(__dirname, '../src/data');
  fs.mkdirSync(destination, { recursive: true });
  for (const edition of ['male', 'female']) fs.writeFileSync(path.join(destination, `${edition}.json`), JSON.stringify(editions[edition]) + '\n', 'utf8');
  fs.writeFileSync(path.join(destination, 'common.json'), JSON.stringify({ story, model, types16, types24 }) + '\n', 'utf8');
  return { editions, story, model, types16, types24 };
}

if (require.main === module) {
  const result = prepare(process.argv[2]);
  console.log('Prepared male/female editions: 72 questions, 36 replicate=1 questions, 6 lives each.');
  console.log(`Dimensions: ${result.model.dimensions.length}; type16 descriptions rebuilt from explicit axes.`);
}
module.exports = { prepare };
