import React, { useEffect, useState } from 'react';
import {
  Brain,
  Search,
  Plus,
  Edit2,
  Trash2,
  Upload,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  FileText,
  RotateCw,
  Eye,
  Sliders,
  Send,
  Loader2,
  Tag,
  ShieldCheck,
  X,
  FileCode,
  RefreshCw,
  Check,
  Archive,
  Layers,
} from 'lucide-react';
import {
  adminGetKnowledge,
  adminCreateKnowledge,
  adminUpdateKnowledge,
  adminDeleteKnowledge,
  adminSeedKnowledge,
  adminUploadKnowledgeDoc,
  adminGetKnowledgeDocuments,
  adminReprocessKnowledgeDoc,
  adminDeleteKnowledgeDoc,
  adminGetLumenAiConfig,
  adminUpdateLumenAiConfig,
  adminTestPreviewLumenAi,
} from '../../api/endpoints';
import type { KnowledgeItem, KnowledgeDocument, LumenAiConfig } from '../../types';

const CATEGORIES = [
  { value: 'all', label: 'All Categories' },
  { value: 'company_profile', label: 'Company Profile & Identity' },
  { value: 'services', label: 'Core Services' },
  { value: 'broadcast_production', label: 'Broadcast Production' },
  { value: 'graphics_design', label: 'Graphics & Design' },
  { value: 'motion_vfx', label: 'Motion Graphics & VFX' },
  { value: 'custom_solutions', label: 'Custom Production' },
  { value: 'tournament_operations', label: 'Tournament Operations' },
  { value: 'portfolio', label: 'Portfolio & Works' },
  { value: 'pricing', label: 'Pricing & Packages' },
  { value: 'tms', label: 'Tournament Management System (TMS)' },
  { value: 'faq', label: 'Frequently Asked Questions' },
  { value: 'contact', label: 'Contact Information' },
  { value: 'policies', label: 'Policies & Terms' },
  { value: 'custom', label: 'Custom Knowledge' },
];

export const AdminKnowledge: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'documents' | 'items' | 'config' | 'preview'>('documents');
  const [documents, setDocuments] = useState<KnowledgeDocument[]>([]);
  const [items, setItems] = useState<KnowledgeItem[]>([]);
  const [loadingDocs, setLoadingDocs] = useState(true);
  const [loadingItems, setLoadingItems] = useState(true);

  // Filters
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [statusFilter, setStatusFilter] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  // Item Editor Modal
  const [editingItem, setEditingItem] = useState<Partial<KnowledgeItem> | null>(null);
  const [savingItem, setSavingItem] = useState(false);

  // Document Upload Modal
  const [showUploadModal, setShowUploadModal] = useState(false);
  const [uploadCategory, setUploadCategory] = useState('custom');
  const [uploadTitle, setUploadTitle] = useState('');
  const [uploadFile, setUploadFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);

  // Document Preview Modal
  const [previewDoc, setPreviewDoc] = useState<KnowledgeDocument | null>(null);

  // AI Model Configuration
  const [aiConfig, setAiConfig] = useState<LumenAiConfig | null>(null);
  const [apiKeyInput, setApiKeyInput] = useState('');
  const [savingConfig, setSavingConfig] = useState(false);

  // Live Test Preview Playground
  const [previewPrompt, setPreviewPrompt] = useState('Hi, what services do you provide?');
  const [previewUserName, setPreviewUserName] = useState('Virat');
  const [previewResponse, setPreviewResponse] = useState<any>(null);
  const [runningPreview, setRunningPreview] = useState(false);

  // Feedback Notification
  const [feedback, setFeedback] = useState<{ type: 'success' | 'error'; msg: string } | null>(null);

  const loadDocuments = async () => {
    try {
      setLoadingDocs(true);
      const docs = await adminGetKnowledgeDocuments();
      setDocuments(docs);
    } catch (err) {
      console.error('Failed to load knowledge documents', err);
    } finally {
      setLoadingDocs(false);
    }
  };

  const loadItems = async () => {
    try {
      setLoadingItems(true);
      const data = await adminGetKnowledge({
        category: categoryFilter !== 'all' ? categoryFilter : undefined,
        status: statusFilter !== 'all' ? statusFilter : undefined,
        search: searchQuery || undefined,
      });
      setItems(data);
    } catch (err) {
      console.error('Failed to load knowledge items', err);
    } finally {
      setLoadingItems(false);
    }
  };

  const loadConfig = async () => {
    try {
      const cfg = await adminGetLumenAiConfig();
      setAiConfig(cfg);
    } catch (err) {
      console.error('Failed to load Lumen AI config', err);
    }
  };

  useEffect(() => {
    loadDocuments();
    loadItems();
    loadConfig();
  }, [categoryFilter, statusFilter]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    loadItems();
  };

  const handleSeedDefaults = async () => {
    if (!confirm('Populate knowledge base with verified Lumen Forge baseline knowledge?')) return;
    try {
      const res = await adminSeedKnowledge();
      setFeedback({ type: 'success', msg: res.message });
      loadItems();
    } catch {
      setFeedback({ type: 'error', msg: 'Failed to seed baseline knowledge.' });
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!uploadFile) return;
    setUploading(true);
    setFeedback(null);

    try {
      const res = await adminUploadKnowledgeDoc(uploadFile, uploadCategory, uploadTitle || undefined);
      setFeedback({ type: 'success', msg: res.message });
      setShowUploadModal(false);
      setUploadFile(null);
      setUploadTitle('');
      loadDocuments();
      loadItems();
    } catch (err: unknown) {
      const errorObj = err as { response?: { data?: { detail?: string } } };
      setFeedback({ type: 'error', msg: errorObj.response?.data?.detail || 'Document ingestion failed.' });
    } finally {
      setUploading(false);
    }
  };

  const handleReprocessDoc = async (docId: number) => {
    try {
      setFeedback({ type: 'success', msg: 'Reprocessing document...' });
      const res = await adminReprocessKnowledgeDoc(docId);
      setFeedback({ type: 'success', msg: res.message });
      loadDocuments();
      loadItems();
    } catch (err: any) {
      setFeedback({ type: 'error', msg: err.response?.data?.detail || 'Failed to reprocess document.' });
    }
  };

  const handleDeleteDoc = async (docId: number) => {
    if (!confirm('Are you sure you want to delete this document and all its indexed chunks?')) return;
    try {
      const res = await adminDeleteKnowledgeDoc(docId);
      setFeedback({ type: 'success', msg: res.message });
      loadDocuments();
      loadItems();
    } catch {
      setFeedback({ type: 'error', msg: 'Failed to delete document.' });
    }
  };

  const handleSaveItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingItem?.title || !editingItem?.content || !editingItem?.category) return;
    setSavingItem(true);
    setFeedback(null);

    try {
      if (editingItem.id) {
        await adminUpdateKnowledge(editingItem.id, editingItem);
        setFeedback({ type: 'success', msg: 'Knowledge item updated successfully.' });
      } else {
        await adminCreateKnowledge(editingItem);
        setFeedback({ type: 'success', msg: 'New knowledge record created.' });
      }
      setEditingItem(null);
      loadItems();
    } catch {
      setFeedback({ type: 'error', msg: 'Failed to save knowledge item.' });
    } finally {
      setSavingItem(false);
    }
  };

  const handleToggleStatus = async (item: KnowledgeItem, newStatus: string) => {
    try {
      await adminUpdateKnowledge(item.id, { status: newStatus });
      setFeedback({ type: 'success', msg: `Item #${item.id} marked as ${newStatus}.` });
      loadItems();
    } catch {
      setFeedback({ type: 'error', msg: 'Failed to update item status.' });
    }
  };

  const handleDeleteItem = async (id: number) => {
    if (!confirm('Are you sure you want to delete this knowledge record?')) return;
    try {
      await adminDeleteKnowledge(id);
      setFeedback({ type: 'success', msg: 'Knowledge item deleted.' });
      loadItems();
    } catch {
      setFeedback({ type: 'error', msg: 'Failed to delete knowledge item.' });
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!aiConfig) return;
    setSavingConfig(true);
    setFeedback(null);

    try {
      const payload: any = { ...aiConfig };
      if (apiKeyInput.trim()) {
        payload.gemini_api_key = apiKeyInput.trim();
      }
      await adminUpdateLumenAiConfig(payload);
      setFeedback({ type: 'success', msg: 'Lumen AI settings saved successfully.' });
      setApiKeyInput('');
      loadConfig();
    } catch {
      setFeedback({ type: 'error', msg: 'Failed to update Lumen AI config.' });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleRunPreview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!previewPrompt.trim()) return;
    setRunningPreview(true);
    setPreviewResponse(null);

    try {
      const res = await adminTestPreviewLumenAi(
        previewPrompt.trim(),
        previewUserName.trim() || undefined
      );
      setPreviewResponse(res);
    } catch (err) {
      alert('Failed to run test preview. Ensure backend is active.');
    } finally {
      setRunningPreview(false);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold font-syne text-[#F5F4F8] flex items-center gap-3">
            <Brain className="text-[#8B5CF6]" size={26} />
            Lumen AI &amp; Knowledge Base Manager
          </h1>
          <p className="text-sm text-[#96939F] mt-1">
            Connect master company knowledge documents to Google Gemini AI. Manage indexing, grounding rules, and live responses.
          </p>
        </div>

        {/* Global Action Buttons */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={() => setShowUploadModal(true)}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider hover:opacity-95 transition-opacity shadow-lg shadow-[#7028E8]/20"
          >
            <Upload size={14} /> Upload Knowledge Doc
          </button>
          <button
            onClick={() => {
              setEditingItem({
                category: 'services',
                title: '',
                content: '',
                summary: '',
                tags: '',
                section_heading: '',
                status: 'published',
                is_verified: true,
                display_order: items.length + 1,
              });
            }}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-[#14141E] border border-[#24212D] text-xs font-semibold text-[#CBD5E1] hover:text-white hover:border-[#8B5CF6]/50 transition-colors"
          >
            <Plus size={15} /> Add Record
          </button>
          <button
            onClick={handleSeedDefaults}
            title="Seed / Reset verified baseline knowledge"
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-[#14141E] border border-[#24212D] text-xs font-semibold text-[#A78BFA] hover:text-white transition-colors"
          >
            <RotateCw size={14} /> Seed Baseline
          </button>
        </div>
      </div>

      {/* Feedback Banner */}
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

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-[#24212D] pb-3 text-xs font-semibold overflow-x-auto">
        <button
          onClick={() => setActiveTab('documents')}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'documents'
              ? 'bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-white'
              : 'text-[#96939F] hover:text-white'
          }`}
        >
          <FileCode size={14} /> Uploaded Documents ({documents.length})
        </button>
        <button
          onClick={() => setActiveTab('items')}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'items'
              ? 'bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-white'
              : 'text-[#96939F] hover:text-white'
          }`}
        >
          <Layers size={14} /> Indexed Knowledge Chunks ({items.length})
        </button>
        <button
          onClick={() => setActiveTab('preview')}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'preview'
              ? 'bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-white'
              : 'text-[#96939F] hover:text-white'
          }`}
        >
          <Eye size={14} /> Admin Test Playground
        </button>
        <button
          onClick={() => setActiveTab('config')}
          className={`px-4 py-2 rounded-lg transition-colors flex items-center gap-2 whitespace-nowrap ${
            activeTab === 'config'
              ? 'bg-[#7028E8]/20 border border-[#8B5CF6]/50 text-white'
              : 'text-[#96939F] hover:text-white'
          }`}
        >
          <Sliders size={14} /> Gemini Model Settings
        </button>
      </div>

      {/* TAB 1: UPLOADED DOCUMENTS */}
      {activeTab === 'documents' && (
        <div className="space-y-6">
          <div className="flex items-center justify-between text-xs text-[#96939F]">
            <p>
              Master knowledge documents uploaded into the studio. Each document is parsed into semantic chunks and grounded into Gemini AI.
            </p>
            <button
              onClick={loadDocuments}
              className="inline-flex items-center gap-1.5 text-[#CBD5E1] hover:text-white"
            >
              <RefreshCw size={12} /> Refresh
            </button>
          </div>

          <div className="rounded-2xl bg-[#0F0F16] border border-[#24212D] overflow-hidden">
            {loadingDocs ? (
              <div className="p-12 text-center text-sm text-[#96939F] flex items-center justify-center gap-2">
                <Loader2 size={18} className="animate-spin text-[#8B5CF6]" />
                <span>Loading documents...</span>
              </div>
            ) : documents.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#96939F]">
                No documents uploaded yet. Click <strong>Upload Knowledge Doc</strong> above to index <code className="text-[#A78BFA]">Lumen_Forge_Studios_Master_Knowledge_Base.txt</code>.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#14141E] border-b border-[#24212D] text-[#96939F] uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4">Filename &amp; Size</th>
                      <th className="py-3 px-4">Ingestion Status</th>
                      <th className="py-3 px-4">Chunks Indexed</th>
                      <th className="py-3 px-4">Uploaded / Updated</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24212D]/60 text-[#CBD5E1]">
                    {documents.map((doc) => (
                      <tr key={doc.id} className="hover:bg-[#14141E]/50 transition-colors">
                        <td className="py-3.5 px-4 max-w-xs">
                          <div className="font-bold text-white text-xs flex items-center gap-2">
                            <FileCode size={15} className="text-[#8B5CF6]" />
                            <span>{doc.filename}</span>
                          </div>
                          <span className="text-[11px] text-[#64748B] block mt-0.5">
                            {(doc.file_size_bytes / 1024).toFixed(1)} KB • SHA: {doc.file_hash?.substring(0, 10)}...
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={`px-2.5 py-1 rounded text-[10px] font-bold uppercase tracking-wider ${
                              doc.status === 'Indexed'
                                ? 'bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30'
                                : doc.status === 'Processing'
                                ? 'bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30'
                                : doc.status === 'Failed'
                                ? 'bg-[#EF4444]/15 text-[#F87171] border border-[#EF4444]/30'
                                : 'bg-[#3B82F6]/15 text-[#60A5FA] border border-[#3B82F6]/30'
                            }`}
                          >
                            {doc.status}
                          </span>
                          {doc.error_message && (
                            <p className="text-[10px] text-[#EF4444] mt-1 max-w-xs">{doc.error_message}</p>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="font-semibold text-white">{doc.chunk_count}</span> chunks
                        </td>
                        <td className="py-3.5 px-4 text-[#96939F] text-[11px]">
                          {doc.updated_at ? new Date(doc.updated_at).toLocaleString() : 'N/A'}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => setPreviewDoc(doc)}
                            className="p-1.5 rounded-lg text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/20 transition-colors"
                            title="Preview Extracted Text"
                          >
                            <Eye size={14} />
                          </button>
                          <button
                            onClick={() => handleReprocessDoc(doc.id)}
                            className="p-1.5 rounded-lg text-[#A78BFA] hover:text-white hover:bg-[#7028E8]/20 transition-colors"
                            title="Reprocess Document"
                          >
                            <RefreshCw size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteDoc(doc.id)}
                            className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/20 transition-colors"
                            title="Delete Document"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: INDEXED KNOWLEDGE CHUNKS */}
      {activeTab === 'items' && (
        <div className="space-y-6">
          {/* Filters & Search */}
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#14141E] border border-[#24212D] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="px-3 py-2 rounded-lg bg-[#14141E] border border-[#24212D] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                <option value="all">All Statuses</option>
                <option value="published">Published (Public)</option>
                <option value="draft">Draft (Private)</option>
                <option value="archived">Archived</option>
              </select>
            </div>

            <form onSubmit={handleSearchSubmit} className="relative flex-1 max-w-md">
              <input
                type="text"
                placeholder="Search chunks by keyword, title, tag, section..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-4 py-2 rounded-lg bg-[#14141E] border border-[#24212D] text-xs text-white placeholder-[#64748B] focus:outline-none focus:border-[#8B5CF6]"
              />
              <Search size={14} className="absolute left-3 top-2.5 text-[#64748B]" />
            </form>
          </div>

          {/* Knowledge Table */}
          <div className="rounded-2xl bg-[#0F0F16] border border-[#24212D] overflow-hidden">
            {loadingItems ? (
              <div className="p-12 text-center text-sm text-[#96939F] flex items-center justify-center gap-2">
                <Loader2 size={18} className="animate-spin text-[#8B5CF6]" />
                <span>Loading knowledge chunks...</span>
              </div>
            ) : items.length === 0 ? (
              <div className="p-12 text-center text-sm text-[#96939F]">
                No knowledge records found matching your filters.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-[#14141E] border-b border-[#24212D] text-[#96939F] uppercase tracking-wider font-semibold">
                    <tr>
                      <th className="py-3 px-4">Title &amp; Section</th>
                      <th className="py-3 px-4">Category</th>
                      <th className="py-3 px-4">Status</th>
                      <th className="py-3 px-4">Source</th>
                      <th className="py-3 px-4 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#24212D]/60 text-[#CBD5E1]">
                    {items.map((item) => (
                      <tr key={item.id} className="hover:bg-[#14141E]/50 transition-colors">
                        <td className="py-3.5 px-4 max-w-sm">
                          <div className="font-bold text-white text-xs flex items-center gap-2">
                            <span>{item.title}</span>
                            {item.category === 'tms' && (
                              <span className="px-1.5 py-0.5 rounded text-[9px] font-bold uppercase bg-[#F59E0B]/20 text-[#FBBF24] border border-[#F59E0B]/30">
                                In Development
                              </span>
                            )}
                          </div>
                          {item.section_heading && (
                            <span className="text-[10px] text-[#A78BFA] block mt-0.5">
                              Section: {item.section_heading}
                            </span>
                          )}
                          <p className="text-[11px] text-[#96939F] mt-0.5 line-clamp-1">
                            {item.summary || item.content.substring(0, 90)}...
                          </p>
                          {item.tags && (
                            <div className="flex items-center gap-1 mt-1 text-[10px] text-[#8B5CF6]">
                              <Tag size={10} />
                              <span className="truncate max-w-xs">{item.tags}</span>
                            </div>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span className="px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider bg-[#7028E8]/15 text-[#C4B5FD] border border-[#8B5CF6]/30">
                            {item.category.replace('_', ' ')}
                          </span>
                        </td>
                        <td className="py-3.5 px-4">
                          <select
                            value={item.status}
                            onChange={(e) => handleToggleStatus(item, e.target.value)}
                            className={`px-2 py-1 rounded text-[10px] font-bold uppercase bg-[#14141E] border focus:outline-none ${
                              item.status === 'published'
                                ? 'text-[#4ADE80] border-[#22C55E]/40'
                                : item.status === 'draft'
                                ? 'text-[#FBBF24] border-[#F59E0B]/40'
                                : 'text-[#94A3B8] border-[#64748B]/40'
                            }`}
                          >
                            <option value="published">Published</option>
                            <option value="draft">Draft</option>
                            <option value="archived">Archived</option>
                          </select>
                        </td>
                        <td className="py-3.5 px-4 text-[#96939F] text-[11px]">
                          {item.source_doc_name || 'Baseline Seed'}
                        </td>
                        <td className="py-3.5 px-4 text-right space-x-2">
                          <button
                            onClick={() => setEditingItem(item)}
                            className="p-1.5 rounded-lg text-[#CBD5E1] hover:text-white hover:bg-[#7028E8]/20 transition-colors"
                            title="Edit Record"
                          >
                            <Edit2 size={14} />
                          </button>
                          <button
                            onClick={() => handleDeleteItem(item.id)}
                            className="p-1.5 rounded-lg text-[#EF4444] hover:bg-[#EF4444]/20 transition-colors"
                            title="Delete Record"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ADMIN TEST PLAYGROUND */}
      {activeTab === 'preview' && (
        <div className="p-6 rounded-2xl bg-[#0F0F16] border border-[#24212D] space-y-6">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Eye className="text-[#8B5CF6]" size={18} />
              Lumen AI Testing Playground
            </h2>
            <p className="text-xs text-[#96939F] mt-0.5">
              Test how Lumen AI will answer visitor questions using the indexed PostgreSQL/SQLite knowledge base and Gemini API.
            </p>
          </div>

          {/* Quick preset tests */}
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="text-[#96939F] py-1 text-[11px]">Quick Prompts:</span>
            {[
              'What is Lumen Forge Studios?',
              'What services does Lumen Forge provide?',
              'What is the difference between broadcast production and graphics?',
              'Has the Lumen Forge Tournament Management System launched?',
              'What types of tournaments is the TMS intended to manage?',
              'What is the capital of Mars?',
            ].map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPreviewPrompt(p)}
                className="px-2.5 py-1 rounded bg-[#161622] hover:bg-[#201D2C] border border-[#24212D] text-[#CBD5E1] hover:text-white text-[11px] transition-colors"
              >
                {p}
              </button>
            ))}
          </div>

          <form onSubmit={handleRunPreview} className="space-y-3">
            <div className="flex flex-col sm:flex-row gap-2">
              <input
                type="text"
                placeholder="User / Visitor Name (e.g. Virat)..."
                value={previewUserName}
                onChange={(e) => setPreviewUserName(e.target.value)}
                className="w-full sm:w-44 px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-xs text-white focus:outline-none focus:border-[#8B5CF6]"
                title="Simulate speaking with a specific user"
              />
              <input
                type="text"
                placeholder="Ask a question to test Lumen AI's personalized grounded response..."
                value={previewPrompt}
                onChange={(e) => setPreviewPrompt(e.target.value)}
                className="flex-1 px-4 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
              <button
                type="submit"
                disabled={runningPreview || !previewPrompt.trim()}
                className="px-5 py-2.5 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50 flex items-center justify-center gap-1.5 shadow-lg shadow-[#7028E8]/20"
              >
                {runningPreview ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
                <span>Send Test</span>
              </button>
            </div>
          </form>

          {previewResponse && (
            <div className="p-5 rounded-xl bg-[#141420] border border-[#24212D] space-y-4 animate-in fade-in">
              <div className="flex items-center justify-between text-xs text-[#96939F] pb-2 border-b border-[#24212D]">
                <span>
                  Engine: <strong className="text-[#4ADE80] font-mono">{previewResponse.model_used}</strong>
                </span>
                <span>
                  Retrieved Grounding Sources: <strong className="text-[#8B5CF6]">{previewResponse.sources.length} chunks</strong>
                </span>
              </div>

              <div className="text-sm text-[#E2E8F0] whitespace-pre-wrap leading-relaxed font-sans">
                {previewResponse.reply}
              </div>

              {previewResponse.sources.length > 0 && (
                <div className="pt-3 border-t border-[#24212D] text-xs">
                  <span className="font-semibold text-[#A78BFA] block mb-2">Grounding Sources Retrieved from Database:</span>
                  <div className="flex flex-wrap gap-2">
                    {previewResponse.sources.map((s: any) => (
                      <span key={s.id} className="px-2.5 py-1 rounded bg-[#201D2C] text-[#C4B5FD] text-[11px] border border-[#8B5CF6]/30">
                        [{s.category}] {s.section_heading || s.title}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: GEMINI MODEL SETTINGS */}
      {activeTab === 'config' && aiConfig && (
        <form onSubmit={handleSaveConfig} className="p-6 rounded-2xl bg-[#0F0F16] border border-[#24212D] space-y-6">
          <div className="flex items-center justify-between border-b border-[#24212D] pb-4">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Sliders className="text-[#8B5CF6]" size={18} />
                Gemini Model Configuration
              </h2>
              <p className="text-xs text-[#96939F] mt-0.5">
                Configure the Google Gemini model powering Lumen AI. Keys are stored securely on the backend.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-xs text-[#96939F]">Engine Status:</span>
              <span
                className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                  aiConfig.has_api_key
                    ? 'bg-[#22C55E]/15 text-[#4ADE80] border border-[#22C55E]/30'
                    : 'bg-[#F59E0B]/15 text-[#FBBF24] border border-[#F59E0B]/30'
                }`}
              >
                {aiConfig.has_api_key ? 'Gemini API Active' : 'Offline Grounded Mode'}
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                Gemini Model Name
              </label>
              <select
                value={aiConfig.model_name}
                onChange={(e) => setAiConfig({ ...aiConfig, model_name: e.target.value })}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              >
                <option value="gemini-flash-lite-latest">gemini-flash-lite-latest (Fastest &amp; Ultra-Low Latency)</option>
                <option value="gemini-flash-latest">gemini-flash-latest (General Production)</option>
                <option value="gemini-3.8-flash">gemini-3.8-flash (Latest Generation Preview)</option>
                <option value="gemini-pro-latest">gemini-pro-latest (High Complexity Reasoning)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                Gemini API Key (Google AI Studio)
              </label>
              <input
                type="password"
                placeholder={aiConfig.has_api_key ? '•••••••••••••••• (API Key Active)' : 'Paste Gemini API Key'}
                value={apiKeyInput}
                onChange={(e) => setApiKeyInput(e.target.value)}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
              <p className="text-[11px] text-[#64748B] mt-1">
                Leave empty to keep existing key. Overrides <code className="text-[#A78BFA]">GEMINI_API_KEY</code> in environment.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                Temperature ({aiConfig.temperature})
              </label>
              <input
                type="range"
                min="0.1"
                max="1.0"
                step="0.05"
                value={aiConfig.temperature}
                onChange={(e) => setAiConfig({ ...aiConfig, temperature: parseFloat(e.target.value) })}
                className="w-full accent-[#8B5CF6]"
              />
              <span className="text-[11px] text-[#64748B]">Lower values produce more grounded, deterministic answers.</span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
                Max Output Tokens ({aiConfig.max_output_tokens})
              </label>
              <input
                type="number"
                min="256"
                max="2048"
                step="128"
                value={aiConfig.max_output_tokens}
                onChange={(e) => setAiConfig({ ...aiConfig, max_output_tokens: parseInt(e.target.value) || 1024 })}
                className="w-full px-3.5 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-[#CBD5E1] uppercase tracking-wider mb-1.5">
              Custom Studio System Prompt Additions (Optional)
            </label>
            <textarea
              rows={4}
              placeholder="Add specific instructions for Lumen AI (e.g. current seasonal discounts, upcoming studio broadcasts, event highlights)..."
              value={aiConfig.system_prompt || ''}
              onChange={(e) => setAiConfig({ ...aiConfig, system_prompt: e.target.value })}
              className="w-full px-3.5 py-2.5 rounded-lg bg-[#161622] border border-[#24212D] text-sm text-white focus:outline-none focus:border-[#8B5CF6] resize-none"
            />
          </div>

          <button
            type="submit"
            disabled={savingConfig}
            className="px-6 py-2.5 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white text-xs font-bold uppercase tracking-wider disabled:opacity-50 flex items-center gap-2 shadow-lg shadow-[#7028E8]/20"
          >
            {savingConfig ? (
              <>
                <Loader2 size={15} className="animate-spin" /> Saving Settings...
              </>
            ) : (
              'Save Lumen AI Settings'
            )}
          </button>
        </form>
      )}

      {/* ─── Document Upload Modal ─── */}
      {showUploadModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-lg rounded-2xl bg-[#0F0F16] border border-[#24212D] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#24212D] pb-3">
              <h3 className="text-base font-bold text-white font-syne flex items-center gap-2">
                <Upload size={18} className="text-[#8B5CF6]" />
                Upload &amp; Index Knowledge Document
              </h3>
              <button onClick={() => setShowUploadModal(false)} className="text-[#96939F] hover:text-white">
                <X size={18} />
              </button>
            </div>

            <p className="text-xs text-[#96939F]">
              Upload a <code className="text-[#A78BFA]">.txt</code> or <code className="text-[#A78BFA]">.md</code> document.
              The backend will extract its text, split it into semantic searchable chunks, and index it into the database to power Lumen AI.
            </p>

            <form onSubmit={handleUploadDoc} className="space-y-4 text-xs">
              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Target Category</label>
                <select
                  value={uploadCategory}
                  onChange={(e) => setUploadCategory(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                >
                  {CATEGORIES.filter((c) => c.value !== 'all').map((c) => (
                    <option key={c.value} value={c.value}>{c.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Title (Optional)</label>
                <input
                  type="text"
                  placeholder="Defaults to original filename"
                  value={uploadTitle}
                  onChange={(e) => setUploadTitle(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Select File (.txt, .md)</label>
                <input
                  type="file"
                  accept=".txt,.md"
                  required
                  onChange={(e) => setUploadFile(e.target.files?.[0] || null)}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white file:mr-3 file:py-1 file:px-3 file:rounded-md file:border-0 file:text-xs file:bg-[#7028E8] file:text-white"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#24212D]">
                <button
                  type="button"
                  onClick={() => setShowUploadModal(false)}
                  className="px-4 py-2 rounded-lg bg-[#161622] text-[#96939F] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading || !uploadFile}
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white font-bold uppercase tracking-wider text-[11px] disabled:opacity-50 flex items-center gap-1.5"
                >
                  {uploading ? (
                    <>
                      <Loader2 size={13} className="animate-spin" /> Ingesting &amp; Indexing...
                    </>
                  ) : (
                    'Ingest & Index Document'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ─── Document Text Preview Modal ─── */}
      {previewDoc && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0F0F16] border border-[#24212D] p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-[#24212D] pb-3">
              <div>
                <h3 className="text-base font-bold text-white font-syne">{previewDoc.filename}</h3>
                <span className="text-[11px] text-[#A78BFA]">
                  Status: {previewDoc.status} • {previewDoc.chunk_count} chunks indexed
                </span>
              </div>
              <button onClick={() => setPreviewDoc(null)} className="text-[#96939F] hover:text-white">
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-4 rounded-xl bg-[#141420] border border-[#24212D] font-mono text-xs text-[#CBD5E1] whitespace-pre-wrap leading-relaxed">
              {previewDoc.extracted_preview || 'No preview available.'}
            </div>

            <div className="flex justify-end pt-2 border-t border-[#24212D]">
              <button
                type="button"
                onClick={() => setPreviewDoc(null)}
                className="px-4 py-2 rounded-lg bg-[#161622] text-[#96939F] hover:text-white text-xs font-semibold"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ─── Item Edit/Create Modal ─── */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-2xl rounded-2xl bg-[#0F0F16] border border-[#24212D] p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#24212D] pb-3">
              <h3 className="text-base font-bold text-white font-syne">
                {editingItem.id ? 'Edit Knowledge Chunk' : 'Add Knowledge Chunk'}
              </h3>
              <button onClick={() => setEditingItem(null)} className="text-[#96939F] hover:text-white">
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleSaveItem} className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Category</label>
                  <select
                    value={editingItem.category}
                    onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                  >
                    {CATEGORIES.filter((c) => c.value !== 'all').map((c) => (
                      <option key={c.value} value={c.value}>{c.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Status</label>
                  <select
                    value={editingItem.status}
                    onChange={(e) => setEditingItem({ ...editingItem, status: e.target.value })}
                    className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                  >
                    <option value="published">Published (Grounded in Lumen AI)</option>
                    <option value="draft">Draft (Private / Not Grounded)</option>
                    <option value="archived">Archived</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Broadcast Overlays & Lower Thirds Workflow"
                  value={editingItem.title || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, title: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Section Heading (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. 4. SERVICES AND CREATIVE CAPABILITIES > 4.1 ESPORTS BROADCAST PRODUCTION"
                  value={editingItem.section_heading || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, section_heading: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Tags (Comma-separated)</label>
                <input
                  type="text"
                  placeholder="e.g. overlays, scoreboards, bgmi, killfeed"
                  value={editingItem.tags || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, tags: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Summary (1-2 sentences)</label>
                <input
                  type="text"
                  placeholder="Concise overview of this knowledge item"
                  value={editingItem.summary || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, summary: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white"
                />
              </div>

              <div>
                <label className="block uppercase tracking-wider font-semibold text-[#CBD5E1] mb-1">Detailed Content (Markdown Supported) *</label>
                <textarea
                  rows={8}
                  required
                  placeholder="Comprehensive, accurate studio knowledge text that Lumen AI will cite and ground answers upon..."
                  value={editingItem.content || ''}
                  onChange={(e) => setEditingItem({ ...editingItem, content: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg bg-[#161622] border border-[#24212D] text-white font-mono text-xs resize-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="verifiedCheck"
                  checked={editingItem.is_verified || false}
                  onChange={(e) => setEditingItem({ ...editingItem, is_verified: e.target.checked })}
                  className="accent-[#8B5CF6]"
                />
                <label htmlFor="verifiedCheck" className="text-[#CBD5E1]">
                  Verified Studio Information (Admin Approved)
                </label>
              </div>

              <div className="flex justify-end gap-2 pt-2 border-t border-[#24212D]">
                <button
                  type="button"
                  onClick={() => setEditingItem(null)}
                  className="px-4 py-2 rounded-lg bg-[#161622] text-[#96939F] hover:text-white"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingItem}
                  className="px-5 py-2 rounded-lg bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] text-white font-bold uppercase tracking-wider text-[11px]"
                >
                  {savingItem ? 'Saving...' : 'Save Knowledge Record'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminKnowledge;
