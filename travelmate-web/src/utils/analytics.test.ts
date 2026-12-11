import { trackEvent, trackPageView } from './analytics';

describe('analytics event queue', () => {
  beforeEach(() => {
    delete window.gtag;
    delete window.dataLayer;
  });

  it('queues page views and conversion events before the GA library loads', () => {
    trackPageView('/groups/42');
    trackEvent('group_joined', { source: 'group_detail' });

    expect(window.dataLayer).toHaveLength(2);
    expect(Array.from(window.dataLayer![0])).toEqual([
      'config',
      'G-GT2487FZ6L',
      { page_path: '/groups/42' },
    ]);
    expect(Array.from(window.dataLayer![1])).toEqual([
      'event',
      'group_joined',
      { source: 'group_detail' },
    ]);
  });
});
