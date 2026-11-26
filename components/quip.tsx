'use client';

import { useCallback, useEffect, useState } from 'react';
import { QUOTES } from '@/lib/quotes';

/** 随机台词：挂载后随机一次，点一下换一句 */
function useQuote() {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    setIndex(Math.floor(Math.random() * QUOTES.length));
  }, []);

  const reroll = useCallback(() => {
    setIndex((current) => {
      if (QUOTES.length < 2) return current;
      let next = current;
      while (next === current) next = Math.floor(Math.random() * QUOTES.length);
      return next;
    });
  }, []);

  return [QUOTES[index], reroll] as const;
}

/** 结果页底部：头像在左，气泡在右 */
export function Quip() {
  const [quote, reroll] = useQuote();

  return (
    <div className="quip">
      <button type="button" className="quip-avatar" onClick={reroll} aria-label="让捞白换句话" />
      <button type="button" key={quote} className="quip-bubble" onClick={reroll}>
        {quote}
      </button>
    </div>
  );
}

/** 登录页标题右侧：气泡在上，头像在下 */
export function LoginMascot() {
  const [quote, reroll] = useQuote();

  return (
    <div className="mascot">
      <button type="button" key={quote} className="mascot-bubble" onClick={reroll}>
        {quote}
      </button>
      <button type="button" className="mascot-avatar" onClick={reroll} aria-label="让捞白换句话" />
    </div>
  );
}
