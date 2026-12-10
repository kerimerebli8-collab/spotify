import React, { useEffect, useState } from 'react';
import {
  Album,
  AudioLines,
  Disc3,
  Download,
  Headphones,
  Heart,
  Library,
  Mic2,
  Music,
  Radio,
  Sparkles,
  Star,
} from 'lucide-react';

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
  const altHash = Array.from(normalizedAlt).reduce(
    (sum, char, index) => sum + char.charCodeAt(0) * (index + 1),
    0
  );
  const fallbackIcon =
    normalizedAlt.includes('sevim') || normalizedAlt.includes('favorite')
      ? [Heart, Star][altHash % 2]
      : normalizedAlt.includes('oflayn') || normalizedAlt.includes('offline') || normalizedAlt.includes('keş')
        ? [Download, Disc3][altHash % 2]
        : normalizedAlt.includes('pleylist') || normalizedAlt.includes('playlist')
          ? [Library, Album][altHash % 2]
          : normalizedAlt.includes('radio')
            ? [Radio, AudioLines][altHash % 2]
            : normalizedAlt.includes('podcast')
              ? [Mic2, Headphones][altHash % 2]
              : normalizedAlt.includes('mahnı') ||
                  normalizedAlt.includes('song') ||
                  normalizedAlt.includes('kolleksiya') ||
                  normalizedAlt.includes('album')
                ? [Music, Disc3, AudioLines][altHash % 3]
                : [Sparkles, Star, Headphones, Radio][altHash % 4];
  const FallbackIcon = fallbackIcon;
  const palette = [
    'bg-[#23345A]',
    'bg-[#2F4A43]',
    'bg-[#513A2C]',
    'bg-[#4A2F55]',
    'bg-[#2D4658]',
    'bg-[#553A43]',
  ];
  const fallbackColor =
    normalizedAlt.includes('sevim')
      ? 'bg-[#4A2F55]'
      : normalizedAlt.includes('oflayn') || normalizedAlt.includes('offline')
        ? 'bg-[#2F4A43]'
        : palette[
            Array.from(normalizedAlt).reduce((sum, char) => sum + char.charCodeAt(0), 0) %
              palette.length
          ];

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
      className={`relative overflow-hidden ${currentSrc && !failed ? 'bg-[#181818]' : fallbackColor} shrink-0 flex items-center justify-center ${className}`}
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
