import React, { useEffect, useState } from 'react';
import {
  Users,
  Briefcase,
  FileText,
  TrendingUp,
  Plus,
  Search,
  Filter,
  CheckCircle2,
  Clock,
  ArrowRight,
  ExternalLink,
  Archive,
  RefreshCw,
  Building2,
  Mail,
  Phone,
  Calendar,
  AlertCircle,
  X,
  FileCheck,
} from 'lucide-react';
import {
  getCrmOverview,
  listCrmClients,
  createCrmClient,
  archiveCrmClient,
  restoreCrmClient,
  listCrmLeads,
  createCrmLead,
  updateCrmLead,
  convertCrmLead,
  listCrmQuotations,
  createCrmQuotation,
  updateCrmQuotationStatus,
  convertQuotationToProject,
  listCrmProjects,
  createCrmProject,
  addProjectMilestone,
} from '../../api/endpoints';

export const AdminCrmWorkspace: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'clients' | 'leads' | 'quotations' | 'projects'>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [leads, setLeads] = useState<any[]>([]);
  const [quotations, setQuotations] = useState<any[]>([]);
  const [projects, setProjects] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Modals
  const [showClientModal, setShowClientModal] = useState(false);
  const [showLeadModal, setShowLeadModal] = useState(false);
  const [showQuoteModal, setShowQuoteModal] = useState(false);
  const [showProjectModal, setShowProjectModal] = useState(false);

  // Forms
  const [clientForm, setClientForm] = useState({
    name: '',
    client_type: 'company',
    primary_contact_name: '',
    designation: '',
    email: '',
    phone: '',
    country: 'India',
    city: '',
    billing_address: '',
    gstin: '',
  });

  const [leadForm, setLeadForm] = useState({
    title: '',
    contact_name: '',
    contact_email: '',
    contact_phone: '',
    company_name: '',
    service_category: 'tournament_production',
    estimated_budget: 150000,
    priority: 'medium',
    lead_source: 'direct',
  });

  const [quoteForm, setQuoteForm] = useState({
    client_id: 0,
    title: '',
    tax_rate: 18.0,
    discount_amount: 0,
    items: [
      { service_name: 'Live Broadcast Production', description: 'Full studio setup & stream operation', quantity: 1, unit: 'package', unit_price: 100000, discount: 0, tax_rate: 18.0 }
    ]
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [ov, cl, ld, qt, pr] = await Promise.all([
        getCrmOverview().catch(() => null),
        listCrmClients().catch(() => ({ clients: [] })),
        listCrmLeads().catch(() => ({ leads: [] })),
        listCrmQuotations().catch(() => ({ quotations: [] })),
        listCrmProjects().catch(() => ({ projects: [] })),
      ]);
      setOverview(ov);
      setClients(cl.clients || []);
      setLeads(ld.leads || []);
      setQuotations(qt.quotations || []);
      setProjects(pr.projects || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateClient = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createCrmClient(clientForm, true);
      setStatusMessage('Client created successfully.');
      setShowClientModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create client');
    }
  };

  const handleCreateLead = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await createCrmLead(leadForm);
      setStatusMessage('Lead registered successfully.');
      setShowLeadModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create lead');
    }
  };

  const handleConvertLead = async (leadId: number) => {
    try {
      await convertCrmLead(leadId);
      setStatusMessage('Lead converted to Client successfully.');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to convert lead');
    }
  };

  const handleCreateQuotation = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quoteForm.client_id) {
      alert('Please select a client');
      return;
    }
    try {
      await createCrmQuotation(quoteForm);
      setStatusMessage('Quotation created successfully.');
      setShowQuoteModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create quotation');
    }
  };

  const handleAcceptQuoteAndConvert = async (quoteId: number) => {
    try {
      await updateCrmQuotationStatus(quoteId, 'accepted');
      await convertQuotationToProject(quoteId);
      setStatusMessage('Quotation accepted and converted to Commercial Project!');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Conversion failed');
    }
  };

  const handleArchiveClient = async (id: number) => {
    if (!confirm('Archive this client? All projects and invoices will remain intact.')) return;
    await archiveCrmClient(id);
    loadData();
  };

  const handleRestoreClient = async (id: number) => {
    await restoreCrmClient(id);
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#24212D] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">Commercial CRM Workspace</h1>
            <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-[#7028E8]/20 text-[#A78BFA] border border-[#8B5CF6]/30">
              Chunk 7 Production
            </span>
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            Enterprise Client Lifecycle, Commercial Opportunities, Quotations & Project Milestones
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowClientModal(true)}
            className="flex items-center gap-2 bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" /> New Client
          </button>
          <button
            onClick={() => setShowLeadModal(true)}
            className="flex items-center gap-2 bg-[#1A1825] hover:bg-[#24212D] border border-[#24212D] text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" /> New Lead
          </button>
          <button
            onClick={() => setShowQuoteModal(true)}
            className="flex items-center gap-2 bg-[#1A1825] hover:bg-[#24212D] border border-[#24212D] text-[#A78BFA] px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            <FileText className="w-4 h-4" /> New Quote
          </button>
        </div>
      </div>

      {statusMessage && (
        <div className="p-4 rounded-lg bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#4ADE80] text-sm flex items-center justify-between">
          <span>{statusMessage}</span>
          <button onClick={() => setStatusMessage(null)} className="text-[#4ADE80] hover:text-white"><X className="w-4 h-4" /></button>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex border-b border-[#24212D] gap-8">
        {[
          { id: 'overview', label: 'CRM Overview', icon: TrendingUp },
          { id: 'clients', label: `Clients (${clients.length})`, icon: Building2 },
          { id: 'leads', label: `Leads & Enquiries (${leads.length})`, icon: Users },
          { id: 'quotations', label: `Quotations (${quotations.length})`, icon: FileText },
          { id: 'projects', label: `Projects (${projects.length})`, icon: Briefcase },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id as any)}
              className={`flex items-center gap-2 pb-3 text-sm font-medium transition relative ${
                isActive ? 'text-white' : 'text-[#94A3B8] hover:text-white'
              }`}
            >
              <Icon className={`w-4 h-4 ${isActive ? 'text-[#8B5CF6]' : ''}`} />
              {tab.label}
              {isActive && <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-[#8B5CF6]" />}
            </button>
          );
        })}
      </div>

      {/* TAB CONTENT */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#94A3B8]">Loading commercial records...</p>
        </div>
      ) : activeTab === 'overview' && overview ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Total Clients</span>
              <div className="text-2xl font-bold text-white mt-1">{overview.metrics.total_clients}</div>
              <div className="text-xs text-[#22C55E] mt-1">{overview.metrics.active_clients} active accounts</div>
            </div>
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Open Opportunities</span>
              <div className="text-2xl font-bold text-[#A78BFA] mt-1">{overview.metrics.open_leads}</div>
              <div className="text-xs text-[#94A3B8] mt-1">{overview.metrics.new_enquiries} new enquiries</div>
            </div>
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Proposals Awaiting</span>
              <div className="text-2xl font-bold text-[#F59E0B] mt-1">{overview.metrics.proposals_awaiting_response}</div>
              <div className="text-xs text-[#94A3B8] mt-1">Pending client response</div>
            </div>
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Confirmed Projects</span>
              <div className="text-2xl font-bold text-[#22C55E] mt-1">{overview.metrics.confirmed_projects}</div>
              <div className="text-xs text-[#94A3B8] mt-1">Active delivery operations</div>
            </div>
          </div>

          <div className="p-6 rounded-xl bg-[#101016] border border-[#24212D]">
            <h3 className="text-base font-bold text-white mb-4">Recent CRM Activity Timeline</h3>
            <div className="space-y-3">
              {overview.recent_activities?.length > 0 ? (
                overview.recent_activities.map((act: any) => (
                  <div key={act.id} className="flex items-start gap-3 p-3 rounded-lg bg-[#1A1825]/50 border border-[#24212D]">
                    <Clock className="w-4 h-4 text-[#8B5CF6] mt-0.5" />
                    <div className="flex-1">
                      <div className="text-sm font-semibold text-white">{act.title}</div>
                      {act.description && <div className="text-xs text-[#94A3B8] mt-0.5">{act.description}</div>}
                    </div>
                    <span className="text-xs text-[#64748B]">
                      {act.created_at ? new Date(act.created_at).toLocaleDateString() : ''}
                    </span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-[#64748B] py-4 text-center">No recent activities recorded.</p>
              )}
            </div>
          </div>
        </div>
      ) : activeTab === 'clients' ? (
        <div className="space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div className="relative flex-1 max-w-md">
              <Search className="w-4 h-4 absolute left-3 top-3 text-[#64748B]" />
              <input
                type="text"
                placeholder="Search clients by name, email, city..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full bg-[#101016] border border-[#24212D] rounded-lg pl-9 pr-4 py-2 text-sm text-white placeholder-[#64748B] focus:border-[#7028E8] outline-none"
              />
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Ref & Name</th>
                  <th className="py-3 px-4">Contact</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {clients
                  .filter((c) => !searchQuery || c.name.toLowerCase().includes(searchQuery.toLowerCase()) || c.email.toLowerCase().includes(searchQuery.toLowerCase()))
                  .map((c) => (
                    <tr key={c.id} className="hover:bg-[#1A1825]/40 transition">
                      <td className="py-3 px-4">
                        <span className="text-xs text-[#8B5CF6] font-mono block">{c.client_ref}</span>
                        <span className="font-semibold text-white">{c.name}</span>
                      </td>
                      <td className="py-3 px-4">
                        <div className="text-white text-xs">{c.primary_contact_name}</div>
                        <div className="text-[#64748B] text-xs">{c.email}</div>
                      </td>
                      <td className="py-3 px-4">
                        <span className="capitalize text-xs text-[#94A3B8]">{c.client_type.replace('_', ' ')}</span>
                      </td>
                      <td className="py-3 px-4 text-xs text-[#94A3B8]">{c.city || c.country}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                          c.status === 'active' ? 'bg-[#22C55E]/10 text-[#4ADE80]' : 'bg-[#64748B]/10 text-[#94A3B8]'
                        }`}>
                          {c.status}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        {c.is_archived ? (
                          <button onClick={() => handleRestoreClient(c.id)} className="text-xs text-[#4ADE80] hover:underline">
                            Restore
                          </button>
                        ) : (
                          <button onClick={() => handleArchiveClient(c.id)} className="text-xs text-[#EF4444] hover:underline">
                            Archive
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'leads' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Ref & Opportunity</th>
                  <th className="py-3 px-4">Contact Person</th>
                  <th className="py-3 px-4">Budget</th>
                  <th className="py-3 px-4">Priority</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Convert / Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {leads.map((l) => (
                  <tr key={l.id} className="hover:bg-[#1A1825]/40 transition">
                    <td className="py-3 px-4">
                      <span className="text-xs text-[#8B5CF6] font-mono block">{l.lead_ref}</span>
                      <span className="font-semibold text-white">{l.title}</span>
                    </td>
                    <td className="py-3 px-4">
                      <div className="text-white text-xs">{l.contact_name}</div>
                      <div className="text-[#64748B] text-xs">{l.contact_email}</div>
                    </td>
                    <td className="py-3 px-4 text-xs font-semibold text-white">
                      {l.currency} {l.estimated_budget?.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-xs uppercase font-bold ${
                        l.priority === 'urgent' ? 'text-[#EF4444] bg-[#EF4444]/10' :
                        l.priority === 'high' ? 'text-[#F59E0B] bg-[#F59E0B]/10' : 'text-[#94A3B8]'
                      }`}>
                        {l.priority}
                      </span>
                    </td>
                    <td className="py-3 px-4">
                      <span className="capitalize text-xs text-[#A78BFA] bg-[#7028E8]/10 px-2 py-0.5 rounded border border-[#8B5CF6]/20">
                        {l.status.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      {l.status !== 'won' ? (
                        <button
                          onClick={() => handleConvertLead(l.id)}
                          className="bg-[#22C55E]/10 hover:bg-[#22C55E]/20 text-[#4ADE80] border border-[#22C55E]/30 px-3 py-1 rounded text-xs font-semibold transition"
                        >
                          Convert to Client
                        </button>
                      ) : (
                        <span className="text-xs text-[#22C55E] font-semibold">Won / Converted</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'quotations' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Quote Number</th>
                  <th className="py-3 px-4">Title</th>
                  <th className="py-3 px-4">Grand Total</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Document & Workflow</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {quotations.map((q) => (
                  <tr key={q.id} className="hover:bg-[#1A1825]/40 transition">
                    <td className="py-3 px-4 font-mono text-xs text-[#8B5CF6]">
                      {q.quotation_number} (v{q.version})
                    </td>
                    <td className="py-3 px-4 font-semibold text-white">{q.title}</td>
                    <td className="py-3 px-4 font-semibold text-[#4ADE80]">
                      {q.currency} {q.grand_total?.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className="capitalize text-xs text-[#A78BFA] bg-[#7028E8]/10 px-2 py-0.5 rounded border border-[#8B5CF6]/20">
                        {q.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      <a
                        href={`http://localhost:8000/api/crm/quotations/${q.id}/document`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#8B5CF6] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> View Printable Quote
                      </a>
                      {q.status !== 'accepted' && (
                        <button
                          onClick={() => handleAcceptQuoteAndConvert(q.id)}
                          className="bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-3 py-1 rounded text-xs font-semibold transition"
                        >
                          Accept & Convert
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Project Ref</th>
                  <th className="py-3 px-4">Project Name</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Contract Amount</th>
                  <th className="py-3 px-4">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {projects.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1A1825]/40 transition">
                    <td className="py-3 px-4 font-mono text-xs text-[#8B5CF6]">{p.project_ref}</td>
                    <td className="py-3 px-4 font-semibold text-white">{p.name}</td>
                    <td className="py-3 px-4 text-xs capitalize text-[#94A3B8]">{p.category?.replace('_', ' ')}</td>
                    <td className="py-3 px-4 font-semibold text-[#4ADE80]">
                      {p.currency} {p.contracted_amount?.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className="capitalize text-xs text-[#22C55E] bg-[#22C55E]/10 px-2 py-0.5 rounded border border-[#22C55E]/20">
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CREATE CLIENT MODAL */}
      {showClientModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">Add New Client Account</h3>
              <button onClick={() => setShowClientModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleCreateClient} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Client / Org Name *</label>
                <input
                  required
                  value={clientForm.name}
                  onChange={(e) => setClientForm({ ...clientForm, name: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Primary Contact *</label>
                  <input
                    required
                    value={clientForm.primary_contact_name}
                    onChange={(e) => setClientForm({ ...clientForm, primary_contact_name: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Email Address *</label>
                  <input
                    required
                    type="email"
                    value={clientForm.email}
                    onChange={(e) => setClientForm({ ...clientForm, email: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Phone</label>
                  <input
                    value={clientForm.phone}
                    onChange={(e) => setClientForm({ ...clientForm, phone: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">City</label>
                  <input
                    value={clientForm.city}
                    onChange={(e) => setClientForm({ ...clientForm, city: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">GSTIN / Tax ID</label>
                <input
                  value={clientForm.gstin}
                  onChange={(e) => setClientForm({ ...clientForm, gstin: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowClientModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-2 rounded text-sm font-semibold">Save Client</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE LEAD MODAL */}
      {showLeadModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">New Commercial Opportunity / Lead</h3>
              <button onClick={() => setShowLeadModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleCreateLead} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Opportunity Title *</label>
                <input
                  required
                  placeholder="e.g. BGMI Invitational Broadcast Production"
                  value={leadForm.title}
                  onChange={(e) => setLeadForm({ ...leadForm, title: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Contact Name *</label>
                  <input
                    required
                    value={leadForm.contact_name}
                    onChange={(e) => setLeadForm({ ...leadForm, contact_name: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Contact Email *</label>
                  <input
                    required
                    type="email"
                    value={leadForm.contact_email}
                    onChange={(e) => setLeadForm({ ...leadForm, contact_email: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Estimated Budget (INR)</label>
                  <input
                    type="number"
                    value={leadForm.estimated_budget}
                    onChange={(e) => setLeadForm({ ...leadForm, estimated_budget: Number(e.target.value) })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Priority</label>
                  <select
                    value={leadForm.priority}
                    onChange={(e) => setLeadForm({ ...leadForm, priority: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  >
                    <option value="low">Low</option>
                    <option value="medium">Medium</option>
                    <option value="high">High</option>
                    <option value="urgent">Urgent</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowLeadModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-2 rounded text-sm font-semibold">Save Lead</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* CREATE QUOTATION MODAL */}
      {showQuoteModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-xl w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">Create Commercial Quotation</h3>
              <button onClick={() => setShowQuoteModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleCreateQuotation} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Select Client *</label>
                <select
                  required
                  value={quoteForm.client_id}
                  onChange={(e) => setQuoteForm({ ...quoteForm, client_id: Number(e.target.value) })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                >
                  <option value={0}>-- Select Client --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.client_ref})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Quotation Title *</label>
                <input
                  required
                  placeholder="e.g. Esports Invitational Production Package"
                  value={quoteForm.title}
                  onChange={(e) => setQuoteForm({ ...quoteForm, title: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="p-3 rounded bg-[#1A1825] border border-[#24212D] space-y-2">
                <span className="text-xs font-semibold text-[#8B5CF6] uppercase tracking-wider block">Line Item #1</span>
                <input
                  placeholder="Service Name"
                  value={quoteForm.items[0].service_name}
                  onChange={(e) => {
                    const it = [...quoteForm.items];
                    it[0].service_name = e.target.value;
                    setQuoteForm({ ...quoteForm, items: it });
                  }}
                  className="w-full bg-[#101016] border border-[#24212D] rounded px-3 py-1.5 text-xs text-white"
                />
                <div className="grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    placeholder="Unit Price"
                    value={quoteForm.items[0].unit_price}
                    onChange={(e) => {
                      const it = [...quoteForm.items];
                      it[0].unit_price = Number(e.target.value);
                      setQuoteForm({ ...quoteForm, items: it });
                    }}
                    className="w-full bg-[#101016] border border-[#24212D] rounded px-3 py-1.5 text-xs text-white"
                  />
                  <input
                    type="number"
                    placeholder="Discount"
                    value={quoteForm.items[0].discount}
                    onChange={(e) => {
                      const it = [...quoteForm.items];
                      it[0].discount = Number(e.target.value);
                      setQuoteForm({ ...quoteForm, items: it });
                    }}
                    className="w-full bg-[#101016] border border-[#24212D] rounded px-3 py-1.5 text-xs text-white"
                  />
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowQuoteModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-2 rounded text-sm font-semibold">Generate Quotation</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
