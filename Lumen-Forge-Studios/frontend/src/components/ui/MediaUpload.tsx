import React, { useRef, useState, useCallback } from 'react';
import { Upload, X, Image as ImageIcon, FileText, RefreshCw, CheckCircle, AlertCircle } from 'lucide-react';
import apiClient from '../../api/client';

export type UploadContext =
  | 'profile-picture'
  | 'tournament-poster'
  | 'tournament-banner'
  | 'org-logo'
  | 'squad-logo'
  | 'team-logo'
  | 'finance-document'
  | 'image';

export interface MediaUploadProps {
  context: UploadContext;
  currentUrl?: string | null;
  onUpload: (url: string) => void;
  onRemove?: () => void;
  label?: string;
  hint?: string;
  accept?: string;
  maxSizeMb?: number;
  aspectRatio?: 'square' | 'portrait' | 'landscape' | 'free';
  disabled?: boolean;
  extraFields?: Record<string, string | number>;
}

const ENDPOINT_MAP: Record<UploadContext, string> = {
  'profile-picture': '/api/uploads/profile-picture',
  'tournament-poster': '/api/uploads/tournament-poster',
  'tournament-banner': '/api/uploads/tournament-banner',
  'org-logo': '/api/uploads/org-logo',
  'squad-logo': '/api/uploads/squad-logo',
  'team-logo': '/api/uploads/team-logo',
  'finance-document': '/api/uploads/finance-document',
  'image': '/api/uploads/image',
};

const ACCEPT_MAP: Record<UploadContext, string> = {
  'profile-picture': 'image/jpeg,image/png,image/webp',
  'tournament-poster': 'image/jpeg,image/png,image/webp',
  'tournament-banner': 'image/jpeg,image/png,image/webp',
  'org-logo': 'image/jpeg,image/png,image/webp',
  'squad-logo': 'image/jpeg,image/png,image/webp',
  'team-logo': 'image/jpeg,image/png,image/webp',
  'finance-document': 'application/pdf,image/jpeg,image/png,image/webp',
  'image': 'image/jpeg,image/png,image/webp,image/gif',
};

export const MediaUpload: React.FC<MediaUploadProps> = ({
  context,
  currentUrl,
  onUpload,
  onRemove,
  label = 'Upload Image',
  hint,
  accept,
  maxSizeMb = 10,
  aspectRatio = 'free',
  disabled = false,
  extraFields = {},
}) => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [preview, setPreview] = useState<string | null>(currentUrl || null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [dragging, setDragging] = useState(false);

  const isDocument = context === 'finance-document';
  const acceptTypes = accept || ACCEPT_MAP[context];
  const endpoint = ENDPOINT_MAP[context];

  const previewClasses = {
    square: 'aspect-square max-w-[200px]',
    portrait: 'aspect-[3/4] max-w-[240px]',
    landscape: 'aspect-video w-full',
    free: 'min-h-[140px] w-full',
  }[aspectRatio];

  const doUpload = useCallback(
    async (file: File) => {
      setError(null);
      setSuccess(false);

      if (file.size > maxSizeMb * 1024 * 1024) {
        setError(`File exceeds maximum size of ${maxSizeMb} MB.`);
        return;
      }

      if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = (e) => setPreview(e.target?.result as string);
        reader.readAsDataURL(file);
      }

      setUploading(true);
      setProgress(0);

      try {
        const formData = new FormData();
        formData.append('file', file);
        Object.entries(extraFields).forEach(([k, v]) => formData.append(k, String(v)));

        const response = await apiClient.post<{ url?: string; file_url?: string }>(endpoint, formData, {
          headers: { 'Content-Type': 'multipart/form-data' },
          onUploadProgress: (e) => {
            if (e.total) setProgress(Math.round((e.loaded / e.total) * 100));
          },
        });

        const url = response.data.url || response.data.file_url || '';
        setPreview(url);
        setSuccess(true);
        onUpload(url);
        setTimeout(() => setSuccess(false), 3000);
      } catch (err: any) {
        setError(err?.response?.data?.detail || 'Upload failed. Please check file format.');
        setPreview(currentUrl || null);
      } finally {
        setUploading(false);
        setProgress(0);
        if (inputRef.current) inputRef.current.value = '';
      }
    },
    [endpoint, maxSizeMb, extraFields, onUpload, currentUrl],
  );

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) doUpload(file);
  };

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      setDragging(false);
      const file = e.dataTransfer.files?.[0];
      if (file) doUpload(file);
    },
    [doUpload],
  );

  const handleRemove = (e: React.MouseEvent) => {
    e.stopPropagation();
    setPreview(null);
    setError(null);
    if (inputRef.current) inputRef.current.value = '';
    onRemove?.();
  };

  return (
    <div className="space-y-2">
      {label && (
        <label className="block text-xs font-semibold text-[#94A3B8] uppercase tracking-wider">
          {label}
        </label>
      )}

      {/* Drop zone & preview area */}
      <div
        className={`relative rounded-xl border-2 border-dashed transition-all duration-200 overflow-hidden ${previewClasses}
          ${dragging ? 'border-[#7028E8] bg-[#7028E8]/10' : 'border-[#2D2A3E] bg-[#101016] hover:border-[#7028E8]/50'}
          ${disabled ? 'opacity-50 pointer-events-none' : 'cursor-pointer'}
        `}
        onClick={() => !uploading && inputRef.current?.click()}
        onDrop={handleDrop}
        onDragOver={(e) => {
          e.preventDefault();
          setDragging(true);
        }}
        onDragLeave={() => setDragging(false)}
      >
        {preview && !isDocument ? (
          <div className="relative w-full h-full group">
            <img
              src={preview}
              alt="Media Preview"
              className="w-full h-full object-cover"
              onError={() => setPreview(null)}
            />
            <div className="absolute inset-0 bg-black/60 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center gap-2">
              <span className="text-xs font-semibold text-white bg-[#7028E8] px-3 py-1.5 rounded-lg flex items-center gap-1.5">
                <Upload size={13} /> Replace Image
              </span>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center gap-2 p-6 h-full min-h-[130px]">
            {isDocument ? (
              <FileText size={28} className="text-[#7028E8]/70" />
            ) : (
              <ImageIcon size={28} className="text-[#7028E8]/70" />
            )}
            <div className="text-center">
              <p className="text-sm font-medium text-[#E2E8F0]">
                {uploading ? 'Uploading…' : 'Click to browse or drag file here'}
              </p>
              {hint && <p className="text-xs text-[#64748B] mt-0.5">{hint}</p>}
              <p className="text-[11px] text-[#4B4760] mt-1">Supports Gallery & Camera · Max {maxSizeMb} MB</p>
            </div>
          </div>
        )}

        {/* Upload Progress Bar */}
        {uploading && (
          <div className="absolute inset-0 bg-[#08080D]/85 backdrop-blur-sm flex flex-col items-center justify-center gap-3 p-4">
            <RefreshCw size={24} className="text-[#8B5CF6] animate-spin" />
            <div className="w-full max-w-[180px] h-1.5 bg-[#1A1825] rounded-full overflow-hidden">
              <div
                className="h-full bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="text-xs text-[#94A3B8] font-mono">{progress}%</span>
          </div>
        )}

        {/* Success check badge */}
        {success && (
          <div className="absolute top-2 right-2 bg-green-500/20 border border-green-500/30 rounded-full p-1.5">
            <CheckCircle size={14} className="text-green-400" />
          </div>
        )}
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={uploading || disabled}
          className="flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold bg-[#1A1825] border border-[#2D2A3E] text-[#94A3B8] hover:border-[#7028E8]/50 hover:text-white transition-colors disabled:opacity-50"
        >
          <Upload size={12} />
          {preview ? 'Choose Different File' : 'Browse File'}
        </button>
        {preview && onRemove && (
          <button
            type="button"
            onClick={handleRemove}
            disabled={uploading}
            className="flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-semibold bg-red-500/10 border border-red-500/20 text-red-400 hover:bg-red-500/20 transition-colors disabled:opacity-50"
          >
            <X size={12} />
            Remove
          </button>
        )}
      </div>

      {/* Error alert */}
      {error && (
        <div className="flex items-center gap-1.5 text-xs text-red-400 bg-red-500/10 border border-red-500/20 rounded-lg px-3 py-2">
          <AlertCircle size={13} />
          {error}
        </div>
      )}

      {/* Hidden native input */}
      <input
        ref={inputRef}
        type="file"
        accept={acceptTypes}
        className="hidden"
        onChange={handleFileChange}
      />
    </div>
  );
};

export default MediaUpload;
