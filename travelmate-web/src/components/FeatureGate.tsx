import React from 'react';
import { Link } from 'react-router-dom';
import { Clock } from 'lucide-react';
import { COMING_SOON_LABEL, FeatureKey, isFeatureEnabled } from '../config/features';
import { Badge } from './ui/badge';
import { Card } from './ui/card';
import { buttonVariants } from './ui/button';

const FEATURE_NAMES: Record<FeatureKey, string> = {
  payment: '결제',
  wallet: '지갑 연결',
  marketplace: 'NFT 마켓',
  pointShop: '포인트 샵',
  admin: '관리자 대시보드',
};

export const ComingSoon: React.FC<{ feature: FeatureKey }> = ({ feature }) => (
  <div className="flex min-h-[60vh] items-center justify-center bg-[#f8f8f7] px-5 py-16 dark:bg-zinc-950">
    <Card className="w-full max-w-md p-8 text-center" data-testid="coming-soon">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-zinc-100 dark:bg-zinc-800">
        <Clock className="h-6 w-6 text-zinc-700 dark:text-zinc-300" aria-hidden="true" />
      </div>
      <Badge variant="outline" className="mb-3">
        {COMING_SOON_LABEL}
      </Badge>
      <h1 className="text-xl font-bold text-zinc-950 dark:text-white">
        {FEATURE_NAMES[feature]} 기능을 준비하고 있어요
      </h1>
      <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
        조금만 기다려 주세요. 준비가 끝나면 바로 알려드릴게요.
      </p>
      <Link
        to="/"
        className={buttonVariants({ variant: 'default', size: 'md', className: 'mt-6' })}
      >
        홈으로 돌아가기
      </Link>
    </Card>
  </div>
);

/** 기능 플래그가 꺼져 있으면 "준비 중" 화면을, 켜져 있으면 children 을 렌더한다. */
const FeatureGate: React.FC<{ feature: FeatureKey; children: React.ReactNode }> = ({
  feature,
  children,
}) => (isFeatureEnabled(feature) ? <>{children}</> : <ComingSoon feature={feature} />);

export default FeatureGate;
