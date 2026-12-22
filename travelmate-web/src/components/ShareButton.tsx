import React, { useState, useRef, useEffect } from 'react';
import { useToast } from './Toast';

export interface ShareButtonProps {
  title: string;
  text?: string;
  url?: string;
  utmCampaign?: string;
  size?: 'sm' | 'md';
  variant?: 'icon' | 'button';
  className?: string;
}

const COPIED_TOAST_MESSAGE = '초대 링크가 복사되었습니다! 친구에게 공유해보세요';

/**
 * 기존 쿼리 파라미터를 보존하면서 UTM 파라미터를 부착한 공유 URL을 생성합니다.
 */
export function buildShareUrl(rawUrl?: string, utmCampaign?: string): string {
  const fallbackHref = typeof window !== 'undefined' ? window.location.href : 'https://fryndo.com/';
  const target = rawUrl || fallbackHref;

  try {
    const base = typeof window !== 'undefined' ? window.location.origin : 'https://fryndo.com';
    const parsed = new URL(target, base);
    parsed.searchParams.set('utm_source', 'share');
    parsed.searchParams.set('utm_medium', 'referral');
    if (utmCampaign) {
      parsed.searchParams.set('utm_campaign', utmCampaign);
    }
    return parsed.toString();
  } catch {
    const separator = target.includes('?') ? '&' : '?';
    const campaignParam = utmCampaign ? `&utm_campaign=${encodeURIComponent(utmCampaign)}` : '';
    return `${target}${separator}utm_source=share&utm_medium=referral${campaignParam}`;
  }
}

async function copyTextToClipboard(text: string): Promise<boolean> {
  if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
    try {
      await navigator.clipboard.writeText(text);
      return true;
    } catch {
      // Fall through to execCommand fallback
    }
  }

  if (typeof document === 'undefined') {
    return false;
  }

  try {
    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.setAttribute('readonly', '');
    textarea.style.position = 'fixed';
    textarea.style.top = '-9999px';
    textarea.style.left = '-9999px';
    document.body.appendChild(textarea);
    textarea.focus();
    textarea.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(textarea);
    return ok;
  } catch {
    return false;
  }
}

/**
 * ToastProvider 외부에서도 안전하게 동작하도록 useToast를 감쌉니다.
 */
function useSafeToast(): ReturnType<typeof useToast> | null {
  try {
    return useToast();
  } catch {
    return null;
  }
}

const ShareButton: React.FC<ShareButtonProps> = ({
  title,
  text,
  url,
  utmCampaign,
  size = 'md',
  variant = 'button',
  className = '',
}) => {
  const toast = useSafeToast();
  const [copied, setCopied] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    return () => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
      }
    };
  }, []);

  const markCopied = () => {
    setCopied(true);
    if (timerRef.current) {
      clearTimeout(timerRef.current);
    }
    timerRef.current = setTimeout(() => {
      setCopied(false);
    }, 2200);
  };

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();

    const shareUrl = buildShareUrl(url, utmCampaign);
    const shareText = text || title;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title,
          text: shareText,
          url: shareUrl,
        });
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
        // AbortError 외 오류 시 클립보드 복사로 폴백
      }
    }

    const copiedOk = await copyTextToClipboard(shareUrl);
    if (copiedOk) {
      markCopied();
      if (toast) {
        toast.success(COPIED_TOAST_MESSAGE);
      }
    } else if (toast) {
      toast.error('링크 복사에 실패했습니다. 주소창에서 직접 복사해주세요.');
    }
  };

  const sizeClasses =
    variant === 'icon'
      ? size === 'sm'
        ? 'min-h-[44px] min-w-[44px] p-2.5'
        : 'min-h-[44px] min-w-[44px] p-3'
      : size === 'sm'
        ? 'min-h-[44px] min-w-[44px] px-3 py-2 text-xs gap-1.5'
        : 'min-h-[44px] min-w-[44px] px-4 py-2.5 text-sm gap-2';

  const colorClasses = copied
    ? 'bg-emerald-700 text-white border-emerald-800 dark:bg-emerald-500 dark:text-gray-950 dark:border-emerald-400'
    : 'bg-white text-gray-800 border-gray-300 hover:bg-violet-50 hover:text-violet-900 hover:border-violet-400 dark:bg-gray-800 dark:text-gray-100 dark:border-gray-600 dark:hover:bg-violet-950/70 dark:hover:text-violet-100 dark:hover:border-violet-400';

  const accessibleLabel = copied ? `${title} 초대 링크 복사됨` : `${title} 초대 링크 공유하기`;

  return (
    <button
      type="button"
      onClick={handleShare}
      aria-label={accessibleLabel}
      title={accessibleLabel}
      className={`inline-flex items-center justify-center rounded-xl border font-semibold transition-all duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-violet-600 focus-visible:ring-offset-2 dark:focus-visible:ring-violet-400 dark:focus-visible:ring-offset-gray-900 shrink-0 ${sizeClasses} ${colorClasses} ${className}`.trim()}
    >
      {copied ? (
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2.5}
          aria-hidden="true"
        >
          <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
        </svg>
      ) : (
        <svg
          className="w-4 h-4 shrink-0"
          fill="none"
          viewBox="0 0 24 24"
          stroke="currentColor"
          strokeWidth={2}
          aria-hidden="true"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M8.684 13.342C8.886 12.938 9 12.482 9 12c0-.482-.114-.938-.316-1.342m0 2.684a3 3 0 110-2.684m0 2.684l6.632 3.316m-6.632-6l6.632-3.316m0 0a3 3 0 105.367-2.684 3 3 0 00-5.367 2.684zm0 9.316a3 3 0 105.368 2.684 3 3 0 00-5.368-2.684z"
          />
        </svg>
      )}
      {variant === 'button' && (
        <span className="whitespace-nowrap">{copied ? '복사됨 ✓' : '초대/공유'}</span>
      )}
    </button>
  );
};

export default ShareButton;
