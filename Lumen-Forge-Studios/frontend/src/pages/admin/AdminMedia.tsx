import React, { useEffect, useState } from 'react';
import { Upload, Trash2, Copy, Check, File, Image as ImageIcon, Video, Search } from 'lucide-react';
import { adminGetMedia, adminUploadMedia, adminDeleteMedia } from '../../api/endpoints';
import type { MediaItem } from '../../types';

export const AdminMedia: React.FC = () => {
  const [media, setMedia] = useState<MediaItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [copiedId, setCopiedId] = useState<number | null>(null);
  const [filterType, setFilterType] = useState<string>('');

  const fetchMedia = () => {
    setLoading(true);
    adminGetMedia(filterType || undefined)
      .then(setMedia)
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchMedia();
  }, [filterType]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploading(true);
    try {
      await adminUploadMedia(file, file.name);
      fetchMedia();
    } catch {
      alert('Upload failed. Allowed: images and video files up to 50MB.');
    } finally {
      setUploading(false);
      e.target.value = '';
    }
  };

  const handleCopyUrl = (item: MediaItem) => {
    const fullUrl = item.file_url.startsWith('http')
      ? item.file_url
      : `${window.location.origin}${item.file_url}`;
    navigator.clipboard.writeText(fullUrl);
    setCopiedId(item.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this media item?')) return;
    try {
      await adminDeleteMedia(id);
      fetchMedia();
    } catch {
      alert('Failed to delete media item');
    }
  };

  return (
    <div className="space-y-8">
      {/* Title & Upload Button */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-extrabold tracking-tight text-white mb-1">
            Central Media Library
          </h1>
          <p className="text-xs text-[#96939F]">
            Upload, preview, and reuse tournament photography, sponsor logos, and video clips across templates and portfolio.
          </p>
        </div>

        <label className="cursor-pointer inline-flex items-center gap-2 px-5 py-2.5 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] transition-all shadow-[0_0_15px_rgba(112,40,232,0.4)]">
          <Upload className="w-4 h-4" />
          <span>{uploading ? 'Uploading...' : 'Upload Media Asset'}</span>
          <input
            type="file"
            onChange={handleFileUpload}
            disabled={uploading}
            className="hidden"
            accept="image/*,video/*"
          />
        </label>
      </div>

      {/* Filter tabs */}
      <div className="flex items-center gap-2 p-2 rounded-2xl bg-[#101016] border border-[#24212D] w-fit">
        {[
          { label: 'All Media', val: '' },
          { label: 'Images', val: 'image' },
          { label: 'Videos', val: 'video' },
        ].map((f) => (
          <button
            key={f.val}
            onClick={() => setFilterType(f.val)}
            className={`px-4 py-2 rounded-xl text-xs font-semibold ${
              filterType === f.val ? 'bg-[#7028E8] text-white' : 'text-[#96939F] hover:bg-[#181722]'
            }`}
          >
            {f.label}
          </button>
        ))}
      </div>

      {/* Grid */}
      {loading ? (
        <div className="py-24 text-center">
          <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-xs text-[#96939F]">Loading media assets...</p>
        </div>
      ) : media.length === 0 ? (
        <div className="py-20 text-center rounded-2xl border border-[#24212D] bg-[#101016]">
          <ImageIcon className="w-8 h-8 text-[#64616F] mx-auto mb-3" />
          <p className="text-xs text-[#96939F] mb-4">No media assets found. Upload photos or video stingers to get started.</p>
        </div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {media.map((item) => {
            const isVideo = item.mime_type.startsWith('video');
            return (
              <div
                key={item.id}
                className="group rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] hover:border-[#8B5CF6]/50 transition-all flex flex-col justify-between"
              >
                <div className="relative aspect-square bg-[#08080D] flex items-center justify-center overflow-hidden">
                  {isVideo ? (
                    <div className="flex flex-col items-center justify-center text-[#96939F] gap-2">
                      <Video className="w-8 h-8 text-[#8B5CF6]" />
                      <span className="text-[10px] font-mono">VIDEO</span>
                    </div>
                  ) : (
                    <img
                      src={item.file_url}
                      alt={item.alt_text || item.original_filename}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    />
                  )}
                  <div className="absolute top-2 right-2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                    <button
                      onClick={() => handleCopyUrl(item)}
                      className="p-1.5 rounded-lg bg-[#08080D]/90 border border-[#24212D] text-white hover:text-[#8B5CF6]"
                      title="Copy URL"
                    >
                      {copiedId === item.id ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-1.5 rounded-lg bg-[#08080D]/90 border border-[#24212D] text-red-400 hover:bg-red-950/40"
                      title="Delete"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="p-3">
                  <div className="text-[11px] font-bold text-white truncate" title={item.original_filename}>
                    {item.original_filename}
                  </div>
                  <div className="flex items-center justify-between text-[10px] text-[#64616F] font-mono mt-1">
                    <span>{(item.file_size_bytes / 1024).toFixed(0)} KB</span>
                    <span className="uppercase">{item.mime_type.split('/')[1] || 'FILE'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
export default AdminMedia;

