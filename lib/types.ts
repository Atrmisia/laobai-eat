export type PingStatus = 'open' | 'closed';

export type Ping = {
  id: string;
  title: string;
  note: string | null;
  creatorNick: string;
  status: PingStatus;
  createdAt: number;
  closedAt: number | null;
  participants: number;
};

export type OptionTally = {
  key: string;
  label: string;
  votes: number;
  voters: string[];
};

export type QuestionTally = {
  options: OptionTally[];
  /** 票数最高的选项，可能多个（平票）；无人投票时为空数组 */
  winners: string[];
  total: number;
};

export type Tally = Record<string, QuestionTally>;

export type PingDetail = {
  ping: Ping;
  nick: string;
  myVotes: Record<string, string>;
  tally: Tally;
};

export type PingListItem = Ping & {
  /** 「什么时候 / where / 吃什么」的胜出项文案，仅已结束的 Ping 有 */
  summary: string[];
};

export type VoteRow = {
  question_key: string;
  option_key: string;
  user_nick: string;
};
