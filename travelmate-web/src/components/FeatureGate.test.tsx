import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import FeatureGate from './FeatureGate';
import { FEATURE_FLAGS } from '../config/features';

describe('FeatureGate', () => {
  const original = { ...FEATURE_FLAGS };

  afterEach(() => {
    Object.assign(FEATURE_FLAGS, original);
  });

  test('shows coming-soon screen when the feature flag is off', () => {
    FEATURE_FLAGS.payment = false;
    render(
      <MemoryRouter>
        <FeatureGate feature="payment">
          <div>결제 페이지</div>
        </FeatureGate>
      </MemoryRouter>
    );

    expect(screen.getByTestId('coming-soon')).toBeInTheDocument();
    expect(screen.getByText('준비 중')).toBeInTheDocument();
    expect(screen.queryByText('결제 페이지')).not.toBeInTheDocument();
  });

  test('renders children when the feature flag is on', () => {
    FEATURE_FLAGS.wallet = true;
    render(
      <MemoryRouter>
        <FeatureGate feature="wallet">
          <div>지갑 페이지</div>
        </FeatureGate>
      </MemoryRouter>
    );

    expect(screen.getByText('지갑 페이지')).toBeInTheDocument();
    expect(screen.queryByTestId('coming-soon')).not.toBeInTheDocument();
  });
});
