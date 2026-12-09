import React, { useRef, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ImagePlus, Loader2, X } from 'lucide-react';
import { ARTWORK_ASSETS, compressCoverImage, CURATED_COVER_LIST } from '../utils/mediaUtils';
import { CoverArt } from './CoverArt';

interface PlaylistModalProps {
  isOpen: boolean;
  initialData?: {
    id: string;
    name: string;
    description?: string;
    coverDataUrl?: string;
  } | null;
  onClose: () => void;
  onSave: (payload: { name: string; description: string; coverDataUrl: string }) => Promise<void>;
}

export const PlaylistModal: React.FC<PlaylistModalProps> = ({
  isOpen,
  initialData,
  onClose,
  onSave,
}) => {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [name, setName] = useState(initialData?.name || '');
  const [description, setDescription] = useState(initialData?.description || '');
  const [coverDataUrl, setCoverDataUrl] = useState(
    initialData?.coverDataUrl || ARTWORK_ASSETS.nightDrive
  );
  const [isSaving, setIsSaving] = useState(false);

  React.useEffect(() => {
    if (isOpen) {
      setName(initialData?.name || '');
      setDescription(initialData?.description || '');
      setCoverDataUrl(initialData?.coverDataUrl || ARTWORK_ASSETS.nightDrive);
    }
  }, [isOpen, initialData]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setIsSaving(true);
    try {
      await onSave({
        name: name.trim(),
        description: description.trim(),
        coverDataUrl,
      });
      onClose();
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 bg-black/75 backdrop-blur-sm flex items-end sm:items-center justify-center p-0 sm:p-4"
        >
          <motion.div
            initial={{ y: 36, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 36, opacity: 0 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="w-full sm:max-w-md bg-[#181818] border border-white/10 rounded-t-3xl sm:rounded-2xl p-5 sm:p-6 space-y-5"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-bold tracking-tight text-white">
                {initialData ? 'Pleylisti redaktə et' : 'Yeni Pleylist Yarat'}
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Bağla"
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-full text-[#B3B3B3] hover:text-white cursor-pointer"
              >
                <X size={20} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div className="flex items-center gap-4">
                <CoverArt src={coverDataUrl} alt="Pleylist üz qabığı" className="w-20 h-20 rounded-lg" />
                <div className="space-y-2 flex-1">
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        const compressed = await compressCoverImage(file);
                        setCoverDataUrl(compressed);
                      }
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => coverInputRef.current?.click()}
                    className="inline-flex items-center gap-2 min-h-[40px] px-3.5 rounded-lg bg-[#242424] hover:bg-[#2E2E2E] text-xs font-medium text-white cursor-pointer"
                  >
                    <ImagePlus size={15} />
                    <span>Şəkil seç</span>
                  </button>
                  <div className="flex items-center gap-2">
                    {CURATED_COVER_LIST.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setCoverDataUrl(preset)}
                        className={`w-7 h-7 rounded overflow-hidden border-2 cursor-pointer ${
                          coverDataUrl === preset ? 'border-[#1DB954]' : 'border-transparent opacity-70'
                        }`}
                      >
                        <img
                          src={preset}
                          alt=""
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                  Pleylist adı
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  maxLength={100}
                  placeholder="Məs: Gecə Sürüşü"
                  className="w-full min-h-[44px] rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none px-3.5 text-sm text-white placeholder-[#727272]"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#B3B3B3] mb-1">
                  Təsvir (istəyə bağlı)
                </label>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  maxLength={300}
                  rows={2}
                  placeholder="Bu pleylist haqqında qısa qeyd..."
                  className="w-full rounded-lg bg-[#242424] border border-white/10 focus:border-[#1DB954] focus:outline-none p-3 text-sm text-white placeholder-[#727272] resize-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-1">
                <button
                  type="button"
                  onClick={onClose}
                  className="min-h-[44px] px-4 rounded-full text-sm text-[#B3B3B3] hover:text-white cursor-pointer"
                >
                  Ləğv et
                </button>
                <button
                  type="submit"
                  disabled={isSaving || !name.trim()}
                  className="min-h-[44px] px-6 rounded-full bg-[#1DB954] hover:bg-[#1ED760] disabled:opacity-50 text-black font-semibold text-sm flex items-center gap-2 cursor-pointer"
                >
                  {isSaving && <Loader2 size={16} className="animate-spin" />}
                  <span>{initialData ? 'Saxla' : 'Yarat'}</span>
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
