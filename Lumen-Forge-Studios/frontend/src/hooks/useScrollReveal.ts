import { useEffect, useRef } from 'react';

interface ScrollRevealOptions {
  threshold?: number;
  rootMargin?: string;
}

export function useScrollReveal(
  selector = '.reveal, .reveal-mask',
  options: ScrollRevealOptions = { threshold: 0.05, rootMargin: '0px 0px 50px 0px' },
  deps: any[] = []
) {
  const observerRef = useRef<IntersectionObserver | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    // Helper to reveal an element
    const revealElement = (el: Element) => {
      el.classList.add('visible');
    };

    // Helper to process stagger containers
    const processStaggerContainers = () => {
      const staggerContainers = document.querySelectorAll('[data-stagger]');
      staggerContainers.forEach((container) => {
        const children = Array.from(container.children) as HTMLElement[];
        children.forEach((child, index) => {
          if (!child.style.transitionDelay) {
            child.style.transitionDelay = `${index * 80}ms`;
          }
        });
      });
    };

    // Check if element is already in viewport
    const isInViewport = (el: Element) => {
      const rect = el.getBoundingClientRect();
      const windowHeight = window.innerHeight || document.documentElement.clientHeight;
      return rect.top <= windowHeight + 100 && rect.bottom >= -50;
    };

    if (prefersReduced) {
      document.querySelectorAll(selector).forEach(revealElement);
      return;
    }

    processStaggerContainers();

    // Create Intersection Observer
    observerRef.current = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            revealElement(entry.target);
            observerRef.current?.unobserve(entry.target);
          }
        });
      },
      {
        threshold: options.threshold ?? 0.05,
        rootMargin: options.rootMargin ?? '0px 0px 50px 0px',
      }
    );

    // Function to attach observer to all matching elements
    const observeAll = () => {
      processStaggerContainers();
      const elements = document.querySelectorAll(selector);
      elements.forEach((el) => {
        if (isInViewport(el)) {
          // Immediately reveal if it's already in the viewport
          revealElement(el);
        } else if (!el.classList.contains('visible')) {
          observerRef.current?.observe(el);
        }
      });
    };

    // Initial observation
    observeAll();

    // Quick safety fallback to reveal any viewport elements after a slight render delay
    const safetyTimer1 = setTimeout(observeAll, 100);
    const safetyTimer2 = setTimeout(observeAll, 500);

    // MutationObserver to catch dynamically fetched cards (Templates, Portfolio, etc.)
    const mutationObserver = new MutationObserver(() => {
      observeAll();
    });

    mutationObserver.observe(document.body, {
      childList: true,
      subtree: true,
    });

    return () => {
      clearTimeout(safetyTimer1);
      clearTimeout(safetyTimer2);
      observerRef.current?.disconnect();
      mutationObserver.disconnect();
    };
  }, [selector, options.threshold, options.rootMargin, ...deps]);
}

export function useRevealRef<T extends HTMLElement = HTMLDivElement>() {
  const ref = useRef<T>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!ref.current) return;
    if (prefersReduced) {
      ref.current.classList.add('visible');
      return;
    }

    const el = ref.current;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.classList.add('visible');
          observer.disconnect();
        }
      },
      { threshold: 0.05, rootMargin: '0px 0px 50px 0px' }
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return ref;
}

export default useScrollReveal;
