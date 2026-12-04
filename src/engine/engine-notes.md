# 数据与纯函数引擎交付说明

## 接口与运行环境

运行时全部使用 CommonJS、本地静态 require，无 DOM、第三方依赖、随机数、时钟、存储和网络调用。输入不变更，重复调用可重算；没有隐藏的会话状态。

- `src/data/index.js`：`{ editions: { male: { lives, questions }, female: { lives, questions } }, story, model, types16, types24 }`。每版六个人生、72题；36题必须用 `questions.filter(q => q.replicate === 1)`，不能直接取前36题。每个 life 保留原字段，补齐 `id/name/background/partner_name/partner_profile`。
- `score(questions, answers)`：`answers` 为 `{ [question_id]: choice_id | null }`。返回约定的 `answered/expected/coverage/confidence/scores/insufficient/axes/mixed/type16/candidates16/type24/candidates24/evidence/byLife`。
- `relationship(questions, answers, lifeId)`：只返回六项0–100状态。
- `ending(questions, answers, lifeId)`：返回 `{ id, title, text, kind }`。每个人生有 `_together`、`_space`、`_open` 三个 `kind: 'regular'` 结局和 `_hidden` 隐藏结局；证据尚不足时返回 `_pending`，`kind: 'pending'`，不计作第五种正式结局。
- `feedback(question, choice, previousQuestions, answers)`：choice 可为该题选项对象或 choice_id；返回 `{ speaker, text, memory }`。text 仅为反应文案，已经移除“你选择了……”复述；memory 为字符串，无历史时是空串。
- `nextQuestion(questions, questionId)`：返回所选题单内、同一人生的下一真实题号；该人生结束或题号未知时为 null。

## 计分约定

问题列表按 question_id 去重，首条有效题目定义生效。答案只读取自身属性和合法字符串 choice_id，未知选项、null、继承属性和题单之外的答案忽略。同键覆盖只保留最终答案，不会累计。

`expected` 是去重后的实际题单长度，`answered` 是合法选择数，`coverage=answered/expected`，空题单为0。九维分别只把有限且处于0–4的数值计入分母：`score=25*sum(valid)/count(valid)`。缺失值不当作0；一个维度没有数值时返回 null。非法向量字段不影响其他维度的有效分母。

`insufficient` 为布尔值：任一维度有效观测不足题单60%，或者不足两次观测时为 true。此时两套类型及候选均不分类（null/空数组），仍可显示已有维度分数和原始轴值。源题均设计为九维全覆盖；缺失向量视为缺失观测，不减少预期题量。每人生分数也各用自身有效观测分母。

四轴严格采用：A=(closeness+100-autonomy)/2，B=reassurance，C=communication，D=(commitment+100-flexibility)/2。原型切点为50，45和55及其中的值均为混合区。`mixed` 表示至少一个已知轴处于混合区；混合轴同时保留高低候选，非混合轴依显式 axes 的0/1筛选。唯一候选才填写 type16。

24型按模型中六个策略组、四个修饰组的维度均值计算。分别保留距离组内最高分不超过5分的策略/修饰，取对应组合；仅唯一组合填写 type24。5分并列阈值为此原型的明确实现选择，未经常模校准。

`confidence` 是0–1的**原型描述指标**：coverage × 九维平均一致性；每维一致性为 `max(0,1-populationSD(有效0..4值)/2)`，不足两次观测为0。它不是准确率、置信区间、心理测量信度或诊断概率；跨情境差异也会降低此指标。36题与72题数值相同不代表测量精度相同。展示名称见 `model.prototype.confidence_label`。

evidence 只引用实际有效选择，尽量选不同人生的例子，单人生可引用不同题；不从某个选项推断未发生的行为。byLife 的分数、answered、expected 可用于展示情境差异。

## 源数据修订与16型差异

读取并依据研发包 `data/scoring_model.json`、docs/02、03、05、07。原模型 per_choice 文案误写8维，实际向量为9维，已更正文案。

女生版从男版全字段深复制，替换六位对象：林知夏→林知远、苏晴→苏言、许念→许辰、夏禾→夏屿、沈知夏→沈知行、叶青→叶川；正文“她”改为“他”，再按版本配置写入玩家及对象性别字段。已审阅全部72题正文/提问/标题及288个选项：本源版本所有“她”均指恋爱对象，没有指向母亲、林雪、林可的待保护“她”。原有“他”不变，特别保留 L3_S4_Q2/B 指向男性发小的“他”。以后改题库需重新审校这一假设。评分向量与原关系效果两版逐项完全一致。

移除重复的 image_prompt 和 measurement_note，向量、关系效果、题号、阶段、replicate、题目正文、选项等保留。构建脚本 `node scripts/prepare-data.cjs [源包目录]` 可确定重建 male.json、female.json、common.json；默认源包是项目同级的研发包。运行时不读取源包。手工行为与反馈表不会被脚本覆盖。

源16型存在文字与轴冲突，例如 T01 axes=0000，原 description 却描述靠近、回应、沟通、规划；T16 axes=1111，原文却描述弹性探索。不能用原描述倒推轴，也不能按名称重排类型。本模块保留 type_id、name、显式 axes，把 description/tagline 改成轴对应的中性文字，删除通用且缺乏证据的 strengths 等内容，并标记 `description_source: 'explicit_axes'`、`legacy_name: true`。原名称仅是历史档案标签，仍可能有语义偏差，不作为解释依据。

**集成审校记录：报告不直接展示类型 description；图鉴读取本模块导出的 description，因而显示轴对应的中性解释。** 历史类型名称仍可能与轴含义有偏差，不将名称用作解释依据。源研发包没有被改写。

## 剧情状态与结局条件

原选项通常只含 intimacy、trust、conflict_debt，且存在按选项字母模板赋值的痕迹。本引擎保留这些源效果，但结局不按字母或人格高分判断，也不把信任分高视为对方同意。

统一初值：intimacy=30、trust=40、commitment=20、conflict_debt=10、autonomy_balance=50、life_pressure=50。各人生初值相同，职业和家庭资源不直接决定状态。按 lifeId 取有效答案，将效果累计后统一截断0–100，确保重算与输入顺序无关。

`src/data/behaviors.js` 对288个实际选项逐项显式编码：o=表达/倾听、b=边界/同意、p=具体安排、r=补救、t=试行/复盘、s=空间/观察、u=尚未解决的议题、x=拒绝某种关系安排。s 本身不等于回避；u 也不是道德评价。编码与 personality_vector 无关。

对于原效果未提供的状态，补充：commitment = 2×p + t − 2×x；autonomy_balance = 2×b + s；life_pressure = 2×u − p − r。若源效果已为该状态提供有限数值，则使用原值，不重复叠加。其余未提供的状态增量为0。

正式结局要求本人生有效选择覆盖至少60%，且 S1–S6 各有至少一个有效选择。随后依以下顺序判定：

1. 隐藏：满足下表全部锚点、没有x、u数量<2，且实际 trust≥44、conflict_debt≤12、autonomy_balance≥52。
2. 未定的下一页：存在x；或 u≥2且（conflict_debt≥12或trust<44）；或 u≥1且conflict_debt≥20且trust<44。x表达真实拒绝，不被好感或信任分覆盖。此结局不强行宣告分手。
3. 共同续写：S6至少一个p、全程至少三个含p的选择，且实际 trust≥44、conflict_debt≤14。
4. 各有步调：其余已满足阶段覆盖的路径，保留观察、沟通和不同节奏的空间。

所有隐藏锚点均为该阶段 `Q1/replicate=1`，因此短长版都可达。“B或D”表示选其中之一。

| 人生 | S3 | S4额外条件 | S5 | S6 |
| --- | --- | --- | --- | --- |
| L1 | D：节奏/空间 | 无 | D：明确日程规则 | D：信息与共同决策时间 |
| L2 | D：共同决定见家人 | 无 | D：共同面对外部压力 | B或D：支持职业/试行复盘 |
| L3 | B：期待/边界 | 无 | B或D：尊重选择/收集信息 | D：阶段试行复盘 |
| L4 | B：关系期待 | 无 | A或C：沟通联系需要 | B：项目期限与复评 |
| L5 | D：时间与风险底线 | 无 | D：不承诺无法兑现的安排 | B或D：慢增长/专业评估 |
| L6 | B或D：渐进基础/现实知情 | D：拓展照护支持 | D：价值与现实安排 | C或D：可执行照护/试行复盘 |

阈值和补充效果都是可审计的剧情原型设计，不宣称已验证的现实关系规律。测试使用真实题目证明六个人生在36/72两套题单下四类结局全部可达，也存在完全不选A的“共同续写”路径。

## 反馈与节点

反馈遵从选项的具体行为与场景。L1–L3共144个选项具有逐项手写反应，L4–L6使用场景标题与逐项行为标签对应的反应模板；没有运行时生成式文案。L5合伙人讨论由王凯发声；L3对朋友的回应使用旁白。调查隐私的四个分支均明确侵犯与补救，不以家族惯例或关系分数合理化，也不自动替对象原谅或同意。

memory 只读取同一人生、当前题之前、实际有有效答案的最近一题。它明确区分“当时选择了某个承诺”和“已经兑现”，不会引用未来题或其他人生，更不会把玩家的选择当作对方已经同意。

源 next_node 全为 `_NEXT` 占位。本实现明确顺序汇流：选项→对应即时反馈→所选题单下一题，没有虚构支线节点。生成的 next_node 是72题序列中的真实题号；36题必须使用 nextQuestion 或筛选后数组顺序，不能跟随指向Q2的72题链接。本人生末题的 next_node 为 null，由主端决定结算后返回人生列表或进入下一人生。

## 验证

`node --test test/engine.test.cjs` 为17项关键规则测试；覆盖空答卷、0/4极值、全部16轴组合、45/55边界、有效分母与60%门槛、缺失/非法向量、重复键、24型并列、置信指标、男女等值、36/72、证据追溯、六状态重算、全部结局可达、状态与行为共同判定、隐私反馈和真实顺序汇流。浮点非整数均值以1e-10容差比较。

完整项目验证使用 `npm test`，包含主端已有platform测试。该文件只说明数据/引擎范围，不代替主端独立盲玩记录。
