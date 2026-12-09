import React, { useState } from 'react';
import { Music } from 'lucide-react';

interface CoverArtProps {
  src?: string;
  alt: string;
  className?: string;
  iconSize?: number;
  isPlaying?: boolean;
}

export const CoverArt: React.FC<CoverArtProps> = ({
  src,
  alt,
  className = 'w-12 h-12 rounded-md',
  iconSize = 20,
  isPlaying = false,
}) => {
  const [failed, setFailed] = useState(false);

  return (
    <div
      className={`relative overflow-hidden bg-gradient-to-br from-[#282828] to-[#161616] shrink-0 flex items-center justify-center ${className}`}
    >
      {src && !failed ? (
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <Music size={iconSize} className="text-[#727272]" aria-hidden="true" />
      )}

      {isPlaying && (
        <div
          className="absolute inset-0 bg-black/45 flex items-end justify-center gap-[3px] pb-2"
          aria-hidden="true"
        >
          <span className="w-[3px] h-3.5 bg-[#1DB954] rounded-full animate-eq-1" />
          <span className="w-[3px] h-4 bg-[#1DB954] rounded-full animate-eq-2" />
          <span className="w-[3px] h-2.5 bg-[#1DB954] rounded-full animate-eq-3" />
        </div>
      )}
    </div>
  );
};
