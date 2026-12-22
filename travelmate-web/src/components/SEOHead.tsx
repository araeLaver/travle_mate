import React from 'react';

export interface SEOHeadProps {
  title: string;
  description?: string;
  canonical?: string;
  noIndex?: boolean;
  jsonLd?: object;
  ogImage?: string;
  ogType?: string;
  ogUrl?: string;
  ogSiteName?: string;
  ogLocale?: string;
  twitterCard?: 'summary' | 'summary_large_image' | 'app' | 'player';
}

const DEFAULT_OG_IMAGE =
  'https://images.unsplash.com/photo-1476514525535-07fb3b4ae5f1?w=1200&h=630&q=85&auto=format&fit=crop';
const DEFAULT_SITE_NAME = 'Fryndo';
const DEFAULT_LOCALE = 'ko_KR';
const DEFAULT_OG_TYPE = 'website';
const DEFAULT_TWITTER_CARD = 'summary_large_image';

const SEOHead: React.FC<SEOHeadProps> = ({
  title,
  description,
  canonical,
  noIndex,
  jsonLd,
  ogImage,
  ogType,
  ogUrl,
  ogSiteName,
  ogLocale,
  twitterCard,
}) => {
  React.useEffect(() => {
    const fullTitle = title ? `${title} | Fryndo` : 'Fryndo';
    document.title = fullTitle;

    const setMeta = (name: string, content: string) => {
      let el = document.querySelector(`meta[name="${name}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.name = name;
        document.head.appendChild(el);
      }
      el.content = content;
    };

    const setMetaProperty = (property: string, content: string) => {
      let el = document.querySelector(`meta[property="${property}"]`) as HTMLMetaElement | null;
      if (!el) {
        el = document.createElement('meta');
        el.setAttribute('property', property);
        document.head.appendChild(el);
      }
      el.content = content;
    };

    const setLinkRel = (rel: string, href: string) => {
      let el = document.querySelector(`link[rel="${rel}"]`) as HTMLLinkElement | null;
      if (!el) {
        el = document.createElement('link');
        el.rel = rel;
        document.head.appendChild(el);
      }
      el.href = href;
    };

    const resolvedImage = ogImage || DEFAULT_OG_IMAGE;
    const resolvedType = ogType || DEFAULT_OG_TYPE;
    const resolvedUrl =
      ogUrl || canonical || (typeof window !== 'undefined' ? window.location.href : '');
    const resolvedSiteName = ogSiteName || DEFAULT_SITE_NAME;
    const resolvedLocale = ogLocale || DEFAULT_LOCALE;
    const resolvedTwitterCard = twitterCard || DEFAULT_TWITTER_CARD;

    if (description) {
      setMeta('description', description);
      setMetaProperty('og:description', description);
      setMeta('twitter:description', description);
    }

    if (noIndex) {
      setMeta('robots', 'noindex,nofollow');
    }

    if (canonical) {
      setLinkRel('canonical', canonical);
    }

    // Open Graph meta tags
    setMetaProperty('og:title', fullTitle);
    setMetaProperty('og:type', resolvedType);
    setMetaProperty('og:image', resolvedImage);
    setMetaProperty('og:site_name', resolvedSiteName);
    setMetaProperty('og:locale', resolvedLocale);
    if (resolvedUrl) {
      setMetaProperty('og:url', resolvedUrl);
    }

    // Twitter Card meta tags
    setMeta('twitter:card', resolvedTwitterCard);
    setMeta('twitter:title', fullTitle);
    setMeta('twitter:image', resolvedImage);

    if (jsonLd) {
      const existingScript = document.querySelector('script[data-seo-jsonld]');
      if (existingScript) {
        existingScript.textContent = JSON.stringify(jsonLd);
      } else {
        const script = document.createElement('script');
        script.type = 'application/ld+json';
        script.setAttribute('data-seo-jsonld', 'true');
        script.textContent = JSON.stringify(jsonLd);
        document.head.appendChild(script);
      }
    }
  }, [
    title,
    description,
    canonical,
    noIndex,
    jsonLd,
    ogImage,
    ogType,
    ogUrl,
    ogSiteName,
    ogLocale,
    twitterCard,
  ]);

  return null;
};

export default SEOHead;
