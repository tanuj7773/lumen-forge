import React, { useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { ArrowLeft, CheckCircle2, Radio } from 'lucide-react';
import { getTemplate } from '../../api/endpoints';
import { useAuth } from '../../contexts/AuthContext';
import type { Template } from '../../types';
import apiClient from '../../api/client';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const TemplateDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const navigate = useNavigate();
  const { user, roles, loading: authLoading } = useAuth();
  const [template, setTemplate] = useState<Template | null>(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState<string>('');
  const [creatingSession, setCreatingSession] = useState(false);

  const isOperator = !!user && (
    roles.includes('broadcast_operator') ||
    roles.includes('operator') ||
    roles.includes('event_staff') ||
    user.role === 'super_admin' ||
    user.role === 'admin' ||
    roles.includes('admin')
  );

  useScrollReveal('.reveal, .reveal-mask', undefined, [template]);

  useEffect(() => {
    if (slug && isOperator) {
      setLoading(true);
      getTemplate(slug)
        .then((data) => {
          setTemplate(data);
          setActiveImage(data.thumbnail_url || '');
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    } else if (!isOperator) {
      setLoading(false);
    }
  }, [slug, isOperator]);

  const [selectedTier, setSelectedTier] = useState<'silver' | 'gold' | 'platinum'>('silver');
  const [purchaseError, setPurchaseError] = useState<string | null>(null);

  if (authLoading) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isOperator) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 px-6 flex items-center justify-center">
        <div className="max-w-md w-full text-center p-8 rounded-3xl bg-[#101016] border border-[#24212D]">
          <div className="w-16 h-16 rounded-2xl bg-[#7028E8]/10 border border-[#7028E8]/30 flex items-center justify-center mx-auto mb-4 text-2xl">
            🔒
          </div>
          <h2 className="text-xl font-bold text-white mb-2 font-display">Broadcast Operator Access Only</h2>
          <p className="text-xs text-[#96939F] leading-relaxed mb-6">
            OBS overlay templates and broadcast HUD packages are restricted to verified studio operators and tournament production staff.
          </p>
          <div className="flex gap-3 justify-center">
            <Link
              to="/tournaments"
              className="px-5 py-2.5 rounded-full bg-[#7028E8] text-white text-xs font-semibold hover:bg-[#8B5CF6] transition-colors"
            >
              Explore Tournaments
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const tiers = [
    {
      id: 'silver',
      name: 'Silver Pass',
      badge: 'Free Broadcast Trial',
      price: 'Free',
      desc: '24-hour live OBS overlay session with real-time kill & score sync.',
      popular: false,
    },
    {
      id: 'gold',
      name: 'Gold Tournament',
      badge: 'Most Popular',
      price: '₹1,499',
      desc: '7-day tournament pass, custom team logos, WWCD & lineup screens.',
      popular: true,
    },
    {
      id: 'platinum',
      name: 'Platinum Pro',
      badge: 'Permanent License',
      price: '₹4,999',
      desc: 'Unlimited permanent access, OCR live stream ingestion, priority 24/7 desk.',
      popular: false,
    },
  ];

  const handleLaunchSession = async () => {
    if (!template) return;
    setCreatingSession(true);
    setPurchaseError(null);

    const token =
      localStorage.getItem('lumen_token') ||
      localStorage.getItem('lf_token') ||
      localStorage.getItem('pulsecast_token');

    if (!token) {
      navigate('/login');
      return;
    }

    try {
      const res = await apiClient.post(
        '/sessions/claim-free',
        {
          template_id: template.id,
          tier_slug: selectedTier,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const sessId = res.data.id || res.data.session_id;
      navigate(`/dashboard/sessions/${sessId}`);
    } catch (err: any) {
      console.error('Session provisioning error:', err);
      if (err?.response?.status === 401) {
        navigate('/login');
        return;
      }
      setPurchaseError(
        err?.response?.data?.detail || 'Failed to initialize broadcast session. Please try again.'
      );
    } finally {
      setCreatingSession(false);
    }
  };

  if (loading) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 text-center relative overflow-hidden">
        <AmbientPurpleBackground />
        <div className="w-10 h-10 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#96939F] font-mono tracking-widest uppercase">Initializing Studio Package...</p>
      </div>
    );
  }

  if (!template) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 text-center relative overflow-hidden">
        <AmbientPurpleBackground />
        <h2 className="text-2xl font-bold mb-4">Template Not Found</h2>
        <Link to="/templates" className="px-6 py-2 rounded-full bg-[#7028E8] text-white text-xs font-semibold hover:bg-[#8B5CF6] transition-colors">
          Back to Catalog
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-32 pb-24 relative overflow-hidden">
      <AmbientPurpleBackground />
      <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        <Link
          to="/templates"
          className="reveal inline-flex items-center gap-2 text-xs font-semibold text-[#96939F] hover:text-[#8B5CF6] mb-8 transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
          <span>Back to Templates Catalog</span>
        </Link>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          <div className="lg:col-span-7 reveal">
            <div className="relative rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] aspect-video mb-4 shadow-[0_0_50px_rgba(112,40,232,0.15)] group">
              <img
                src={activeImage || template.thumbnail_url || 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=1200&q=80'}
                alt={template.name}
                className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
              />
              <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#08080D]/80 backdrop-blur-md border border-[#24212D] text-[10px] font-bold tracking-widest text-[#8B5CF6] uppercase">
                {template.game}
              </div>
              <div className="absolute bottom-4 right-4 px-3 py-1.5 rounded bg-[#7028E8]/20 border border-[#7028E8]/40 text-xs font-bold text-[#8B5CF6] flex items-center gap-2 backdrop-blur-sm">
                <span className="w-2 h-2 rounded-full bg-[#8B5CF6] animate-pulse" />
                <span>OBS Browser Source Ready</span>
              </div>
            </div>

            {template.gallery_urls && template.gallery_urls.length > 0 && (
              <div className="flex items-center gap-3 overflow-x-auto pb-2" data-stagger>
                <button
                  onClick={() => setActiveImage(template.thumbnail_url || '')}
                  className={`w-24 h-16 rounded-xl overflow-hidden border flex-shrink-0 transition-all ${
                    activeImage === template.thumbnail_url
                      ? 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/40 scale-[1.02]'
                      : 'border-[#24212D] opacity-70 hover:opacity-100 hover:border-[#7028E8]/40'
                  }`}
                >
                  <img
                    src={template.thumbnail_url || ''}
                    alt="Thumbnail"
                    className="w-full h-full object-cover"
                  />
                </button>
                {template.gallery_urls.map((url, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(url)}
                    className={`w-24 h-16 rounded-xl overflow-hidden border flex-shrink-0 transition-all ${
                      activeImage === url
                        ? 'border-[#8B5CF6] ring-2 ring-[#8B5CF6]/40 scale-[1.02]'
                        : 'border-[#24212D] opacity-70 hover:opacity-100 hover:border-[#7028E8]/40'
                    }`}
                  >
                    <img src={url} alt={`Gallery ${i}`} className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between reveal">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#8B5CF6] mb-2 uppercase tracking-wider">
                <span>TITLE ID: #{template.id}</span>
                <span>•</span>
                <span>VIEWS: {template.view_count}</span>
              </div>
              <h1 className="text-3xl md:text-4xl font-extrabold tracking-tight mb-4 text-[#F5F4F8]">
                {template.name}
              </h1>
              <p className="text-sm text-[#96939F] leading-relaxed mb-8">
                {template.full_desc || template.short_desc}
              </p>

              <div className="mb-8">
                <span className="text-xs font-bold tracking-widest text-[#F5F4F8] uppercase block mb-3">
                  Select Production Tier
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3" data-stagger>
                  {tiers.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTier(t.id as any)}
                      className={`card-interactive p-4 rounded-xl text-left border transition-all ${
                        selectedTier === t.id
                          ? 'bg-[#7028E8]/15 border-[#8B5CF6] shadow-[0_0_25px_rgba(112,40,232,0.35)]'
                          : 'bg-[#101016] border-[#24212D] hover:border-[#383344]'
                      }`}
                    >
                      <div className="flex items-center justify-between mb-1">
                        <span className="text-xs font-bold text-white">{t.name}</span>
                        {t.popular && (
                          <span className="px-1.5 py-0.5 rounded text-[9px] font-bold bg-[#8B5CF6] text-black">
                            POPULAR
                          </span>
                        )}
                      </div>
                      <div className="text-lg font-extrabold text-[#8B5CF6] mb-1">{t.price}</div>
                      <p className="text-[10px] text-[#96939F] leading-tight">{t.desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              {purchaseError && (
                <div className="mb-4 p-3 rounded-xl bg-red-950/40 border border-red-500/40 text-xs text-red-200 animate-in fade-in">
                  {purchaseError}
                </div>
              )}

              <div className="p-6 rounded-2xl bg-[#101016] border border-[#24212D] mb-8 card-interactive">
                <span className="text-xs text-[#96939F] block mb-1 font-mono uppercase tracking-wider">Production Tier Standard</span>
                <div className="text-3xl font-extrabold text-white mb-2 font-display">
                  {template.starting_price
                    ? `₹${template.starting_price.toLocaleString('en-IN')}`
                    : 'Custom Quotation'}
                </div>
                <p className="text-[11px] text-[#64616F]">
                  Includes full WebSocket synchronization, low CPU usage in OBS, operator panel, and custom sponsor branding slots.
                </p>
              </div>

              <div className="mb-8">
                <h4 className="text-xs font-bold tracking-widest text-[#F5F4F8] uppercase mb-4">
                  Template Capabilities
                </h4>
                <div className="space-y-3" data-stagger>
                  {template.features?.map((f, i) => (
                    <div key={i} className="flex items-start gap-3 text-xs text-[#A6A3AF]">
                      <CheckCircle2 className="w-4 h-4 text-[#8B5CF6] flex-shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-4 pt-6 border-t border-[#181722]">
              <button
                onClick={handleLaunchSession}
                disabled={creatingSession}
                className="w-full sm:w-auto flex-1 py-4 px-6 rounded-full text-xs font-bold text-white bg-gradient-to-r from-[#7028E8] to-[#8B5CF6] hover:shadow-[0_0_30px_rgba(112,40,232,0.6)] hover:scale-[1.01] active:scale-[0.98] transition-all flex items-center justify-center gap-2"
              >
                <Radio className="w-4 h-4 animate-pulse" />
                <span>{creatingSession ? 'Launching Studio...' : 'Launch Operator Studio'}</span>
              </button>

              <Link
                to={`/contact?service=broadcasting&template=${template.slug}`}
                className="w-full sm:w-auto py-4 px-6 rounded-full text-xs font-bold text-[#F5F4F8] bg-[#101016] border border-[#24212D] hover:border-[#8B5CF6] hover:bg-[#181722] hover:scale-[1.01] active:scale-[0.98] transition-all text-center"
              >
                Request Customization
              </Link>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default TemplateDetailPage;
