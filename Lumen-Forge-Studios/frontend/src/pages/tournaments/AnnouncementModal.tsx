import React, { useState } from 'react';
import { X, Megaphone, Send, CheckCircle2, AlertCircle } from 'lucide-react';
import apiClient from '../../api/client';

interface Props {
  tournamentId: number;
  tournamentTitle: string;
  onClose: () => void;
  onSent?: () => void;
}

export const AnnouncementModal: React.FC<Props> = ({
  tournamentId,
  tournamentTitle,
  onClose,
  onSent,
}) => {
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError('Please provide both an announcement headline and body message.');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await apiClient.post(
        `/api/tms/tournaments/${tournamentId}/announcements`,
        { title: title.trim(), body: body.trim() }
      );
      setSuccess(res.data?.message || 'Announcement broadcast successfully!');
      setTimeout(() => {
        if (onSent) onSent();
        onClose();
      }, 1500);
    } catch (err: any) {
      setError(err?.response?.data?.detail || 'Failed to dispatch announcement.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
      <div className="w-full max-w-lg bg-[#101016] border border-[#24212D] rounded-3xl p-6 sm:p-8 shadow-[0_10px_50px_rgba(0,0,0,0.8)]">
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-[#24212D] mb-6">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-[#7028E8]/20 border border-[#8B5CF6]/30 flex items-center justify-center text-[#8B5CF6]">
              <Megaphone size={18} />
            </div>
            <div>
              <h2 className="text-base font-black text-white font-display">
                Broadcast Announcement
              </h2>
              <p className="text-[11px] text-[#96939F] truncate max-w-xs">{tournamentTitle}</p>
            </div>
          </div>

          <button onClick={onClose} className="text-[#96939F] hover:text-white">
            <X size={18} />
          </button>
        </div>

        {error && (
          <div className="p-3.5 rounded-xl bg-red-500/10 border border-red-500/30 text-red-400 text-xs flex items-center gap-2 mb-4">
            <AlertCircle size={15} className="shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {success && (
          <div className="p-3.5 rounded-xl bg-green-500/10 border border-green-500/30 text-green-400 text-xs flex items-center gap-2 mb-4">
            <CheckCircle2 size={15} className="shrink-0" />
            <span>{success}</span>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Announcement Headline *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Match 2 Room Credentials & Reschedule Notice"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
            />
          </div>

          <div>
            <label className="text-xs font-semibold text-[#A6A3AF] block mb-1">
              Message Content *
            </label>
            <textarea
              rows={4}
              required
              placeholder="Detailed instructions for all participating team captains and players..."
              value={body}
              onChange={(e) => setBody(e.target.value)}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl px-3.5 py-2.5 text-xs text-white focus:outline-none focus:border-[#8B5CF6] leading-relaxed"
            />
          </div>

          <div className="p-3 rounded-xl bg-[#14121F] border border-[#24212D] text-[11px] text-[#96939F] leading-relaxed">
            ⚡ <span className="text-white font-semibold">Omnichannel Lumen Notify:</span> This message will be instantly delivered to all approved team captains and verified roster members via in-app alert and transactional notifications.
          </div>

          <div className="flex items-center justify-end gap-3 pt-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold text-[#96939F] hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 disabled:opacity-50 flex items-center gap-2 shadow-[0_0_20px_rgba(112,40,232,0.4)]"
            >
              <Send size={13} />
              <span>{submitting ? 'Broadcasting...' : 'Send Broadcast'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default AnnouncementModal;
