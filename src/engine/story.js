'use strict';

const { story } = require('../data');
const behaviors = require('../data/behaviors');
const replies = require('../data/replies');
const { records, chosen, uniqueQuestions, finite, clamp, position } = require('./input');
const keys = ['intimacy', 'trust', 'commitment', 'conflict_debt', 'autonomy_balance', 'life_pressure'];

function tagsFor(question, choice) {
  return behaviors[question.question_id] && behaviors[question.question_id][choice.choice_id] || [];
}

function localRows(questions, answers, lifeId) {
  return records(questions, answers).filter(row => row.question.life_id === lifeId);
}

function relationship(questions, answers, lifeId) {
  const state = { ...story.initial_relationship };
  for (const { question, choice } of localRows(questions, answers, lifeId)) {
    if (!choice) continue;
    const effect = choice.relationship_effect || {};
    const tags = tagsFor(question, choice);
    const has = tag => tags.indexOf(tag) !== -1;
    // These three states are absent from the original choice effects. Their
    // supplements describe the recorded behavior, not personality scores.
    const supplement = {
      commitment: (has('p') ? 2 : 0) + (has('t') ? 1 : 0) - (has('x') ? 2 : 0),
      autonomy_balance: (has('b') ? 2 : 0) + (has('s') ? 1 : 0),
      life_pressure: (has('u') ? 2 : 0) - (has('p') ? 1 : 0) - (has('r') ? 1 : 0)
    };
    keys.forEach(key => { state[key] += finite(effect[key]) ? effect[key] : supplement[key] || 0; });
  }
  // Clamp the aggregate once, so answer insertion order and replay order cannot
  // change the result. Inputs and source data are never mutated.
  keys.forEach(key => { state[key] = clamp(state[key]); });
  return state;
}

// Each hidden route combines a stated boundary, a conflict response and a future
// arrangement. All anchor questions are replicate=1, so both forms can reach it.
const hiddenRoutes = {
  L1: [['S3', 'D'], ['S5', 'D'], ['S6', 'D']],
  L2: [['S3', 'D'], ['S5', 'D'], ['S6', 'BD']],
  L3: [['S3', 'B'], ['S5', 'BD'], ['S6', 'D']],
  L4: [['S3', 'B'], ['S5', 'AC'], ['S6', 'B']],
  L5: [['S3', 'D'], ['S5', 'D'], ['S6', 'BD']],
  L6: [['S3', 'BD'], ['S4', 'D'], ['S5', 'D'], ['S6', 'CD']]
};
const lifeThemes = {
  L1: '日程、异地与能够兑现的见面', L2: '家族期待、隐私与彼此的职业',
  L3: '故乡、家人和各自想去的地方', L4: '旅行、联系频率与共同生活的基地',
  L5: '创业风险、时间和生活底线', L6: '照护责任、工作与可承担的生活'
};
const hiddenTitles = { L1: '日历之外的约定', L2: '姓氏之外的两个人', L3: '故乡也有远方', L4: '流动的共同坐标', L5: '理想之外的底线', L6: '一起拓宽的生活' };

function ending(questions, answers, lifeId) {
  const all = localRows(questions, answers, lifeId);
  const valid = all.filter(row => row.choice);
  const stages = new Set(valid.map(row => row.question.stage_id));
  const partner = all.length && all[0].question.partner_name || '对方';
  const theme = lifeThemes[lifeId] || '彼此的期待与现实安排';
  if (!all.length || valid.length / all.length < 0.6 || ['S1', 'S2', 'S3', 'S4', 'S5', 'S6'].some(stage => !stages.has(stage))) {
    return { id: `${lifeId}_pending`, title: '故事仍在继续', kind: 'pending', text: '还没有足够的阶段选择来形成这一段人生的结局。你可以继续，也可以保留尚未作答的部分。' };
  }
  const selected = {};
  valid.forEach(row => { selected[row.question.question_id] = row.choice.choice_id; });
  const tags = valid.flatMap(row => tagsFor(row.question, row.choice));
  const state = relationship(questions, answers, lifeId);
  const unresolved = tags.filter(tag => tag === 'u').length;
  const declined = tags.includes('x');
  const hidden = hiddenRoutes[lifeId] && hiddenRoutes[lifeId].every(([stage, choices]) => {
    const answer = selected[`${lifeId}_${stage}_Q1`];
    return typeof answer === 'string' && choices.includes(answer);
  });
  if (hidden && !declined && unresolved < 2 && state.trust >= 44 && state.conflict_debt <= 12 && state.autonomy_balance >= 52) {
    return { id: `${lifeId}_hidden`, title: hiddenTitles[lifeId], kind: 'hidden',
      text: `这一次，你没有只在终点谈未来：在关系定义、分歧和重大选择里，你都留下了具体的边界或安排。围绕${theme}，你和${partner}的故事多了一条可以检验、可以修改的路线。约定还需要在日后兑现，对方也始终保有自己的选择。` };
  }
  if (declined || (unresolved >= 2 && (state.conflict_debt >= 12 || state.trust < 44)) ||
      (unresolved >= 1 && state.conflict_debt >= 20 && state.trust < 44)) {
    return { id: `${lifeId}_open`, title: '未定的下一页', kind: 'regular',
      text: declined
        ? `你说明了此刻不愿进入某种关系安排。${partner}的期待也需要被认真对待。故事在这里保留开放的下一页：继续了解、改变约定或各自前行，都需要双方重新选择；没有人因暂缓关系而失去价值。`
        : `关于${theme}，有不止一个问题仍被留到以后。你与${partner}尚未写下共同答案。这一页停在等待再谈的地方，既不替任何人宣布分手，也不把沉默当作同意。` };
  }
  const futurePlans = valid.some(row => row.question.stage_id === 'S6' && tagsFor(row.question, row.choice).includes('p'));
  const planCount = valid.filter(row => tagsFor(row.question, row.choice).includes('p')).length;
  if (futurePlans && planCount >= 3 && state.trust >= 44 && state.conflict_debt <= 14) {
    return { id: `${lifeId}_together`, title: '共同续写', kind: 'regular',
      text: `关于${theme}，你多次把愿望落到可讨论的安排上。这段故事停在一张可以继续修改的计划前：${partner}的意愿与你的需要都要留下位置。计划提供了继续了解的方向，是否一起实践仍由两个人决定。` };
  }
  return { id: `${lifeId}_space`, title: '各有步调', kind: 'regular',
    text: `面对${theme}，这段故事保留了观察、独处或分步决定的余地。你与${partner}不必立即抵达同一个终点。下一次交谈可以先确认哪些期待相同、哪些需要时间；留白也可以是一种清楚说出的安排。` };
}

function feedback(question, choice, previousQuestions, answers) {
  if (!question) return { speaker: '旁白', text: '这一页尚未载入。', memory: '' };
  const choiceId = typeof choice === 'string' ? choice : choice && choice.choice_id;
  const selected = chosen(question, { [question.question_id]: choiceId });
  if (!selected) return { speaker: '旁白', text: '这一页暂时留白。跳过不会替你作出决定，也不会写入关系变化。', memory: '' };
  const tags = tagsFor(question, selected);
  const responses = {
    x: '我听到了你目前不愿作出的承诺。我也需要决定这样的关系是否适合自己，我们不用替彼此作答。',
    u: '这个问题还没有谈完。我希望之后能知道你的真实打算，而不是把暂时没有答案理解成彼此已经同意。',
    r: '我愿意听你把补救说具体。我的感受不会立刻消失，是否改变还要看之后的行动。',
    b: '可以把各自能接受和不能接受的部分说清楚。涉及我的隐私、时间与选择，需要先征得我的同意。',
    t: '先试一段时间也可以成为讨论的起点。我们还需要约好何时回顾，以及任何一方不适应时怎么办。',
    p: '这个安排值得具体谈谈。我也有自己的时间和条件，我们可以逐项看看是否都能接受。',
    s: '我听到了你需要空间或时间。我们可以保留不同节奏，也把下一次是否联系说清楚。',
    o: '我听到了你的想法，也想说说自己的感受。一次表达可以开启谈话，不必马上替关系下结论。'
  };
  const priority = ['x', 'u', 'r', 'b', 't', 'p', 's', 'o'];
  let response = responses[priority.find(tag => tags.includes(tag))] || '这个选择已经记下；对方的感受和意愿仍需要进一步了解。';
  const authored = replies[question.question_id];
  if (authored && authored['ABCD'.indexOf(selected.choice_id)]) response = authored['ABCD'.indexOf(selected.choice_id)];
  else response = `关于「${question.title || '这一刻'}」，${response}`;
  const earlier = records(previousQuestions, answers).filter(row => row.choice && row.question.life_id === question.life_id && position(row.question) < position(question));
  earlier.sort((a, b) => position(a.question) - position(b.question));
  const last = earlier[earlier.length - 1];
  const memory = last ? `此前在「${last.question.title}」中，你选择了「${last.choice.text}」；这是选择记录，不代表约定已经兑现。` : '';
  if (question.edition === 'female' && question.life_id === 'L3') response = response.replace(/许念/g, '许辰');
  const narrator = question.question_id === 'L3_S4_Q2' && ['B', 'D'].includes(selected.choice_id);
  return { speaker: narrator ? '旁白' : question.question_id === 'L5_S4_Q2' ? '合伙人王凯' : question.partner_name || '对方',
    text: response, memory };
}

// Resolve against the actual selected form, never follow the source _NEXT stub.
function nextQuestion(questions, questionId) {
  const list = uniqueQuestions(questions);
  const index = list.findIndex(question => question.question_id === questionId);
  if (index < 0) return null;
  const next = list[index + 1];
  return next && next.life_id === list[index].life_id ? next.question_id : null;
}

module.exports = { relationship, ending, feedback, nextQuestion };
