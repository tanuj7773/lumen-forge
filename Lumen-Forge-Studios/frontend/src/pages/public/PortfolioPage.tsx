import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Search, ArrowRight } from 'lucide-react';
import { getPortfolio } from '../../api/endpoints';
import type { PortfolioProject } from '../../types';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const PortfolioPage: React.FC = () => {
  const [projects, setProjects] = useState<PortfolioProject[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeCategory, setActiveCategory] = useState<string>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const categories = [
    'All',
    'Broadcast Production',
    'Tournament Branding',
    'Event Management',
    'Motion Graphics',
  ];

  useScrollReveal('.reveal, .reveal-mask', undefined, [projects]);

  const fetchPortfolio = () => {
    setLoading(true);
    getPortfolio({
      category: activeCategory === 'All' ? undefined : activeCategory,
      search: searchQuery || undefined,
    })
      .then((res) => {
        setProjects(res.items);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchPortfolio();
  }, [activeCategory]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchPortfolio();
  };

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-32 pb-24 relative overflow-hidden">
      <AmbientPurpleBackground />
      <div className="max-w-7xl mx-auto px-6 md:px-12 relative z-10">
        {/* Header */}
        <div className="max-w-3xl mb-12 reveal">
          <span className="text-[11px] font-bold tracking-[0.25em] text-[#8B5CF6] uppercase block mb-3">
            AGENCY CASE STUDIES & SELECTED WORK
          </span>
          <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight mb-4">
            Agency Portfolio
          </h1>
          <p className="text-base text-[#96939F] leading-relaxed">
            Explore our international esports broadcast productions, arena LAN event management, and tournament visual identities produced for leading organizers and publishers.
          </p>
        </div>

        {/* Filter Bar */}
        <div className="reveal flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 p-2 rounded-2xl bg-[#101016]/90 backdrop-blur-md border border-[#24212D] mb-12" style={{ transitionDelay: '100ms' }}>
          <div className="flex items-center gap-2 overflow-x-auto pb-2 md:pb-0 scrollbar-none">
            {categories.map((c) => (
              <button
                key={c}
                onClick={() => setActiveCategory(c)}
                className={`px-4 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
                  activeCategory === c
                    ? 'bg-[#7028E8] text-white shadow-[0_0_15px_rgba(112,40,232,0.4)]'
                    : 'text-[#96939F] hover:text-white hover:bg-[#181722]'
                }`}
              >
                {c}
              </button>
            ))}
          </div>

          <form onSubmit={handleSearch} className="relative w-full md:w-72">
            <Search className="w-4 h-4 text-[#96939F] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Search projects..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-[#08080D] border border-[#24212D] rounded-xl pl-10 pr-4 py-2 text-xs text-white placeholder-[#64616F] focus:outline-none focus:border-[#8B5CF6]"
            />
          </form>
        </div>

        {/* Projects Grid */}
        {loading ? (
          <div className="py-24 text-center">
            <div className="w-8 h-8 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-xs text-[#96939F]">Loading projects...</p>
          </div>
        ) : projects.length === 0 ? (
          <div className="py-20 text-center rounded-2xl border border-[#24212D] bg-[#101016] reveal">
            <p className="text-sm text-[#96939F] mb-4">No portfolio projects found matching your criteria.</p>
            <button
              onClick={() => { setActiveCategory('All'); setSearchQuery(''); }}
              className="px-5 py-2 rounded-full text-xs font-semibold bg-[#7028E8] text-white"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-8" data-stagger>
            {projects.map((proj) => (
              <div
                key={proj.id}
                className="reveal card-interactive group rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] flex flex-col justify-between"
              >
                <div className="relative h-72 overflow-hidden">
                  <img
                    src={proj.cover_image_url}
                    alt={proj.title}
                    className="w-full h-full object-cover transition-transform duration-500 filter brightness-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#101016] via-transparent to-transparent" />
                  <div className="absolute top-4 left-4 px-3 py-1 rounded-full bg-[#08080D]/80 backdrop-blur-md border border-[#24212D] text-[10px] font-bold tracking-widest text-[#8B5CF6] uppercase">
                    {proj.category}
                  </div>
                  <div className="absolute top-4 right-4 text-xs font-mono text-[#96939F] px-3 py-1 rounded-full bg-[#08080D]/80 border border-[#24212D]">
                    {proj.year}
                  </div>
                </div>

                <div className="p-8">
                  <span className="text-xs font-bold text-[#8B5CF6] tracking-wider block mb-2 uppercase">
                    {proj.client_name}
                  </span>
                  <h3 className="text-2xl font-bold text-[#F5F4F8] mb-3 group-hover:text-[#8B5CF6] transition-colors">
                    {proj.title}
                  </h3>
                  <p className="text-xs text-[#96939F] leading-relaxed mb-6 line-clamp-3">
                    {proj.summary}
                  </p>

                  <div className="pt-4 border-t border-[#181722] flex items-center justify-between">
                    <Link
                      to={`/portfolio/${proj.slug}`}
                      className="inline-flex items-center gap-2 text-xs font-semibold text-white group-hover:text-[#8B5CF6] transition-colors"
                    >
                      <span>Read Case Study</span>
                      <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                    </Link>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
export default PortfolioPage;
