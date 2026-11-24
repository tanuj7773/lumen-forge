/**
 * TeamLogoUpload — drag-and-drop / file picker logo uploader for squads.
 * Supports PNG, JPG/JPEG, WebP. Max 5 MB.
 * Shows preview, upload progress, replace and remove controls.
 *
 * Usage:
 *   <TeamLogoUpload
 *     teamId={team.id}            // set after team creation; pass 0 for pre-creation
 *     currentLogoUrl={team.logo_url}
 *     canEdit={isCaptain}
 *     onLogoChange={(url) => setLogoUrl(url)}
 *     onFileSelected={(file) => setPendingFile(file)}  // for pre-creation use
 *   />
 */
import React, { useCallback, useRef, useState, useEffect } from 'react';
import { Upload, X, RefreshCw, ImageIcon, CheckCircle, AlertCircle } from 'lucide-react';
import { uploadSquadLogo, deleteSquadLogo } from '../../api/endpoints';

const ACCEPTED_TYPES = ['image/png', 'image/jpeg', 'image/jpg', 'image/webp'];
const MAX_SIZE_MB = 5;
const MAX_SIZE_BYTES = MAX_SIZE_MB * 1024 * 1024;

interface Props {
  teamId: number;             // 0 = not yet created (pre-creation mode)
  currentLogoUrl?: string | null;
  canEdit: boolean;
  onLogoChange?: (url: string | null) => void;
  /** Called with the File object when in pre-creation mode (teamId === 0) */
  onFileSelected?: (file: File | null) => void;
  className?: string;
}

export const TeamLogoUpload: React.FC<Props> = ({
  teamId,
  currentLogoUrl,
  canEdit,
  onLogoChange,
  onFileSelected,
  className = '',
}) => {
  const [previewUrl, setPreviewUrl] = useState<string | null>(currentLogoUrl ?? null);
  const [isDragging, setIsDragging] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  // Sync if parent logo changes
  useEffect(() => {
    setPreviewUrl(currentLogoUrl ?? null);
  }, [currentLogoUrl]);

  const validateFile = (file: File): string | null => {
    if (!ACCEPTED_TYPES.includes(file.type)) {
      return `Unsupported file type (${file.type}). Please upload PNG, JPG, or WebP.`;
    }
    if (file.size > MAX_SIZE_BYTES) {
      return `File is too large (${(file.size / 1024 / 1024).toFixed(1)} MB). Maximum is ${MAX_SIZE_MB} MB.`;
    }
    return null;
  };

  const processFile = useCallback(async (file: File) => {
    const validationError = validateFile(file);
    if (validationError) {
      setError(validationError);
      return;
    }

    setError(null);
    setSuccess(false);

    // Show local preview immediately
    const localUrl = URL.createObjectURL(file);
    setPreviewUrl(localUrl);

    // Pre-creation mode: just notify parent with file, don't upload yet
    if (teamId === 0) {
      onFileSelected?.(file);
      return;
    }

    // Upload immediately
    setUploading(true);
    setProgress(10);

    // Fake progress pulse while uploading
    const fakeTimer = setInterval(() => {
      setProgress((p) => Math.min(p + 15, 85));
    }, 300);

    try {
      const result = await uploadSquadLogo(teamId, file);
      clearInterval(fakeTimer);
      setProgress(100);
      setPreviewUrl(result.logo_url);
      onLogoChange?.(result.logo_url);
      setSuccess(true);
      setTimeout(() => { setSuccess(false); setProgress(0); }, 2500);
    } catch (err: any) {
      clearInterval(fakeTimer);
      setProgress(0);
      setPreviewUrl(currentLogoUrl ?? null);
      setError(err?.response?.data?.detail || 'Upload failed. Please try again.');
    } finally {
      setUploading(false);
    }
  }, [teamId, currentLogoUrl, onLogoChange, onFileSelected]);

  const handleFileInput = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) processFile(file);
    // Reset so the same file can be re-selected after removal
    e.target.value = '';
  };

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) processFile(file);
  }, [processFile]);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = () => setIsDragging(false);

  const handleRemove = async () => {
    setError(null);
    if (teamId === 0) {
      setPreviewUrl(null);
      onFileSelected?.(null);
      return;
    }
    try {
      await deleteSquadLogo(teamId);
      setPreviewUrl(null);
      onLogoChange?.(null);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to remove logo.');
    }
  };

  if (!canEdit) {
    // View-only
    return (
      <div className={`flex items-center gap-3 ${className}`}>
        {previewUrl ? (
          <img
            src={previewUrl}
            alt="Team logo"
            className="w-16 h-16 rounded-xl object-cover border border-[#2A2740]"
          />
        ) : (
          <div className="w-16 h-16 rounded-xl bg-[#1A1825] border border-[#2A2740] flex items-center justify-center">
            <ImageIcon size={24} className="text-[#64607A]" />
          </div>
        )}
      </div>
    );
  }

  return (
    <div className={`space-y-2 ${className}`}>
      <label className="block text-xs font-semibold text-[#96939F] uppercase tracking-widest mb-1.5">
        Team Logo <span className="text-[#64607A] font-normal normal-case tracking-normal">(optional · PNG/JPG/WebP · max 5 MB)</span>
      </label>

      <div
        className={`relative flex flex-col items-center justify-center rounded-xl border-2 border-dashed transition-all duration-200 cursor-pointer
          ${isDragging
            ? 'border-[#7028E8] bg-[#7028E8]/10'
            : previewUrl
              ? 'border-[#2A2740] bg-[#08080D] p-3'
              : 'border-[#2A2740] bg-[#08080D] hover:border-[#8B5CF6]/50 hover:bg-[#8B5CF6]/5 p-6'
          }`}
        onDrop={handleDrop}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onClick={() => !uploading && fileRef.current?.click()}
      >
        {previewUrl ? (
          /* Preview state */
          <div className="flex items-center gap-4 w-full" onClick={(e) => e.stopPropagation()}>
            <div className="relative flex-shrink-0">
              <img
                src={previewUrl}
                alt="Team logo preview"
                className="w-20 h-20 rounded-xl object-cover border border-[#2A2740] shadow-lg"
                onError={() => setPreviewUrl(null)}
              />
              {uploading && (
                <div className="absolute inset-0 rounded-xl bg-black/60 flex items-center justify-center">
                  <RefreshCw size={18} className="text-[#8B5CF6] animate-spin" />
                </div>
              )}
              {success && (
                <div className="absolute inset-0 rounded-xl bg-emerald-500/20 flex items-center justify-center">
                  <CheckCircle size={18} className="text-emerald-400" />
                </div>
              )}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm text-white font-medium truncate">Logo uploaded</p>
              <p className="text-xs text-[#64607A] mt-0.5">Click to replace or drag a new file</p>
              {/* Progress bar */}
              {uploading && (
                <div className="mt-2 h-1.5 w-full rounded-full bg-[#2A2740] overflow-hidden">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] transition-all duration-300"
                    style={{ width: `${progress}%` }}
                  />
                </div>
              )}
            </div>
            <div className="flex flex-col gap-1.5 flex-shrink-0">
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); fileRef.current?.click(); }}
                disabled={uploading}
                className="p-1.5 rounded-lg bg-[#1A1825] border border-[#2A2740] text-[#8B5CF6] hover:bg-[#7028E8]/20 transition-colors disabled:opacity-50"
                title="Replace logo"
              >
                <Upload size={14} />
              </button>
              <button
                type="button"
                onClick={(e) => { e.stopPropagation(); handleRemove(); }}
                disabled={uploading}
                className="p-1.5 rounded-lg bg-[#1A1825] border border-[#2A2740] text-red-400 hover:bg-red-500/10 transition-colors disabled:opacity-50"
                title="Remove logo"
              >
                <X size={14} />
              </button>
            </div>
          </div>
        ) : (
          /* Empty / upload prompt */
          <div className="flex flex-col items-center gap-2 text-center pointer-events-none">
            <div className="w-12 h-12 rounded-xl bg-[#1A1825] border border-[#2A2740] flex items-center justify-center">
              <Upload size={20} className="text-[#8B5CF6]" />
            </div>
            <div>
              <p className="text-sm text-[#96939F] font-medium">
                <span className="text-[#8B5CF6]">Click to upload</span> or drag & drop
              </p>
              <p className="text-xs text-[#64607A] mt-0.5">PNG, JPG, WebP — max 5 MB</p>
            </div>
          </div>
        )}

        <input
          ref={fileRef}
          type="file"
          accept="image/png,image/jpeg,image/jpg,image/webp"
          className="hidden"
          onChange={handleFileInput}
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 text-red-400 text-xs bg-red-500/10 border border-red-500/20 rounded-xl p-2.5">
          <AlertCircle size={13} className="flex-shrink-0 mt-0.5" />
          <span>{error}</span>
        </div>
      )}
    </div>
  );
};
