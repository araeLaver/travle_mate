declare global {
  interface Window {
    gtag?: (...args: unknown[]) => void;
    dataLayer?: IArguments[];
  }
}

function getGtag(): NonNullable<Window['gtag']> {
  if (!window.gtag) {
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () {
      window.dataLayer?.push(arguments);
    };
  }
  return window.gtag;
}

export function trackPageView(path: string): void {
  getGtag()('config', 'G-GT2487FZ6L', { page_path: path });
}

export function trackEvent(
  eventName: string,
  params?: Record<string, string | number | boolean>
): void {
  getGtag()('event', eventName, params);
}

export function trackLoginSuccess(): void {
  trackEvent('login_success');
}

export function trackSignUpComplete(): void {
  trackEvent('sign_up_complete');
}

export function trackChatMessageSent(): void {
  trackEvent('chat_message_sent');
}

export function trackMatchRequestSent(receiverId?: string): void {
  trackEvent('match_request_sent', receiverId ? { receiverId } : undefined);
}

export function trackMatchRecommendationViewed(count?: number): void {
  trackEvent('match_recommendation_viewed', count !== undefined ? { count } : undefined);
}
