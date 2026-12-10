import React, { useEffect, useState } from 'react';
import { Download, Heart, Library, Music } from 'lucide-react';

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
  const [currentSrc, setCurrentSrc] = useState(src);
  const normalizedAlt = alt.toLocaleLowerCase('az');
  const fallbackIcon =
    normalizedAlt.includes('sevim') || normalizedAlt.includes('favorite')
      ? Heart
      : normalizedAlt.includes('oflayn') || normalizedAlt.includes('offline') || normalizedAlt.includes('keş')
        ? Download
        : normalizedAlt.includes('mahnı') ||
            normalizedAlt.includes('song') ||
            normalizedAlt.includes('kolleksiya') ||
            normalizedAlt.includes('album')
          ? Library
          : Music;
  const FallbackIcon = fallbackIcon;
  const fallbackGradient =
    normalizedAlt.includes('sevim')
      ? 'bg-gradient-to-br from-[#ff6bb5] via-[#8c4cff] to-[#2454ff]'
      : normalizedAlt.includes('oflayn') || normalizedAlt.includes('offline')
        ? 'bg-gradient-to-br from-[#32d8a3] via-[#1aa6e8] to-[#635bff]'
        : normalizedAlt.includes('musiqi') || normalizedAlt.includes('music')
          ? 'bg-gradient-to-br from-[#ff7b54] via-[#f83e80] to-[#7c5cff]'
          : 'bg-gradient-to-br from-[#35d39a] via-[#258cf3] to-[#9d50f7]';

  useEffect(() => {
    setFailed(false);
    setCurrentSrc(src);
  }, [src]);

  const handleImageError = () => {
    if (currentSrc?.includes('/vi/') && currentSrc.includes('i.ytimg.com')) {
      const videoIdMatch = currentSrc.match(/\/vi\/([^/]+)\//);
      if (videoIdMatch?.[1]) {
        const videoId = videoIdMatch[1];
        if (/\/maxresdefault\.jpg(?:$|[?])/.test(currentSrc)) {
          setCurrentSrc(`https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`);
          return;
        }
        const candidates = [
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/mqdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
        ];
        const candidateIndex = candidates.indexOf(currentSrc);
        if (candidateIndex >= 0 && candidateIndex + 1 < candidates.length) {
          setCurrentSrc(candidates[candidateIndex + 1]);
          return;
        }
      }
    }
    setFailed(true);
  };

  return (
    <div
      className={`relative overflow-hidden ${currentSrc && !failed ? 'bg-[#181818]' : fallbackGradient} shrink-0 flex items-center justify-center ${className}`}
    >
      {currentSrc && !failed ? (
        <img
          src={currentSrc}
          alt={alt}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={handleImageError}
          className="w-full h-full object-cover"
        />
      ) : (
        <FallbackIcon size={iconSize} className="text-white/90 drop-shadow-sm" aria-hidden="true" />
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
