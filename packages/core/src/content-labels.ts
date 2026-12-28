/**
 * 内容栏目常见字段的中文名（1.63 后台表单起用；1.65 起搬到 core，预渲染的 Markdown 副本也用）。
 * 没有字段表的栏目靠它显示中文；不在表里的键显示原始键名。
 */
export const LABELS: Record<string, string> = {
  slug: '地址', title: '标题', summary: '简介', date: '日期', status: '状态', fictional: '虚构声明', body: '正文', text: '文字', note: '备注',
  notes: '备注', tags: '标签', alt: '替代文字', src: '图片地址', w: '宽', h: '高', credit: '署名', caption: '说明', name: '名称', id: '编号',
  intro: '导语', items: '条目', steps: '步骤', image: '图片', cover: '封面', author: '作者', quote: '引语', quotes: '引语', reading: '读音',
  aliases: '别名', category: '分类', related: '相关', en: '英文', url: '链接', lat: '纬度', lng: '经度', tip: '拍摄提示', stops: '站点',
  no: '编号', start: '开始', end: '结束', place: '地点', host: '主办', capacity: '名额', person: '受访人', role: '身份', answer: '回答', question: '问题',
  editor: '编者按', pages: '篇目', layout: '版式', photos: '照片', groups: '分组', rubric: '评分量表', weight: '权重', score: '得分', due: '截止',
  deadline: '截止时间', organizer: '主办方', week: '周次', theme: '主题', iso: 'ISO', stock: '片种', format: '画幅', push: '推拉', lights: '光源',
  angle: '角度', power: '功率', points: '兴趣点', guides: '辅助线', palette: '配色', hex: '色值', use: '用途', lessons: '课时', assignment: '作业',
  replies: '回复', options: '选项', correct: '正确答案', explain: '解析', segments: '段落', rules: '规则', members: '成员', posts: '帖子',
  // 1.65：补齐 26 个栏目里出现过的其余字段（Markdown 副本与后台表单都用）
  editorNote: '编者按', pieces: '篇目', kind: '类型', dek: '副题', ref: '关联', images: '图片', by: '作者', duration: '时长（秒）',
  width: '宽度', height: '高度', poster: '封面帧', sources: '视频源', type: '格式', chapters: '章节', t: '时间点（秒）', cues: '字幕',
  exhibits: '展品', wall: '展墙', before: '修图前', after: '修图后', label: '标注', detail: '说明', days: '日期列表', day: '日',
  term: '学期', brief: '要求', ask: '想听的意见', reviews: '点评', scores: '评分', composition: '构图', light: '光线', color: '色彩',
  story: '叙事', comment: '评语', area: '区域', pace: '节奏', stopMinutes: '停留分钟', swatches: '色块', bio: '简介', qa: '问答',
  q: '问', a: '答', year: '年份', weeks: '周', link: '链接', href: '地址', p: '互易律指数 p', ei: '实际感光度 EI',
  process: '冲洗工艺', developer: '显影液', baseMinutes: '基准显影分钟', frames: '底片', n: '序号', subject: '拍摄对象', shutter: '快门', aperture: '光圈',
  photo: '照片', x: '横坐标', y: '纵坐标', fee: '费用', exif: '拍摄参数', camera: '相机', lens: '镜头', focal: '焦距',
  setup: '布置', lightingText: '布光说明', gear: '器材', terms: '相关术语', statement: '创作自述', works: '作品', medium: '媒介', size: '尺寸',
  servings: '份数', minutes: '用时（分钟）', ingredients: '食材', amount: '用量', unit: '单位',
  hosts: '主理人', asker: '提问者', answers: '回答', votes: '票数', accepted: '采纳', questions: '题目', member: '成员', interests: '兴趣',
  followers: '关注者', entries: '动态', at: '时间', verb: '动作', starter: '发起人', prompt: '开头提示', maxTurns: '最多段数', paragraphs: '段落',
  online: '线上', going: '报名人数', agenda: '议程', time: '时间', from: '起', pinned: '置顶', views: '浏览', likes: '点赞',
  // 1.88：正反方辩论
  motion: '辩题', side: '立场', agree: '赞同数',
  // 1.67：成员主页与成就
  joined: '加入日期', city: '所在地', stats: '参与数据', meetups: '参加活动', streak: '最长连续天数', links: '链接', avatar: '头像',
  // 1.68：社区周刊
  sections: '栏目',
  // 1.69：链接分享
  sharer: '分享者', comments: '讨论',
  // 1.70：树洞
  mood: '心情', hugs: '抱抱',
  // 1.71：互助交换
  cat: '类别', method: '方式', owner: '发布人', wants: '想换的东西', open: '进行中', interested: '感兴趣', result: '结果',
  // 1.73：社区守则与治理
  chapter: '章节号', example: '示例', actions: '处理方式', log: '本章记录', month: '月份', reports: '收到举报', removed: '已删除', warned: '已警告', dismissed: '不成立',
  // 1.74：习惯打卡
  rule: '每日要求', makeupLimit: '补卡次数', makeupWindow: '可补天数', tips: '小贴士', dates: '打卡日期',
  // 1.75：社区维基
  topic: '分类', revisions: '修订版', rev: '版本号',
  // 1.76：同城与校园
  recs: '推荐榜', tag: '帖子标签',
  // 1.77：每日一问
  hint: '提示',
  // 1.78：推荐清单
  curator: '整理人',
  // 1.79：时间胶囊
  opens: '开启日期', zone: '开启时区', letter: '信的正文',
  // 1.80：社区导航
  interest: '兴趣方向', path: '栏目入口', why: '推荐理由',
  // 1.82：笔友信
  pen: '笔名', to: '收信地', km: '距离（公里）', box: '信箱',
  // 1.83：观影追剧记录
  episodes: '总集数', rating: '评分', genres: '类型标签', review: '短评', spoiler: '防剧透长评',
  // 1.84：游戏组队
  game: '游戏名', platform: '平台', rank: '段位', slots: '队伍人数', tz: '时区', startsAt: '开始时间',
  // 1.85：心愿墙
  nick: '许愿人昵称', granted: '是否已实现', helper: '帮忙的人',
  // 1.86：线上自习室
  focus: '每轮专注分钟', rest: '每轮休息分钟', rounds: '轮数', when: '开放时段', goals: '今日目标',
  // 1.89：新人引导
  audience: '适合谁', buddy: '结伴人', buddyLine: '结伴人的一句话',  // 1.90：年度回顾
  highlights: '年度大事', thanks: '致谢对象', thanksLine: '致谢的话', value: '数值',
  // 1.96：图书漂流
  book: '书名', bookAuthor: '作者', genre: '类别', condition: '品相', hops: '漂流记录', holder: '持书人', mode: '漂流方式',
  // 1.97：探店笔记
  venue: '店名', price: '人均档位', vibe: '氛围', visits: '到店记录', dish: '点了什么', who: '同行',
  // 1.98：每周复盘（pace / mood / weeks 沿用已有的名称）
  goal: '复盘主题', scope: '范围', reminder: '给自己的提醒', done: '这周做了什么', learned: '收获', next: '下周打算',
  // 1.99：经验帖（steps / hint / category 沿用已有的名称）
  scene: '场景', effort: '难度', verdict: '效果', pitfall: '最大的坑', doing: '怎么做的', outcome: '结果',
  // 1.100：里程碑墙（mood / thanks / intro / theme / scene 沿用已有的名称）
  scale: '分量', did: '做了什么', felt: '感受', plan: '下一步',
  // 1.101：学习搭子（subject / place / pace / mode / did / plan 沿用或新增）
  offer: '我能带给搭子的', gain: '收获',
  // 1.102：歌单分享（theme / scene / vibe / next 沿用已有的名称）
  song: '曲名', pitch: '适合谁听', energy: '热度', moment: '时刻', tracks: '曲目',
  // 1.103：旅行小账（tip / days / day / who 沿用已有的名称）
  warn: '避坑提示', fit: '适合谁去', legs: '行程',
  dest: '目的地', stay: '住处', spend: '花费', budget: '花费档', ride: '出行方式', spot: '去了哪',
  // 1.104：运动记录（place / felt / fit 沿用已有的名称）
  aim: '目标', intensity: '强度', slot: '时段', move: '动作', reps: '量', sets: '训练',
  // 1.105：养宠小记（felt / fit / intro 沿用已有的名称）
  pet: '宠物名字', nest: '住处', temper: '性格', feed: '喂养方式', happening: '事件', care: '照料', diary: '小记',
  // 1.106：诗歌角（theme / place / mood / felt / fit / intro 沿用已有的名称）
  rhyme: '韵脚', couplet: '诗句', imagery: '意象', stanzas: '诗节',
  // 1.107：志愿与公益（place / pace / felt / fit / intro 沿用已有的名称）
  cause: '事由', bring: '物资', task: '任务', skill: '技能', shifts: '班次',
  // 1.108：实习求职经验（role / result / felt / fit / intro 沿用已有的名称）
  field: '行业', stage: '阶段', lesson: '收获',
  // 1.109：线下约局（area / bring / felt / fit / intro 沿用已有的名称）
  activity: '玩什么', rhythm: '频率', seats: '席位', play: '玩法', meets: '场次',
  // 1.114：代码片段（name / tags / intro / pieces / explain 沿用已有的名称）
  lang: '语言', level: '难度', caveat: '用之前注意', code: '代码',
};
