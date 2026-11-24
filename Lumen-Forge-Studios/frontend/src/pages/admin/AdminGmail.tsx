import React, { useEffect, useState } from 'react';
import {
  Mail,
  CheckCircle2,
  XCircle,
  AlertCircle,
  RefreshCw,
  Send,
  Unlink,
  Key,
  Clock,
  FileText,
  Loader2,
  ExternalLink,
} from 'lucide-react';
import {
  adminGetGmailStatus,
  adminConnectGmail,
  adminSetGmailToken,
  adminDisconnectGmail,
  adminSendTestEmail,
  adminGetEmailLogs,
} from '../../api/endpoints';
import type { GmailStatus, EmailLog } from '../../types';

export const AdminGmail: React.FC = () => {
  const [status, setStatus] = useState<GmailStatus | null>(null);
  const [logs, setLogs] = useState<EmailLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Direct Token Form state
  const [studioEmail, setStudioEmail] = useState('');
  const [refreshToken, setRefreshToken] = useState('');
  const [settingToken, setSettingToken] = useState(false);

  // Test Email state
  const [testEmail, setTestEmail] = useState('');
  const [sendingTest, setSendingTest] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; msg: string } | null>(null);

  // OAuth Code state
  const [authCode, setAuthCode] = useState('');
  const [connectingOAuth, setConnectingOAuth] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const loadData = async () => {
    try {
      const [s, l] = await Promise.all([
        adminGetGmailStatus(),
        adminGetEmailLogs(50),
      ]);
      setStatus(s);
      setLogs(l);
      if (s.studio_email) setStudioEmail(s.studio_email);
    } catch (err: unknown) {
      console.error('Failed to load Gmail integration state:', err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData();
  };

  const handleSetToken = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!refreshToken || !studioEmail) {
      setFeedback({ type: 'error', msg: 'Please provide both the Studio Email and the Refresh Token.' });
      return;
    }
    setSettingToken(true);
    setFeedback(null);
    try {
      const res = await adminSetGmailToken(refreshToken.trim(), studioEmail.trim());
      setFeedback({ type: 'success', msg: res.message || 'Refresh token saved successfully.' });
      setRefreshToken('');
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string } } };
      setFeedback({ type: 'error', msg: errorObj.response?.data?.detail || 'Failed to save refresh token.' });
    } finally {
      setSettingToken(false);
    }
  };

  const handleConnectOAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authCode) {
      setFeedback({ type: 'error', msg: 'Please provide an authorization code.' });
      return;
    }
    setConnectingOAuth(true);
    setFeedback(null);
    try {
      const redirectUri = window.location.origin + '/admin/gmail';
      const res = await adminConnectGmail(authCode.trim(), redirectUri);
      setFeedback({ type: 'success', msg: res.message || 'Gmail connected successfully.' });
      setAuthCode('');
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string } } };
      setFeedback({ type: 'error', msg: errorObj.response?.data?.detail || 'OAuth connection failed.' });
    } finally {
      setConnectingOAuth(false);
    }
  };

  const handleDisconnect = async () => {
    if (!confirm('Are you sure you want to disconnect Gmail? Automated emails will be suspended.')) return;
    try {
      await adminDisconnectGmail();
      setFeedback({ type: 'success', msg: 'Gmail disconnected.' });
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string } } };
      setFeedback({ type: 'error', msg: errorObj.response?.data?.detail || 'Failed to disconnect Gmail.' });
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testEmail) return;
    setSendingTest(true);
    setTestResult(null);
    try {
      const res = await adminSendTestEmail(testEmail.trim());
      setTestResult({ success: true, msg: res.message || `Test email dispatched to ${testEmail}` });
      loadData();
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string } } };
      setTestResult({
        success: false,
        msg: errorObj.response?.data?.detail || 'Failed to send test email. Ensure Gmail is connected.',
      });
    } finally {
      setSendingTest(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24">
        <Loader2 className="w-8 h-8 animate-spin text-[#8B5CF6]" />
      </div>
    );
  }

  const failedCount = logs.filter((l) => l.status === 'failed').length;
  const sentCount = logs.filter((l) => l.status === 'sent').length;

  return (
    <div className="space-y-8 max-w-5xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-syne text-[#F5F4F8] flex items-center gap-3">
            <Mail className="text-[#8B5CF6]" size={26} />
            Gmail API &amp; Email Management
          </h1>
          <p className="text-sm text-[#96939F] mt-1">
            Configure automated studio emails for enquiries, client acknowledgements, and system alerts.
          </p>
        </div>
        <button
          onClick={handleRefresh}
          disabled={refreshing}
          className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-[#14141E] border border-[#24212D] text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-[#8B5CF6]/50 transition-all self-start sm:self-auto"
        >
          <RefreshCw size={14} className={refreshing ? 'animate-spin text-[#8B5CF6]' : ''} />
          <span>Refresh Status</span>
        </button>
      </div>

      {/* Global Feedback Banner */}
      {feedback && (
        <div
          className={`flex items-center gap-3 p-4 rounded-xl text-sm border ${
            feedback.type === 'success'
              ? 'bg-[#22C55E]/10 border-[#22C55E]/30 text-[#4ADE80]'
              : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#F87171]'
          }`}
        >
          {feedback.type === 'success' ? <CheckCircle2 size={18} /> : <AlertCircle size={18} />}
          <span>{feedback.msg}</span>
        </div>
      )}

      {/* Status Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {/* Connection Status */}
        <div className="p-5 rounded-xl bg-[#101018] border border-[#24212D] flex flex-col justify-between">
          <span className="text-xs uppercase tracking-wider text-[#96939F] font-semibold">Service Status</span>
          <div className="mt-3 flex items-center gap-2">
            {status?.is_connected ? (
              <>
                <CheckCircle2 size={20} className="text-[#22C55E]" />
                <span className="text-base font-bold text-white">Connected</span>
              </>
            ) : (
              <>
                <XCircle size={20} className="text-[#EF4444]" />
                <span className="text-base font-bold text-[#F87171]">Disconnected</span>
              </>
            )}
          </div>
          <span className="text-[11px] text-[#64748B] mt-2 truncate">
            {status?.studio_email || 'No mailbox linked'}
          </span>
        </div>

        {/* Total Sent */}
        <div className="p-5 rounded-xl bg-[#101018] border border-[#24212D] flex flex-col justify-between">
          <span className="text-xs uppercase tracking-wider text-[#96939F] font-semibold">Emails Delivered</span>
          <div className="mt-3 text-2xl font-bold font-syne text-[#22C55E]">{sentCount}</div>
          <span className="text-[11px] text-[#64748B] mt-2">Successful transmissions</span>
        </div>

        {/* Delivery Failures */}
        <div className="p-5 rounded-xl bg-[#101018] border border-[#24212D] flex flex-col justify-between">
          <span className="text-xs uppercase tracking-wider text-[#96939F] font-semibold">Failed Attempts</span>
          <div className={`mt-3 text-2xl font-bold font-syne ${failedCount > 0 ? 'text-[#EF4444]' : 'text-[#96939F]'}`}>
            {failedCount}
          </div>
          <span className="text-[11px] text-[#64748B] mt-2">Requires admin attention</span>
        </div>

        {/* Last Transmission */}
        <div className="p-5 rounded-xl bg-[#101018] border border-[#24212D] flex flex-col justify-between">
          <span className="text-xs uppercase tracking-wider text-[#96939F] font-semibold">Last Transmission</span>
          <div className="mt-3 text-sm font-semibold text-white flex items-center gap-1.5">
            <Clock size={15} className="text-[#8B5CF6]" />
            <span className="truncate">
              {status?.last_sent_at
                ? new Date(status.last_sent_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
                : 'None recorded'}
            </span>
          </div>
          <span className="text-[11px] text-[#64748B] mt-2">UTC Timestamp</span>
        </div>
      </div>

      {/* Main Connection Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Connection Setup Card */}
        <div className="p-6 rounded-2xl bg-[#0F0F16] border border-[#24212D] space-y-6">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-3">
              <Key className="text-[#8B5CF6]" size={20} />
              <h2 className="text-base font-bold text-white">Gmail API Connection</h2>
            </div>
            {status?.is_connected && (
              <button
                onClick={handleDisconnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold text-[#EF4444] bg-[#EF4444]/10 hover:bg-[#EF4444]/20 border border-[#EF4444]/30 transition-colors"
              >
                <Unlink size={13} /> Disconnect
              </button>
            )}
          </div>

          <p className="text-xs text-[#96939F] leading-relaxed">
            Connect the official studio Gmail account (e.g., <code className="text-[#C4B5FD]">contact@lumenforge.studio</code>).
            All notifications will be delivered from this address using Google's secure OAuth2 API.
          </p>

          {/* Form: Set direct refresh token */}
          <form onSubmit={handleSetToken} className="space-y-4 pt-2">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                Studio Sender Email
              </label>
              <input
                type="email"
                value={studioEmail}
                onChange={(e) => setStudioEmail(e.target.value)}
                placeholder="contact@lumenforge.studio"
                required
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                OAuth2 Refresh Token
              </label>
              <input
                type="password"
                value={refreshToken}
                onChange={(e) => setRefreshToken(e.target.value)}
                placeholder={status?.is_connected ? '•••••••••••••••• (Stored securely)' : '1//04... (paste Google refresh token)'}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
              <p className="text-[11px] text-[#64748B] mt-1">
                Obtained from Google Cloud Console / OAuth Playground with <code className="text-[#A78BFA]">gmail.send</code> scope.
              </p>
            </div>

            <button
              type="submit"
              disabled={settingToken}
              className="w-full py-2.5 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold tracking-wider uppercase hover:opacity-95 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2"
            >
              {settingToken ? (
                <>
                  <Loader2 size={15} className="animate-spin" /> Saving Credentials...
                </>
              ) : (
                <>
                  <Key size={15} /> Save &amp; Activate Refresh Token
                </>
              )}
            </button>
          </form>

          {status?.last_error && (
            <div className="p-3.5 rounded-lg bg-[#EF4444]/10 border border-[#EF4444]/25 text-xs text-[#F87171]">
              <strong className="block mb-1">Last Error:</strong>
              {status.last_error}
            </div>
          )}
        </div>

        {/* Send Test Email Card */}
        <div className="p-6 rounded-2xl bg-[#0F0F16] border border-[#24212D] space-y-6 flex flex-col justify-between">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <Send className="text-[#8B5CF6]" size={20} />
              <h2 className="text-base font-bold text-white">Send Test Email</h2>
            </div>
            <p className="text-xs text-[#96939F] leading-relaxed">
              Verify your Gmail configuration by dispatching an end-to-end branded studio test email to your personal address.
            </p>

            <form onSubmit={handleSendTest} className="space-y-4 mt-6">
              <div>
                <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                  Recipient Email
                </label>
                <input
                  type="email"
                  value={testEmail}
                  onChange={(e) => setTestEmail(e.target.value)}
                  placeholder="producer@example.com"
                  required
                  className="w-full px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
                />
              </div>

              <button
                type="submit"
                disabled={sendingTest || !status?.is_connected}
                className="w-full py-2.5 rounded-lg bg-[#161622] border border-[#8B5CF6]/50 hover:bg-[#7028E8]/20 text-[#E2E8F0] text-xs font-bold tracking-wider uppercase transition-colors disabled:opacity-40 flex items-center justify-center gap-2"
              >
                {sendingTest ? (
                  <>
                    <Loader2 size={15} className="animate-spin text-[#8B5CF6]" /> Dispatching Test...
                  </>
                ) : (
                  <>
                    <Send size={15} className="text-[#8B5CF6]" /> Send Test Transmission
                  </>
                )}
              </button>
            </form>

            {testResult && (
              <div
                className={`mt-4 p-3.5 rounded-lg text-xs border ${
                  testResult.success
                    ? 'bg-[#22C55E]/10 border-[#22C55E]/30 text-[#4ADE80]'
                    : 'bg-[#EF4444]/10 border-[#EF4444]/30 text-[#F87171]'
                }`}
              >
                {testResult.msg}
              </div>
            )}
          </div>

          <div className="p-4 rounded-xl bg-[#14141E] border border-[#24212D] text-xs space-y-1 text-[#96939F]">
            <div className="font-semibold text-white">Automated Triggers Active:</div>
            <div>• New client enquiry notification to studio</div>
            <div>• Instant client enquiry confirmation email</div>
            <div>• Password reset links</div>
            <div>• Client account email verification</div>
          </div>
        </div>
      </div>

      {/* Email Delivery Logs Table */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileText className="text-[#8B5CF6]" size={18} />
            <h2 className="text-lg font-bold text-white font-syne">Email Delivery Logs</h2>
          </div>
          <span className="text-xs text-[#96939F]">Recent 50 transmissions</span>
        </div>

        <div className="rounded-2xl bg-[#0F0F16] border border-[#24212D] overflow-hidden">
          {logs.length === 0 ? (
            <div className="p-8 text-center text-sm text-[#96939F]">
              No email transmissions recorded yet.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-[#14141E] border-b border-[#24212D] text-[#96939F] uppercase tracking-wider font-semibold">
                  <tr>
                    <th className="py-3 px-4">Recipient</th>
                    <th className="py-3 px-4">Subject</th>
                    <th className="py-3 px-4">Type</th>
                    <th className="py-3 px-4">Status</th>
                    <th className="py-3 px-4">Timestamp</th>
                    <th className="py-3 px-4">Error / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#24212D]/60 text-[#CBD5E1]">
                  {logs.map((log) => (
                    <tr key={log.id} className="hover:bg-[#14141E]/50 transition-colors">
                      <td className="py-3 px-4 font-medium text-white">{log.recipient_email}</td>
                      <td className="py-3 px-4 max-w-xs truncate">{log.subject}</td>
                      <td className="py-3 px-4">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#7028E8]/15 text-[#C4B5FD] border border-[#8B5CF6]/30">
                          {log.email_type}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        {log.status === 'sent' && (
                          <span className="inline-flex items-center gap-1 text-[#22C55E] font-semibold">
                            <CheckCircle2 size={13} /> Sent
                          </span>
                        )}
                        {log.status === 'failed' && (
                          <span className="inline-flex items-center gap-1 text-[#EF4444] font-semibold">
                            <XCircle size={13} /> Failed
                          </span>
                        )}
                        {log.status === 'pending' && (
                          <span className="inline-flex items-center gap-1 text-[#F59E0B] font-semibold">
                            <Clock size={13} /> Pending
                          </span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-[#96939F] whitespace-nowrap">
                        {log.sent_at
                          ? new Date(log.sent_at).toLocaleString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : '—'}
                      </td>
                      <td className="py-3 px-4 text-[11px] text-[#EF4444] max-w-xs truncate">
                        {log.error_message || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
export default AdminGmail;
