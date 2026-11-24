import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { getProject } from '../../api/endpoints';
import type { PortfolioProject } from '../../types';
import AmbientPurpleBackground from '../../components/animations/AmbientPurpleBackground';
import { useScrollReveal } from '../../hooks/useScrollReveal';

export const ProjectDetailPage: React.FC = () => {
  const { slug } = useParams<{ slug: string }>();
  const [project, setProject] = useState<PortfolioProject | null>(null);
  const [loading, setLoading] = useState(true);

  useScrollReveal('.reveal, .reveal-mask', undefined, [project]);

  useEffect(() => {
    if (slug) {
      setLoading(true);
      getProject(slug)
        .then(setProject)
        .catch(() => {})
        .finally(() => setLoading(false));
    }
  }, [slug]);

  if (loading) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 text-center relative overflow-hidden">
        <AmbientPurpleBackground />
        <div className="w-10 h-10 border-2 border-[#7028E8] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
        <p className="text-xs text-[#96939F] font-mono tracking-widest uppercase">Loading Case Study...</p>
      </div>
    );
  }

  if (!project) {
    return (
      <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-36 pb-24 text-center relative overflow-hidden">
        <AmbientPurpleBackground />
        <h2 className="text-2xl font-bold mb-4">Project Not Found</h2>
        <Link to="/portfolio" className="px-6 py-2 rounded-full bg-[#7028E8] text-white text-xs font-semibold hover:bg-[#8B5CF6] transition-colors">
          Back to Portfolio
        </Link>
      </div>
    );
  }

  return (
    <div className="bg-[#08080D] text-[#F5F4F8] min-h-screen pt-32 pb-24 relative overflow-hidden">
      <AmbientPurpleBackground />
      <div className="max-w-5xl mx-auto px-6 md:px-12 relative z-10">
        {/* Back Link */}
        <Link
          to="/portfolio"
          className="reveal inline-flex items-center gap-2 text-xs font-semibold text-[#96939F] hover:text-[#8B5CF6] mb-8 transition-colors group"
        >
          <ArrowLeft className="w-3.5 h-3.5 transition-transform group-hover:-translate-x-1" />
          <span>Back to Portfolio</span>
        </Link>

        {/* Hero Header */}
        <div className="mb-8 reveal">
          <div className="flex flex-wrap items-center gap-3 text-xs mb-4">
            <span className="px-3 py-1 rounded-full bg-[#7028E8]/20 border border-[#7028E8]/40 text-[#8B5CF6] font-bold uppercase tracking-wider">
              {project.category}
            </span>
            <span className="text-[#96939F]">•</span>
            <span className="text-[#96939F] font-mono">{project.year}</span>
            <span className="text-[#96939F]">•</span>
            <span className="text-[#F5F4F8] font-semibold">{project.client_name}</span>
          </div>

          <h1 className="text-3xl md:text-5xl font-extrabold tracking-tight mb-6">
            {project.title}
          </h1>
          <p className="text-base text-[#96939F] leading-relaxed max-w-3xl">
            {project.summary}
          </p>
        </div>

        {/* Hero Cover Image */}
        <div className="reveal relative rounded-2xl overflow-hidden border border-[#24212D] bg-[#101016] aspect-[16/9] mb-12 shadow-[0_0_60px_rgba(112,40,232,0.15)] group">
          <img
            src={project.cover_image_url}
            alt={project.title}
            className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
          />
        </div>

        {/* Case Study Body */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 mb-16">
          <div className="lg:col-span-8 reveal">
            <h3 className="text-xl font-bold mb-4 text-[#F5F4F8]">Production Overview</h3>
            <div className="text-sm text-[#A6A3AF] leading-relaxed space-y-4 whitespace-pre-line">
              {project.case_study_body || project.summary}
            </div>

            {/* Gallery images */}
            {project.gallery_urls && project.gallery_urls.length > 0 && (
              <div className="mt-8 space-y-6">
                <h4 className="text-xs font-bold uppercase tracking-widest text-[#8B5CF6]">
                  Production Gallery
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4" data-stagger>
                  {project.gallery_urls.map((img, i) => (
                    <div key={i} className="card-interactive rounded-xl overflow-hidden border border-[#24212D] aspect-video group">
                      <img
                        src={img}
                        alt={`Gallery ${i}`}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Sidebar Meta */}
          <div className="lg:col-span-4 reveal">
            <div className="card-interactive p-6 rounded-2xl bg-[#101016] border border-[#24212D] space-y-4">
              <div>
                <span className="text-[10px] text-[#64616F] uppercase tracking-wider block mb-1">
                  Client / Partner
                </span>
                <span className="text-sm font-bold text-white">{project.client_name}</span>
              </div>
              <div className="pt-3 border-t border-[#181722]">
                <span className="text-[10px] text-[#64616F] uppercase tracking-wider block mb-1">
                  Category
                </span>
                <span className="text-sm font-bold text-[#8B5CF6]">{project.category}</span>
              </div>
              <div className="pt-3 border-t border-[#181722]">
                <span className="text-[10px] text-[#64616F] uppercase tracking-wider block mb-1">
                  Year of Execution
                </span>
                <span className="text-sm font-mono text-white">{project.year}</span>
              </div>
              <div className="pt-4 border-t border-[#181722]">
                <Link
                  to="/contact"
                  className="w-full inline-flex items-center justify-center gap-2 py-3 rounded-full text-xs font-bold text-white bg-[#7028E8] hover:bg-[#8B5CF6] hover:scale-[1.02] active:scale-[0.98] transition-all shadow-[0_0_20px_rgba(112,40,232,0.4)] group"
                >
                  <span>Inquire for Similar Project</span>
                  <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-1" />
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
export default ProjectDetailPage;
