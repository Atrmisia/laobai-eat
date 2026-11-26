export type Option = { key: string; label: string };

export type Question = {
  key: string;
  no: number;
  title: string;
  emoji: string;
  options: Option[];
};

/**
 * 题目是固定模板，全员一致，不随每轮 Ping 变化。
 * 想改题直接改这里，线上重启/重新部署即生效。
 */
export const QUESTIONS: Question[] = [
  {
    key: 'eat',
    no: 1,
    title: '这次你吃不吃？',
    emoji: '🍽',
    options: [
      { key: 'must', label: '必吃' },
      { key: 'second-law', label: '第二定律' },
    ],
  },
  {
    key: 'when',
    no: 2,
    title: '什么时候？',
    emoji: '🕐',
    options: [
      { key: 'fri-eve', label: '周五晚' },
      { key: 'sat-noon', label: '周六中午' },
      { key: 'sat-eve', label: '周六晚' },
      { key: 'sun-noon', label: '周日中午' },
      { key: 'sun-eve', label: '周日晚' },
    ],
  },
  {
    key: 'where',
    no: 3,
    title: 'where',
    emoji: '📍',
    options: [
      { key: 'maozhuan', label: '贸专大法好' },
      { key: 'lugu', label: '鲁谷' },
      { key: 'pingguoyuan', label: '苹果园' },
      { key: 'xiangbalao', label: '乡巴佬进城' },
      { key: 'chengbalao', label: '城巴佬出村（开拓！开拓！）' },
    ],
  },
  {
    key: 'what',
    no: 4,
    title: '吃什么？',
    emoji: '🍲',
    options: [
      { key: 'hotpot', label: '火锅' },
      { key: 'bbq', label: '烤肉' },
      { key: 'japanese', label: '日料' },
      { key: 'sichuan', label: '川湘菜' },
      { key: 'cantonese', label: '粤菜' },
      { key: 'western', label: '西餐' },
      { key: 'snacks', label: '小吃快餐' },
      { key: 'northeast', label: '东北菜' },
      { key: 'northwest', label: '西北菜' },
      { key: 'seasia', label: '东南亚菜' },
    ],
  },
];

export function findQuestion(key: string): Question | undefined {
  return QUESTIONS.find((q) => q.key === key);
}

export function findOption(question: Question, key: string): Option | undefined {
  return question.options.find((o) => o.key === key);
}

export function labelOf(questionKey: string, optionKey: string): string {
  const q = findQuestion(questionKey);
  const o = q ? findOption(q, optionKey) : undefined;
  return o?.label ?? optionKey;
}
