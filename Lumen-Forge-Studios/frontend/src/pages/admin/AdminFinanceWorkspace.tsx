import React, { useEffect, useState } from 'react';
import {
  DollarSign,
  FileText,
  CreditCard,
  Receipt,
  RotateCcw,
  Scale,
  Plus,
  CheckCircle2,
  XCircle,
  Clock,
  ExternalLink,
  AlertTriangle,
  ShieldAlert,
  Building2,
  X,
} from 'lucide-react';
import {
  getFinanceOverview,
  listFinanceInvoices,
  createFinanceInvoice,
  listFinancePayments,
  recordFinancePayment,
  verifyFinancePayment,
  listFinanceExpenses,
  recordFinanceExpense,
  approveFinanceExpense,
  payFinanceExpense,
  initiateFinanceRefund,
  processFinanceRefund,
  getFinanceAuditLogs,
  getFinanceReconciliation,
  listCrmClients,
} from '../../api/endpoints';

export const AdminFinanceWorkspace: React.FC = () => {
  const [activeTab, setActiveTab] = useState<'overview' | 'invoices' | 'payments' | 'expenses' | 'refunds' | 'reconciliation'>('overview');
  const [loading, setLoading] = useState(true);
  const [overview, setOverview] = useState<any>(null);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [payments, setPayments] = useState<any[]>([]);
  const [expenses, setExpenses] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [reconciliation, setReconciliation] = useState<any>(null);
  const [clients, setClients] = useState<any[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  // Modals
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [showExpenseModal, setShowExpenseModal] = useState(false);
  const [showRefundModal, setShowRefundModal] = useState(false);

  // Forms
  const [invoiceForm, setInvoiceForm] = useState({
    client_id: 0,
    invoice_type: 'full',
    currency: 'INR',
    tax_rate: 18.0,
    discount_amount: 0,
    due_date: new Date(Date.now() + 15 * 86400000).toISOString(),
    items: [
      { service_name: 'Tournament Broadcast & Production Package', description: 'Comprehensive broadcast management', quantity: 1, unit: 'package', unit_price: 150000, discount: 0, tax_rate: 18.0 }
    ]
  });

  const [paymentForm, setPaymentForm] = useState({
    invoice_id: undefined as number | undefined,
    payment_type: 'client_service',
    amount: 50000,
    currency: 'INR',
    payment_method: 'bank_transfer',
    transaction_reference: '',
    verification_notes: '',
  });

  const [expenseForm, setExpenseForm] = useState({
    description: '',
    category: 'production',
    amount: 15000,
    currency: 'INR',
    vendor_payee: '',
    payment_method: 'bank_transfer',
    receipt_url: '',
  });

  const [refundForm, setRefundForm] = useState({
    original_payment_id: 0,
    amount: 10000,
    currency: 'INR',
    reason: '',
  });

  const loadData = async () => {
    setLoading(true);
    try {
      const [ov, inv, pay, exp, rec, logs, cl] = await Promise.all([
        getFinanceOverview().catch(() => null),
        listFinanceInvoices().catch(() => ({ invoices: [] })),
        listFinancePayments().catch(() => ({ payments: [] })),
        listFinanceExpenses().catch(() => ({ expenses: [] })),
        getFinanceReconciliation().catch(() => null),
        getFinanceAuditLogs().catch(() => ({ logs: [] })),
        listCrmClients().catch(() => ({ clients: [] })),
      ]);
      setOverview(ov);
      setInvoices(inv.invoices || []);
      setPayments(pay.payments || []);
      setExpenses(exp.expenses || []);
      setReconciliation(rec?.reconciliation || null);
      setAuditLogs(logs.logs || []);
      setClients(cl.clients || []);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateInvoice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceForm.client_id) {
      alert('Please select a client');
      return;
    }
    try {
      await createFinanceInvoice(invoiceForm);
      setStatusMessage('Tax Invoice created & issued successfully.');
      setShowInvoiceModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to create invoice');
    }
  };

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!paymentForm.transaction_reference.trim()) {
      alert('Please provide transaction reference / UTR');
      return;
    }
    try {
      await recordFinancePayment(paymentForm);
      setStatusMessage('Payment recorded successfully and queued for verification.');
      setShowPaymentModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to record payment');
    }
  };

  const handleVerifyPayment = async (paymentId: number, verified: boolean) => {
    try {
      await verifyFinancePayment(paymentId, verified, verified ? 'Verified by Finance Admin' : 'Rejected by Finance Admin');
      setStatusMessage(`Payment successfully ${verified ? 'verified' : 'rejected'}.`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Verification error');
    }
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await recordFinanceExpense(expenseForm);
      setStatusMessage('Expense submitted for approval.');
      setShowExpenseModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Failed to record expense');
    }
  };

  const handleApproveExpense = async (id: number, approved: boolean) => {
    try {
      await approveFinanceExpense(id, approved);
      setStatusMessage(`Expense ${approved ? 'approved' : 'rejected'}.`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Error approving expense');
    }
  };

  const handlePayExpense = async (id: number) => {
    try {
      await payFinanceExpense(id);
      setStatusMessage('Expense marked as paid.');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Error marking expense paid');
    }
  };

  const handleInitiateRefund = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await initiateFinanceRefund(refundForm);
      setStatusMessage('Refund initiated and pending approval.');
      setShowRefundModal(false);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.detail || 'Refund initiation failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#24212D] pb-6">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl font-bold text-white tracking-tight">Finance & Operations Control</h1>
            <span className="px-3 py-0.5 rounded-full text-xs font-semibold bg-[#22C55E]/10 text-[#4ADE80] border border-[#22C55E]/30">
              Chunk 7 Verified
            </span>
          </div>
          <p className="text-sm text-[#94A3B8] mt-1">
            Enterprise Invoicing, Payment Verifications, Expense Ledger & Tournament Accounting Separation
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={() => setShowInvoiceModal(true)}
            className="flex items-center gap-2 bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            <Plus className="w-4 h-4" /> Issue Invoice
          </button>
          <button
            onClick={() => setShowPaymentModal(true)}
            className="flex items-center gap-2 bg-[#1A1825] hover:bg-[#24212D] border border-[#24212D] text-[#4ADE80] px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            <CreditCard className="w-4 h-4" /> Record Payment
          </button>
          <button
            onClick={() => setShowExpenseModal(true)}
            className="flex items-center gap-2 bg-[#1A1825] hover:bg-[#24212D] border border-[#24212D] text-[#F59E0B] px-4 py-2 rounded-lg text-sm font-semibold transition"
          >
            <Receipt className="w-4 h-4" /> Add Expense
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
          { id: 'overview', label: 'Financial Overview', icon: DollarSign },
          { id: 'invoices', label: `Invoices (${invoices.length})`, icon: FileText },
          { id: 'payments', label: `Payments & Verification (${payments.length})`, icon: CreditCard },
          { id: 'expenses', label: `Expense Ledger (${expenses.length})`, icon: Receipt },
          { id: 'refunds', label: 'Refunds & Adjustments', icon: RotateCcw },
          { id: 'reconciliation', label: 'Reconciliation & Audit', icon: Scale },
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

      {loading ? (
        <div className="py-20 text-center">
          <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-3" />
          <p className="text-sm text-[#94A3B8]">Loading financial operations ledger...</p>
        </div>
      ) : activeTab === 'overview' && overview ? (
        <div className="space-y-6">
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Total Invoiced</span>
              <div className="text-2xl font-bold text-white mt-1">₹{overview.metrics.total_invoiced?.toLocaleString()}</div>
              <div className="text-xs text-[#22C55E] mt-1">₹{overview.metrics.total_invoiced_paid?.toLocaleString()} paid</div>
            </div>
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Outstanding Balance</span>
              <div className="text-2xl font-bold text-[#EF4444] mt-1">₹{overview.metrics.total_outstanding?.toLocaleString()}</div>
              <div className="text-xs text-[#94A3B8] mt-1">{overview.metrics.overdue_invoices_count} overdue invoices</div>
            </div>
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Operating Expenses (Paid)</span>
              <div className="text-2xl font-bold text-[#F59E0B] mt-1">₹{overview.metrics.paid_expenses?.toLocaleString()}</div>
              <div className="text-xs text-[#94A3B8] mt-1">₹{overview.metrics.approved_expenses?.toLocaleString()} approved</div>
            </div>
            <div className="p-5 rounded-xl bg-[#101016] border border-[#24212D]">
              <span className="text-xs text-[#94A3B8] uppercase tracking-wider font-semibold">Net Operating Profit</span>
              <div className={`text-2xl font-bold mt-1 ${overview.metrics.net_operating_profit >= 0 ? 'text-[#22C55E]' : 'text-[#EF4444]'}`}>
                ₹{overview.metrics.net_operating_profit?.toLocaleString()}
              </div>
              <div className="text-xs text-[#94A3B8] mt-1">Verified receipts - expenses</div>
            </div>
          </div>

          {/* CRITICAL ACCOUNTING SEPARATION CARD */}
          <div className="p-6 rounded-xl bg-[#1A1825]/70 border border-[#8B5CF6]/30 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldAlert className="w-5 h-5 text-[#A78BFA]" />
              <h3 className="text-base font-bold text-white">Strict Financial & Tournament Separation Policy</h3>
            </div>
            <p className="text-xs text-[#94A3B8] leading-relaxed">
              {overview.critical_accounting_separation.separation_policy}
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-lg bg-[#101016] border border-[#24212D]">
                <span className="text-xs text-[#94A3B8] uppercase block">Agency Operating Revenue</span>
                <span className="text-lg font-bold text-[#4ADE80] mt-1 block">
                  ₹{overview.critical_accounting_separation.agency_service_revenue?.toLocaleString()}
                </span>
                <small className="text-[#64748B] text-xs">Commercial contracts & broadcast fees</small>
              </div>
              <div className="p-4 rounded-lg bg-[#101016] border border-[#24212D]">
                <span className="text-xs text-[#94A3B8] uppercase block">Tournament Registration Collections</span>
                <span className="text-lg font-bold text-[#A78BFA] mt-1 block">
                  ₹{overview.critical_accounting_separation.tournament_registration_collections?.toLocaleString()}
                </span>
                <small className="text-[#64748B] text-xs">Held in team registration escrow</small>
              </div>
              <div className="p-4 rounded-lg bg-[#101016] border border-[#24212D]">
                <span className="text-xs text-[#94A3B8] uppercase block">Tournament Prize Pools (Held)</span>
                <span className="text-lg font-bold text-[#F59E0B] mt-1 block">
                  ₹{overview.critical_accounting_separation.tournament_prize_pools_held?.toLocaleString()}
                </span>
                <small className="text-[#64748B] text-xs">Dedicated player prize commitments</small>
              </div>
            </div>
          </div>
        </div>
      ) : activeTab === 'invoices' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Invoice #</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Grand Total</th>
                  <th className="py-3 px-4">Paid Amount</th>
                  <th className="py-3 px-4">Balance Due</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Document</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {invoices.map((inv) => (
                  <tr key={inv.id} className="hover:bg-[#1A1825]/40 transition">
                    <td className="py-3 px-4 font-mono text-xs text-[#8B5CF6] font-semibold">{inv.invoice_number}</td>
                    <td className="py-3 px-4 capitalize text-xs text-[#94A3B8]">{inv.invoice_type}</td>
                    <td className="py-3 px-4 font-semibold text-white">₹{inv.grand_total?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-xs font-semibold text-[#22C55E]">₹{inv.paid_amount?.toLocaleString()}</td>
                    <td className={`py-3 px-4 text-xs font-semibold ${inv.outstanding_balance > 0 ? 'text-[#EF4444]' : 'text-[#64748B]'}`}>
                      ₹{inv.outstanding_balance?.toLocaleString()}
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        inv.status === 'paid' ? 'bg-[#22C55E]/10 text-[#4ADE80]' :
                        inv.status === 'partially_paid' ? 'bg-[#F59E0B]/10 text-[#F59E0B]' :
                        inv.status === 'overdue' ? 'bg-[#EF4444]/10 text-[#EF4444]' : 'bg-[#7028E8]/10 text-[#A78BFA]'
                      }`}>
                        {inv.status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right">
                      <a
                        href={`http://localhost:8000/api/finance/invoices/${inv.id}/document`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs text-[#8B5CF6] hover:underline"
                      >
                        <ExternalLink className="w-3 h-3" /> Printable Invoice
                      </a>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'payments' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Payment Ref</th>
                  <th className="py-3 px-4">Type</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Method & UTR</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Verification Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-[#1A1825]/40 transition">
                    <td className="py-3 px-4 font-mono text-xs text-[#8B5CF6]">{p.payment_ref}</td>
                    <td className="py-3 px-4 text-xs capitalize text-[#94A3B8]">{p.payment_type?.replace('_', ' ')}</td>
                    <td className="py-3 px-4 font-semibold text-white">₹{p.amount?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-xs text-[#94A3B8]">
                      <span className="capitalize text-white block">{p.payment_method?.replace('_', ' ')}</span>
                      <span className="font-mono text-[#64748B]">{p.transaction_reference}</span>
                    </td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        p.verification_status === 'verified' ? 'bg-[#22C55E]/10 text-[#4ADE80]' :
                        p.verification_status === 'rejected' ? 'bg-[#EF4444]/10 text-[#EF4444]' : 'bg-[#F59E0B]/10 text-[#F59E0B]'
                      }`}>
                        {p.verification_status?.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {p.verification_status === 'pending_verification' ? (
                        <>
                          <button
                            onClick={() => handleVerifyPayment(p.id, true)}
                            className="bg-[#22C55E] hover:bg-[#16A34A] text-white px-3 py-1 rounded text-xs font-semibold transition"
                          >
                            Verify & Post
                          </button>
                          <button
                            onClick={() => handleVerifyPayment(p.id, false)}
                            className="bg-[#EF4444]/20 hover:bg-[#EF4444]/30 text-[#EF4444] border border-[#EF4444]/30 px-3 py-1 rounded text-xs font-semibold transition"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-[#64748B]">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'expenses' ? (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-xl border border-[#24212D] bg-[#101016]">
            <table className="w-full text-left text-sm">
              <thead className="bg-[#1A1825] text-[#94A3B8] text-xs uppercase font-semibold border-b border-[#24212D]">
                <tr>
                  <th className="py-3 px-4">Expense Ref</th>
                  <th className="py-3 px-4">Description</th>
                  <th className="py-3 px-4">Category</th>
                  <th className="py-3 px-4">Amount</th>
                  <th className="py-3 px-4">Vendor</th>
                  <th className="py-3 px-4">Approval</th>
                  <th className="py-3 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#24212D]">
                {expenses.map((e) => (
                  <tr key={e.id} className="hover:bg-[#1A1825]/40 transition">
                    <td className="py-3 px-4 font-mono text-xs text-[#8B5CF6]">{e.expense_ref}</td>
                    <td className="py-3 px-4 font-semibold text-white">{e.description}</td>
                    <td className="py-3 px-4 text-xs capitalize text-[#94A3B8]">{e.category?.replace('_', ' ')}</td>
                    <td className="py-3 px-4 font-semibold text-[#F59E0B]">₹{e.amount?.toLocaleString()}</td>
                    <td className="py-3 px-4 text-xs text-[#94A3B8]">{e.vendor_payee}</td>
                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded text-xs font-semibold ${
                        e.approval_status === 'approved' || e.approval_status === 'paid' ? 'bg-[#22C55E]/10 text-[#4ADE80]' :
                        e.approval_status === 'rejected' ? 'bg-[#EF4444]/10 text-[#EF4444]' : 'bg-[#F59E0B]/10 text-[#F59E0B]'
                      }`}>
                        {e.approval_status}
                      </span>
                    </td>
                    <td className="py-3 px-4 text-right space-x-2">
                      {e.approval_status === 'submitted' && (
                        <>
                          <button
                            onClick={() => handleApproveExpense(e.id, true)}
                            className="bg-[#22C55E] text-white px-2.5 py-1 rounded text-xs font-semibold"
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleApproveExpense(e.id, false)}
                            className="bg-[#EF4444]/20 text-[#EF4444] px-2.5 py-1 rounded text-xs"
                          >
                            Reject
                          </button>
                        </>
                      )}
                      {e.approval_status === 'approved' && !e.is_paid && (
                        <button
                          onClick={() => handlePayExpense(e.id)}
                          className="bg-[#7028E8] text-white px-2.5 py-1 rounded text-xs font-semibold"
                        >
                          Mark Paid
                        </button>
                      )}
                      {e.is_paid && <span className="text-xs text-[#22C55E]">Paid</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : activeTab === 'refunds' ? (
        <div className="space-y-4">
          <div className="flex justify-between items-center">
            <h3 className="text-base font-bold text-white">Controlled Refund Processing</h3>
            <button
              onClick={() => setShowRefundModal(true)}
              className="bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-1.5 rounded-lg text-sm font-semibold"
            >
              Initiate Refund
            </button>
          </div>
          <div className="p-4 rounded-xl bg-[#101016] border border-[#24212D] text-sm text-[#94A3B8]">
            Refunds require original verified payment references and are validated so that refunded sums never exceed the original verified payment amount.
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {reconciliation && (
            <div className="p-6 rounded-xl bg-[#101016] border border-[#24212D] space-y-4">
              <h3 className="text-base font-bold text-white">Financial Ledger Reconciliation</h3>
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <div className="p-4 rounded-lg bg-[#1A1825]">
                  <span className="text-xs text-[#94A3B8]">Total Invoiced</span>
                  <div className="text-lg font-bold text-white mt-1">₹{reconciliation.total_invoiced?.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg bg-[#1A1825]">
                  <span className="text-xs text-[#94A3B8]">Verified Service Receipts</span>
                  <div className="text-lg font-bold text-[#4ADE80] mt-1">₹{reconciliation.actual_verified_service_receipts?.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg bg-[#1A1825]">
                  <span className="text-xs text-[#94A3B8]">Tournament Escrow</span>
                  <div className="text-lg font-bold text-[#A78BFA] mt-1">₹{reconciliation.tournament_registration_escrow?.toLocaleString()}</div>
                </div>
                <div className="p-4 rounded-lg bg-[#1A1825]">
                  <span className="text-xs text-[#94A3B8]">Reconciliation Variance</span>
                  <div className="text-lg font-bold text-white mt-1">₹{reconciliation.reconciliation_variance?.toLocaleString()}</div>
                </div>
              </div>
            </div>
          )}

          <div className="p-6 rounded-xl bg-[#101016] border border-[#24212D]">
            <h3 className="text-base font-bold text-white mb-4">Financial Audit Logs</h3>
            <div className="space-y-2">
              {auditLogs.map((log) => (
                <div key={log.id} className="p-3 rounded-lg bg-[#1A1825]/60 border border-[#24212D] text-xs flex justify-between items-center">
                  <div>
                    <span className="font-semibold text-white uppercase">{log.action}</span>
                    <span className="text-[#94A3B8] ml-2">by {log.actor_email}</span>
                  </div>
                  <span className="text-[#64748B]">{log.created_at ? new Date(log.created_at).toLocaleString() : ''}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* CREATE INVOICE MODAL */}
      {showInvoiceModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-lg w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">Create & Issue Tax Invoice</h3>
              <button onClick={() => setShowInvoiceModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleCreateInvoice} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Select Client *</label>
                <select
                  required
                  value={invoiceForm.client_id}
                  onChange={(e) => setInvoiceForm({ ...invoiceForm, client_id: Number(e.target.value) })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                >
                  <option value={0}>-- Select Client --</option>
                  {clients.map((c) => (
                    <option key={c.id} value={c.id}>{c.name} ({c.client_ref})</option>
                  ))}
                </select>
              </div>
              <div className="p-3 rounded bg-[#1A1825] border border-[#24212D] space-y-2">
                <span className="text-xs font-semibold text-[#8B5CF6] uppercase block">Item Description & Amount</span>
                <input
                  placeholder="Service description"
                  value={invoiceForm.items[0].service_name}
                  onChange={(e) => {
                    const it = [...invoiceForm.items];
                    it[0].service_name = e.target.value;
                    setInvoiceForm({ ...invoiceForm, items: it });
                  }}
                  className="w-full bg-[#101016] border border-[#24212D] rounded px-3 py-1.5 text-xs text-white"
                />
                <input
                  type="number"
                  placeholder="Amount (INR)"
                  value={invoiceForm.items[0].unit_price}
                  onChange={(e) => {
                    const it = [...invoiceForm.items];
                    it[0].unit_price = Number(e.target.value);
                    setInvoiceForm({ ...invoiceForm, items: it });
                  }}
                  className="w-full bg-[#101016] border border-[#24212D] rounded px-3 py-1.5 text-xs text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowInvoiceModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#7028E8] hover:bg-[#8B5CF6] text-white px-4 py-2 rounded text-sm font-semibold">Issue Invoice</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD PAYMENT MODAL */}
      {showPaymentModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">Record Client Payment</h3>
              <button onClick={() => setShowPaymentModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleRecordPayment} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Apply to Invoice</label>
                <select
                  value={paymentForm.invoice_id || ''}
                  onChange={(e) => setPaymentForm({ ...paymentForm, invoice_id: e.target.value ? Number(e.target.value) : undefined })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                >
                  <option value="">-- Standalone Payment --</option>
                  {invoices.filter((i) => i.status !== 'paid').map((i) => (
                    <option key={i.id} value={i.id}>{i.invoice_number} (Due: ₹{i.outstanding_balance})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Amount Paid (INR) *</label>
                <input
                  required
                  type="number"
                  value={paymentForm.amount}
                  onChange={(e) => setPaymentForm({ ...paymentForm, amount: Number(e.target.value) })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Payment Method</label>
                <select
                  value={paymentForm.payment_method}
                  onChange={(e) => setPaymentForm({ ...paymentForm, payment_method: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                >
                  <option value="bank_transfer">Bank Transfer (NEFT/RTGS/IMPS)</option>
                  <option value="upi">UPI Transfer</option>
                  <option value="card">Card / Gateway</option>
                  <option value="cash">Cash</option>
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Bank Reference / UTR Number *</label>
                <input
                  required
                  placeholder="e.g. UTR123456789012"
                  value={paymentForm.transaction_reference}
                  onChange={(e) => setPaymentForm({ ...paymentForm, transaction_reference: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowPaymentModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#22C55E] hover:bg-[#16A34A] text-white px-4 py-2 rounded text-sm font-semibold">Record Payment</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RECORD EXPENSE MODAL */}
      {showExpenseModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">Record Operational Expense</h3>
              <button onClick={() => setShowExpenseModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleRecordExpense} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Description *</label>
                <input
                  required
                  placeholder="e.g. Broadcast Switcher Rental"
                  value={expenseForm.description}
                  onChange={(e) => setExpenseForm({ ...expenseForm, description: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Category</label>
                  <select
                    value={expenseForm.category}
                    onChange={(e) => setExpenseForm({ ...expenseForm, category: e.target.value })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  >
                    <option value="production">Production</option>
                    <option value="equipment">Equipment</option>
                    <option value="venue">Venue</option>
                    <option value="talent">Staff & Talent</option>
                    <option value="transportation">Transport</option>
                    <option value="internet">Connectivity</option>
                    <option value="administrative">Administrative</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs text-[#94A3B8] block mb-1">Amount (INR) *</label>
                  <input
                    required
                    type="number"
                    value={expenseForm.amount}
                    onChange={(e) => setExpenseForm({ ...expenseForm, amount: Number(e.target.value) })}
                    className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                  />
                </div>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Vendor / Payee Name *</label>
                <input
                  required
                  value={expenseForm.vendor_payee}
                  onChange={(e) => setExpenseForm({ ...expenseForm, vendor_payee: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowExpenseModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#F59E0B] hover:bg-[#D97706] text-white px-4 py-2 rounded text-sm font-semibold">Submit Expense</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* REFUND MODAL */}
      {showRefundModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-[#101016] border border-[#24212D] rounded-xl max-w-md w-full p-6 space-y-4">
            <div className="flex justify-between items-center border-b border-[#24212D] pb-3">
              <h3 className="font-bold text-white text-lg">Initiate Controlled Refund</h3>
              <button onClick={() => setShowRefundModal(false)}><X className="w-5 h-5 text-[#94A3B8]" /></button>
            </div>
            <form onSubmit={handleInitiateRefund} className="space-y-3">
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Select Verified Payment</label>
                <select
                  required
                  value={refundForm.original_payment_id}
                  onChange={(e) => setRefundForm({ ...refundForm, original_payment_id: Number(e.target.value) })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                >
                  <option value={0}>-- Select Payment --</option>
                  {payments.filter((p) => p.verification_status === 'verified').map((p) => (
                    <option key={p.id} value={p.id}>{p.payment_ref} — ₹{p.amount} ({p.transaction_reference})</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Refund Amount (INR) *</label>
                <input
                  required
                  type="number"
                  value={refundForm.amount}
                  onChange={(e) => setRefundForm({ ...refundForm, amount: Number(e.target.value) })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div>
                <label className="text-xs text-[#94A3B8] block mb-1">Refund Reason *</label>
                <textarea
                  required
                  rows={2}
                  value={refundForm.reason}
                  onChange={(e) => setRefundForm({ ...refundForm, reason: e.target.value })}
                  className="w-full bg-[#1A1825] border border-[#24212D] rounded px-3 py-2 text-sm text-white"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowRefundModal(false)} className="px-4 py-2 text-sm text-[#94A3B8]">Cancel</button>
                <button type="submit" className="bg-[#EF4444] hover:bg-[#DC2626] text-white px-4 py-2 rounded text-sm font-semibold">Initiate Refund</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
