import { useState } from 'react';

interface AvatarImageProps {
  src?: string;
  alt: string;
  fallbackText: string;
  className?: string;
}

export function AvatarImage({ src, alt, fallbackText, className = '' }: AvatarImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    const initials = fallbackText.slice(0, 2);
    return (
      <div
        aria-label={alt}
        className={`flex items-center justify-center bg-[#E8EEF9] text-[#1D429E] font-display font-semibold select-none whitespace-nowrap leading-none overflow-hidden text-[11px] ${className}`}
      >
        {initials}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`object-cover ${className}`}
    />
  );
}
