/* ---------- 想改文字，只改这里 / Edit the words here ----------
   新增的汉字要重新生成字体子集：kai.woff 和 script.woff 只含页面用到的字 */
window.WORDS = {
  name: 'My Friend',
  zh: {
    go: '摇一摇', again: '再摇一次', days: n => ` · ${n} 天`,
    pre: { title: '离平安夜，还有这么久', hint: '平安夜六点，雪里会有第一句话。' },
    eve: { title: '平安夜到了', hint: '摇一摇，点亮今晚的灯。',
      lines: ['平安夜了，把今天的忙碌先放一放。', '愿你今晚有灯可看，有人可念，睡个好觉。', '等雪再落一会儿，圣诞就到了。'], big: '', sig: 'Winston' },
    till: { title: '离圣诞，还有这么久', hint: '零点一到，雪里还有一句话。' },
    xmas: { title: '送你一场雪', hint: '摇一摇，看看雪里写了什么。',
      lines: ['今晚的雪，替我先到了你那里。', '谢谢你，让这一年多了许多值得记住的时刻。', '愿新的一年，你惦记的事都有好消息。'], big: '圣诞快乐。', sig: 'Winston' },
    tease: ['雪说：再等等。', '摇也没用，时间到了才开。', '偷看的人，圣诞老人会记下来。', '摇得不错，可还是要等。', '快了快了，别急。'],
    peek: ['提前看看', '平安夜', '圣诞节', '回到现在'], load: '雪正在落下'
  },
  en: {
    go: 'Shake it', again: 'Shake again', days: n => ` · ${n} day${n > 1 ? 's' : ''}`,
    pre: { title: 'Until Christmas Eve', hint: 'At six on Christmas Eve, the snow has something to say.' },
    eve: { title: "It's Christmas Eve", hint: 'Shake it to light a candle.',
      lines: ["It's Christmas Eve. Let today's rush wait a while.", "May you have warm lights, someone to think of, and a good night's sleep.", 'A little more snow, and it will be Christmas.'], big: '', sig: 'Winston' },
    till: { title: 'Until Christmas', hint: 'At midnight, the snow has one more thing to say.' },
    xmas: { title: 'I sent you some snow', hint: 'Shake it and see what the snow says.',
      lines: ["Tonight's snow got to you before I could.", 'Thank you for the moments that made this year worth remembering.', "May the new year bring good news about everything you're hoping for."], big: 'Merry Christmas.', sig: 'Winston' },
    tease: ['The snow says: not yet.', 'Nice try. It opens when the time comes.', 'Santa saw you peeking.', 'A good shake, but still too early.', 'Almost there.'],
    peek: ['Peek ahead', 'Christmas Eve', 'Christmas', 'Back to now'], load: 'Snow is falling'
  },
  /* 按打开网页那台设备的时间；圣诞之后一直开着 / Local time on the visitor's device; stays open after Christmas */
  eveAt: new Date(2026, 11, 24, 18, 0, 0),
  xmasAt: new Date(2026, 11, 25, 0, 0, 0)
};
