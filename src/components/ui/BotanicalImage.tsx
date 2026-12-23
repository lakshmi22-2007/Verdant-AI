import { useState } from 'react';
import { Leaf } from 'lucide-react';

interface BotanicalImageProps {
  src?: string | null;
  alt: string;
  className?: string;
  aspectClass?: string;
}

export function BotanicalImage({ src, alt, className = '', aspectClass = '' }: BotanicalImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex flex-col items-center justify-center gap-2 bg-gradient-to-br from-[#0F2F23] via-[#0D261C] to-[#071A13] text-[#9BAE9F] ${aspectClass} ${className}`}
      >
        <Leaf className="h-7 w-7 text-[#9BE564]/50" aria-hidden="true" />
        <span className="max-w-[80%] truncate text-xs text-[#9BAE9F]/80">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${aspectClass} ${className}`}
    />
  );
}
