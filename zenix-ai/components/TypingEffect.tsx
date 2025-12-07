import React, { useState, useEffect, useRef } from 'react';
import MarkdownRenderer from './MarkdownRenderer';

interface TypingEffectProps {
  text: string;
  className?: string;
  speed?: number; // ms per character
}

const TypingEffect: React.FC<TypingEffectProps> = ({
  text,
  className = '',
  speed = 20,
}) => {
  const [displayText, setDisplayText] = useState('');
  const [isTypingComplete, setIsTypingComplete] = useState(false);
  const timeoutRef = useRef<number | null>(null);
  const isMountedRef = useRef(true);

  useEffect(() => {
    isMountedRef.current = true;

    // Reset state whenever text changes
    setDisplayText('');
    setIsTypingComplete(false);

    if (!text) {
      setIsTypingComplete(true);
      return;
    }

    let index = 0;

    const typeNextCharacter = () => {
      if (!isMountedRef.current) return;

      if (index < text.length) {
        setDisplayText((prev) => prev + text[index]);
        index += 1;
        timeoutRef.current = window.setTimeout(typeNextCharacter, speed);
      } else {
        setIsTypingComplete(true);
      }
    };

    typeNextCharacter();

    return () => {
      isMountedRef.current = false;
      if (timeoutRef.current) {
        clearTimeout(timeoutRef.current);
      }
    };
  }, [text, speed]);

  // When typing is complete, render static markdown only
  if (isTypingComplete) {
    return <MarkdownRenderer content={text} className={className} />;
  }

  // While typing, show the partial text + blinking cursor
  return (
    <div className={className}>
      <MarkdownRenderer content={displayText} />
      <span className="inline-block w-2 h-4 bg-indigo-400 ml-1 animate-pulse"></span>
    </div>
  );
};

export default React.memo(TypingEffect);
