'use strict';
const {score}=require('./scoring');
const behaviorTags=require('../data/behaviors');

const outline=[
 ['人格总览','你在爱情里是什么样的人'],
 ['核心偏好','怎样的亲密，让你最自在'],
 ['行为模式','喜欢一个人以后，你会怎样做'],
 ['思维逻辑','你怎样读懂对方的心意'],
 ['内在需要','什么让你真切地感到被爱'],
 ['压力与冲突','当你受伤，两个人之间会发生什么'],
 ['优势与盲点','你带给关系的礼物，以及容易发生的误解'],
 ['相处与成长','怎样爱你，你又可以怎样表达自己']
];
// Editorial interpretations of explicitly coded choices, not clinical traits.
const styles={
 p:{
  summary:'你会把在乎放进可以兑现的安排里，让靠近有一个落点。',
  behavior:'在这些情境中，你较常把心意化成具体安排：把时间说清楚，把遇到的难题放到两个人面前一起商量。别人比较容易知道，你准备怎样参与这段关系。',
  meaning:'你可能不只看一句承诺说得多动听，也看它之后有没有下一步。一次计划改变未必等于不在乎；对方是否继续提出时间和办法，可能更影响你的判断。',
  need:'这些选择可能指向一种期待：自己被放进对方的生活安排。让你安心的，或许不是每件事都照计划发生，而是变化出现后，对方仍记得为你留一个位置。',
  gift:'你能把模糊的愿望变成可以一起行动的事，让两个人少一些猜测。',
  cost:'但安排得周全，有时也会让对方以为你只需要配合，没察觉你也想听见一句主动的邀请。',
  self:'“这次我可以安排，但我也很期待你主动约我。你有没有想一起做的事？”',
  partner:'主动提出一次见面的时间和想做的事，让对方知道，这段关系也在你的计划里。',
  cycle:'你可能先试着把问题变成一个方案。对方若还在表达委屈，可能觉得感受被跳过，于是说得更重；你又可能更急着解释安排。',
  reopen:'如果对方先承认这次变化对你的影响，再一起定下一个能兑现的下一步，你可能更愿意重新靠近。'
 },
 b:{
  summary:'你在意彼此靠近时，也能保有自己的意愿与边界。',
  behavior:'在这些情境中，你较常先问清意愿，再决定公开多少、帮到哪里或怎样共同生活。你给出的关心里，通常会为对方保留选择。',
  meaning:'你可能会从“有没有先问过我”来理解一份心意。同样是帮助，经过商量的支持与直接替你决定，可能在你心里有很不一样的分量。',
  need:'这些选择可能指向一种被尊重的期待：你的迟疑不必被催促，你说不时，连接也不会立刻消失。有人愿意先听清你的意愿，可能比替你解决一切更让你感到被理解。',
  gift:'你会给两个人留出表达不同意愿的位置，相处不必靠默认或勉强。',
  cost:'但你自己想靠近时也可能习惯先留余地，对方有时只看到了距离，没看见邀请。',
  self:'“我想保留这部分空间，也想和你亲近。我们能不能一起找个舒服的方式？”',
  partner:'在替对方安排之前先问一次意愿；对方拒绝某种方式时，也给另一种靠近留下机会。',
  cycle:'你可能先把不能接受的部分说出来。对方若把边界听成拒绝整段关系，可能更急着求证；你则可能为了守住空间，说得更坚决。',
  reopen:'如果对方愿意停止越界、先问你能接受什么，而不要求立刻恢复亲密，你可能更愿意继续谈。'
 },
 o:{
  summary:'你会通过交流靠近一个人，也愿意让自己的想法被听见。',
  behavior:'在这些情境中，你较常用交流打开关系：表达好感、问问对方的近况，或把自己的难处说出来。你让对方有机会了解你，也给对话留了入口。',
  meaning:'你可能会留意，对方是否愿意接住一次认真表达。意见不同未必就是疏远；愿不愿意听完、回应具体说了什么，可能更影响你怎样理解这次交流。',
  need:'这些选择可能指向一种被听见的期待。你或许不需要对方马上赞同或给出答案，而是希望对方记得你为什么在意，并愿意在你说到一半时继续留下。',
  gift:'你愿意把心意带进对话，让关系有机会从猜测走向了解。',
  cost:'但当对方需要安静整理时，你期待的回应可能来得更快；你以为在靠近，对方却可能感到被催促。',
  self:'“这件事对我很重要。我想听你怎么想，也可以等你准备好再谈。”',
  partner:'先回应对方具体说出的感受，再谈自己的看法；需要暂停时，约好回来继续的时间。',
  cycle:'你可能想当场说清楚。对方若一时答不上来，可能先沉默；你把沉默理解为没被听见，便说得更多，对方又可能退得更远。',
  reopen:'如果对方先回应你最在意的那一句，并明确什么时候愿意继续谈，你可能就不必急着把所有话一次说完。'
 },
 s:{
  summary:'你愿意给关系一点时间，让靠近跟得上自己的节奏。',
  behavior:'在这些情境中，你较常保留观察或独处的空间，再决定投入多少。你不急着把所有事定下来，而是让相处逐步发生。',
  meaning:'你可能更愿意从一段时间里的持续表现理解心意，而不只凭某次热烈的表达。对方是否尊重节奏、之后仍愿意联系，可能是你会留意的线索。',
  need:'这些选择可能指向一种不被催赶的期待：你可以慢一点，也仍然值得等待。如果对方能记得你需要时间，同时把关心清楚地留在那里，你可能更容易放松。',
  gift:'你给关系留出消化和调整的余地，不必在一时情绪里决定所有事。',
  cost:'但没有说出口的想念也可能被一起藏起来，对方容易把等待理解成不想继续。',
  self:'“我需要一点时间，但不是不想理你。我们明晚再聊，可以吗？”',
  partner:'尊重一段明确的缓冲时间，并按约定再次联系；让等待有边界，也有回应。',
  cycle:'你可能先拉开一点距离整理自己。对方若不知道这段安静要持续多久，可能更频繁追问；你又可能为了喘口气，退得更远。',
  reopen:'如果对方给你一段约好的缓冲，而你也明确表示还愿意回来谈，重新靠近可能会容易一些。'
 },
 t:{
  summary:'你愿意边相处边调整，让承诺留有共同商量的空间。',
  behavior:'在这些情境中，你较常提出试一段时间、再回来看看。你愿意行动，也会给两个人保留修订安排的机会。',
  meaning:'你可能不把调整本身看作退缩，而更看重两个人是否愿意一起回顾。同一个计划能否容纳新的现实，可能是你理解这份承诺的重要部分。',
  need:'这些选择可能指向一种可以一起变化的期待。你希望自己说出新的想法时，对方不急着把它理解成反悔，而愿意看看你经历了什么。',
  gift:'你能为关系找到试行的办法，让很大的决定有机会拆成可以体验的小步。',
  cost:'但如果下一次回顾没有约定，对方可能不知道这份安排何时才会稳定下来。',
  self:'“我们先这样试一个月，到时都说说哪里舒服、哪里需要改。”',
  partner:'愿意一起试行，也记得约好的回顾时间；让调整成为双方参与的事。',
  cycle:'你可能想先换一个办法试试。对方若此刻更需要确定，可能把试行听成不愿承诺；你又可能觉得自己没有调整的余地。',
  reopen:'如果对方愿意一起确定试行的边界和回顾时间，你可能更愿意把新的安排认真试下去。'
 },
 r:{
  summary:'你会留意关系受到的影响，也愿意寻找修补的办法。',
  behavior:'在这些情境中，你较常回应失约或误会带来的影响，再提出补救。你不会只让事情停在解释原因，而是尝试给关系一个后续。',
  meaning:'你可能会从一个人怎样面对失误来理解心意。是否承认影响、是否记得之后做出改变，可能比一句“我不是故意的”更有分量。',
  need:'这些选择可能指向一种感受被认真对待的期待。你希望失望不被一句道理抹掉，而是有人看见这件事为什么会让你难过，并愿意陪你把它修好。',
  gift:'你愿意为关系中的影响负责，也给不完美的相处留下修复的可能。',
  cost:'但如果你总是先提出补救，对方可能渐渐习惯由你收拾局面，忽略了你也需要被照顾。',
  self:'“我愿意一起修好这件事，也需要知道你准备怎样参与。”',
  partner:'具体承认造成的影响，再兑现一个小的修复动作，不把全部重建工作留给对方。',
  cycle:'你可能先试着补救。对方若仍未消气，可能暂时拒绝；你又可能以为努力没有被看见，急着证明自己已经做得够多。',
  reopen:'如果对方能承认你的修复意愿，同时说清还有哪里受伤，你可能更容易继续投入，而不是急着结束这次争执。'
 },
 u:{
  summary:'有些决定，你会先留到以后，等自己有余力再面对。',
  behavior:'在这些情境中，你较常先处理眼前的事，把关系中的某些问题留到以后。这给了你暂时的余地，但你的打算也可能还没有被对方知道。',
  meaning:'这些选择里，你可能还没有准备好用一次回应确定整段关系。现在的沉默究竟是在等待、犹豫还是不愿继续，需要由你补充，题目不能替你决定。',
  need:'这些选择还不足以直接说明你希望怎样被爱。可以试着回想：在那些想把问题放一放的时刻，你更需要休息、理解，还是有人陪你把难处拆小？',
  gift:'你会注意自己当下能承担多少，不一定急着作出尚无把握的承诺。',
  cost:'但如果没有说明何时再谈，对方可能只能猜测，甚至把留白理解成已经有了答案。',
  self:'“我现在还没想好。不是让你一直等，我想在周末给你一个更清楚的回应。”',
  partner:'问清对方需要的是时间、帮助还是退出讨论的空间，再决定自己能接受怎样的等待。',
  cycle:'问题被留到以后时，对方可能继续追问。你可能觉得眼前压力更大，于是再次推迟；对方又可能因此更担心。',
  reopen:'如果两个人能先约定一个愿意回来谈的时间，并把问题缩小到眼前一步，重新进入对话可能更容易。'
 },
 x:{
  summary:'你会认真分辨，自己是否愿意进入对方期待的关系。',
  behavior:'在这些情境中，你会把暂时不愿接受的关系安排说出来。你没有仅为了维持亲近，就答应自己尚不愿意承担的事。',
  meaning:'你可能会区分“喜欢这个人”与“接受这份关系安排”。不接受某个承诺，未必等于否定全部心意；这两件事对你可能需要分别讨论。',
  need:'这些选择可能指向一种意愿被尊重的期待。即使答案暂时不同，你也希望两个人可以把它说清楚，而不靠内疚或压力换取同意。',
  gift:'你愿意让真实意愿进入关系，减少勉强答应之后才出现的误解。',
  cost:'但如果只说不能接受什么，对方可能还不知道你是否愿意以另一种方式继续靠近。',
  self:'“这份安排我现在不能答应。我愿意把原因说清楚，也听听你的选择。”',
  partner:'认真听清拒绝的具体对象，尊重答案，同时表达自己能够接受的关系边界。',
  cycle:'你说出不愿接受的安排后，对方可能试着说服你。你可能把说服感受为压力，语气变得更坚决，对方又可能听成全面拒绝。',
  reopen:'如果对方先停止说服，愿意分别听清意愿与边界，你可能更愿意继续说明自己的想法；继续交往仍需要双方同意。'
 }
};
const priority=['p','o','b','s','t','r','u','x'];
function tagRows(rows,tag){return rows.filter(r=>r.tags.includes(tag));}
function strongest(rows){return priority.map((tag,index)=>({tag,index,rows:tagRows(rows,tag)})).sort((a,b)=>b.rows.length-a.rows.length||new Set(b.rows.map(r=>r.q.life_id)).size-new Set(a.rows.map(r=>r.q.life_id)).size||a.index-b.index)[0].tag;}
function reference(row){return {questionId:row.q.question_id,choiceId:row.choice.choice_id,lifeId:row.q.life_id,title:row.q.title,choiceText:row.choice.text};}
function buildReport(questions,answers,kind=16,notes={}){
 if(![16,24].includes(kind))throw new Error('Unknown report kind');
 if(!Array.isArray(questions)||![36,72].includes(questions.length)||!answers||typeof answers!=='object')return null;
 if(new Set(questions.map(q=>q.question_id)).size!==questions.length)return null;
 const lifeIds=[...new Set(questions.map(q=>q.life_id))];
 if(lifeIds.length!==6||lifeIds.some(id=>{const qs=questions.filter(q=>q.life_id===id);return qs.length!==questions.length/6||new Set(qs.map(q=>q.stage_id)).size!==6;}))return null;
 const rows=[];
 for(const q of questions){if(!Object.prototype.hasOwnProperty.call(answers,q.question_id))return null;const choice=q.choices.find(o=>o.choice_id===answers[q.question_id]);if(!choice)return null;rows.push({q,choice,tags:(behaviorTags[q.question_id]||{})[choice.choice_id]||[]});}
 const result=score(questions,answers),candidates=kind===16?result.candidates16:result.candidates24,exact=kind===16?result.type16:result.type24;
 const archetype={name:exact?exact.name:'交织同行者',mixed:!exact,candidates:candidates.map(t=>t.name)};
 const used=new Set();
 function pick(pool,count=2){const sorted=[...pool].sort((a,b)=>Number(used.has(a.q.question_id))-Number(used.has(b.q.question_id)));const selected=[],seen=new Set();for(const row of sorted){if(seen.has(row.q.life_id))continue;selected.push(row);seen.add(row.q.life_id);if(selected.length===count)break;}for(const row of sorted){if(selected.length>=count)break;if(!selected.includes(row))selected.push(row);}selected.forEach(r=>used.add(r.q.question_id));return selected;}
 function group(stages){return rows.filter(r=>stages.includes(r.q.stage_id));}
 const overall=strongest(rows),style=styles[overall];
 const noteSource=notes&&typeof notes==='object'&&!Array.isArray(notes)?notes:{};
 const sections=outline.map(([label,title],i)=>{const id=String(i+1).padStart(2,'0');return {id,label,title,paragraphs:[],items:[],evidence:[],note:Object.prototype.hasOwnProperty.call(noteSource,id)&&typeof noteSource[id]==='string'?noteSource[id].slice(0,600):''};});
 const opening=pick(tagRows(group(['S1','S2','S4']),overall).length?tagRows(group(['S1','S2','S4']),overall):group(['S1']),1)[0];
 sections[0].paragraphs=[style.summary,`在游戏的「${opening.q.title}」里，你选择了「${opening.choice.text}」这个小片段，让你的靠近方式有了具体的样子。`];sections[0].evidence=[reference(opening)];
 function preference(value,low,high,middle){return value>55?high:value<45?low:middle;}
 sections[1].items=[
  {label:'你喜欢怎样靠近？',text:preference(result.axes.A,'你更愿意各自保留生活，再慢慢把彼此放进来。','你更喜欢分享日常，在一起做些事的过程中靠近。','你既想分享日常，也需要自己的空间，会随情境调整距离。')},
  {label:'什么让你安心？',text:preference(result.axes.B,'没有立即得到明确回应时，你通常愿意再看一段时间。','清楚的回应和说到做到，会让你更容易安下心。','你有时需要明确回应，有时愿意先观察接下来的行动。')},
  {label:'分歧出现时，你喜欢什么时候谈？',text:preference(result.axes.C,'你倾向先整理感受，再找合适的时间把话说清。','你倾向尽早把分歧放到桌面上，边说边寻找办法。','你会看双方的状态，有时当场谈，有时先留一点缓冲。')},
  {label:'关于未来，你希望提前商量到什么程度？',text:preference(result.axes.D,'你愿意先相处、先体验，再根据变化调整下一步。','你更愿意提前谈谈时间、责任和共同生活的安排。','你想知道大致方向，也愿意为变化保留可以调整的部分。')}
 ];
 const actionRows=group(['S1','S2','S4']),actionTag=strongest(actionRows),actionMatches=tagRows(actionRows,actionTag),actionEvidence=pick(actionMatches,2);
 sections[2].paragraphs=[styles[actionTag].behavior];sections[2].evidence=actionEvidence.map(reference);
 const reasonRows=group(['S2','S3','S5']),reasonTag=strongest(reasonRows),reasonEvidence=pick(tagRows(reasonRows,reasonTag),2);
 sections[3].paragraphs=[styles[reasonTag].meaning];sections[3].evidence=reasonEvidence.map(reference);
 const needEvidence=pick(tagRows(rows,overall),2);sections[4].paragraphs=[style.need];sections[4].evidence=needEvidence.map(reference);
 const conflictRows=group(['S5']),conflictRow=pick(conflictRows,1)[0];
 // Interpret this concrete conflict choice; do not force the global style onto it.
 const conflictTag=['x','u','r','b','s','p','o','t'].find(tag=>conflictRow.tags.includes(tag))||overall;
 sections[5].items=[
  {label:'触动你的时刻',text:`游戏里的「${conflictRow.q.title}」：${conflictRow.q.story}`},
  {label:'你的第一步',text:`你选择「${conflictRow.choice.text}」`},
  {label:'可能的互动',text:styles[conflictTag].cycle},
  {label:'重新靠近的入口',text:styles[conflictTag].reopen}
 ];sections[5].evidence=[reference(conflictRow)];
 const giftEvidence=pick(tagRows(rows,actionTag),1),exception=pick(rows.filter(r=>!r.tags.includes(actionTag)&&r.q.life_id!==giftEvidence[0].q.life_id),1)[0];
 sections[6].paragraphs=[styles[actionTag].gift+styles[actionTag].cost];sections[6].evidence=giftEvidence.map(reference);
 if(exception){sections[6].items.push({label:'也有不同的时候',text:`而在「${exception.q.title}」里，你选择了「${exception.choice.text}」你并不只用一种方式相处；当时的处境，也值得一起放进理解里。`});sections[6].evidence.push(reference(exception));}
 else sections[6].items.push({label:'留给生活的例外',text:'这次选择比较一致。现实里有没有一次，你用了很不一样的方式？'});
 const adviceEvidence=pick(tagRows(group(['S3','S6']),overall).length?tagRows(group(['S3','S6']),overall):tagRows(rows,overall),2);
 sections[7].items=[{label:'写给你',text:style.self},{label:'写给想靠近你的人',text:style.partner},{label:'留给你的一个问题',text:'哪一段最像你？又有哪一次真实经历，让你想补上一句“但也不总是这样”？'}];sections[7].evidence=adviceEvidence.map(reference);
 return {title:'你在亲密关系里的样子',kind,archetype,sections,scores:{...result.scores},complete:true};
}
module.exports={buildReport,outline};
