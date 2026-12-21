import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useWallet } from '../hooks/useWallet';
import PageBackground from '../components/PageBackground';

const fadeInUp = {
  initial: { opacity: 0, y: 20 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.3 },
};

const WalletConnect: React.FC = () => {
  const navigate = useNavigate();
  const {
    isConnected,
    isVerified,
    isConnecting,
    walletAddress,
    walletInfo,
    networkInfo,
    error,
    connect,
    disconnect,
    isMetaMaskInstalled,
    shortAddress,
  } = useWallet();

  const handleConnect = async () => {
    await connect();
  };

  const handleDisconnect = async () => {
    await disconnect();
  };

  const features = [
    { icon: '🎨', label: '여행지 NFT 수집' },
    { icon: '💰', label: '포인트로 거래' },
    { icon: '🏆', label: '업적 달성 보상' },
    { icon: '📊', label: '랭킹 시스템' },
  ];

  return (
    <div className="min-h-[calc(100vh-68px)] bg-[#fafafa] dark:bg-[#0a0a0b] relative overflow-hidden">
      <PageBackground />

      <div className="max-w-4xl mx-auto px-4 py-6 sm:py-8 relative z-10">
        {/* Page Header */}
        <motion.header
          initial={{ y: -12, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          className="flex items-center justify-between gap-3 mb-8"
        >
          <button
            type="button"
            onClick={() => navigate(-1)}
            aria-label="뒤로 가기"
            className="inline-flex items-center gap-1.5 min-h-[44px] px-3.5 py-2 rounded-xl bg-white/90 dark:bg-gray-900/90 border border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-800 text-sm font-medium text-gray-800 dark:text-gray-100 transition-colors"
          >
            <span aria-hidden="true">←</span>
            <span>뒤로</span>
          </button>
          <h1 className="text-xl font-bold text-gray-900 dark:text-white">지갑 연결</h1>
          <div className="w-[72px]" aria-hidden="true" />
        </motion.header>

        {/* 연결 안내 */}
        {!isConnected && (
          <motion.div {...fadeInUp} className="text-center">
            <motion.div
              initial={{ scale: 0.8, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              className="w-24 h-24 mx-auto mb-6 bg-gradient-to-br from-amber-600 to-pink-600 rounded-3xl flex items-center justify-center shadow-2xl"
              aria-hidden="true"
            >
              <span className="text-5xl">👛</span>
            </motion.div>

            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mb-3">
              MetaMask 지갑 연결
            </h2>
            <p className="text-gray-600 dark:text-gray-300 mb-8 max-w-md mx-auto">
              Fryndo NFT 시스템은 Polygon 네트워크를 사용합니다. MetaMask 지갑을 연결하여 NFT를
              수집하고 관리하세요.
            </p>

            <motion.div
              {...fadeInUp}
              transition={{ delay: 0.1 }}
              className="grid grid-cols-2 gap-3 max-w-sm mx-auto mb-8"
            >
              {features.map((feature, index) => (
                <div
                  key={index}
                  className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-xl p-4 border border-gray-200/80 dark:border-gray-700/80 flex items-center gap-3"
                >
                  <span className="text-2xl" aria-hidden="true">
                    {feature.icon}
                  </span>
                  <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                    {feature.label}
                  </span>
                </div>
              ))}
            </motion.div>

            {!isMetaMaskInstalled ? (
              <motion.div {...fadeInUp} transition={{ delay: 0.2 }}>
                <p
                  role="alert"
                  className="text-amber-800 dark:text-amber-300 font-medium mb-4"
                >
                  MetaMask가 설치되어 있지 않습니다.
                </p>
                <a
                  href="https://metamask.io/download/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center min-h-[48px] px-8 py-3.5 bg-gradient-to-r from-amber-700 to-orange-700 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
                >
                  MetaMask 설치하기
                </a>
              </motion.div>
            ) : (
              <motion.button
                type="button"
                {...fadeInUp}
                transition={{ delay: 0.2 }}
                onClick={handleConnect}
                disabled={isConnecting}
                className="min-h-[48px] px-8 py-4 bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center gap-3 mx-auto"
              >
                {isConnecting ? (
                  <>
                    <div
                      className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin"
                      aria-hidden="true"
                    />
                    연결 중...
                  </>
                ) : (
                  <>
                    <img
                      src="https://upload.wikimedia.org/wikipedia/commons/3/36/MetaMask_Fox.svg"
                      alt="MetaMask"
                      className="w-6 h-6"
                    />
                    MetaMask 연결하기
                  </>
                )}
              </motion.button>
            )}

            {error && (
              <motion.p
                role="alert"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="mt-4 text-red-700 dark:text-red-300 font-medium"
              >
                {error}
              </motion.p>
            )}
          </motion.div>
        )}

        {/* 연결된 상태 */}
        {isConnected && (
          <motion.div {...fadeInUp} className="space-y-6">
            {/* 상태 배지 */}
            <div className="flex items-center justify-center gap-3">
              <span
                className={`px-4 py-2 rounded-full text-sm font-semibold ${
                  isVerified
                    ? 'bg-emerald-100 dark:bg-emerald-900/40 text-emerald-800 dark:text-emerald-200'
                    : 'bg-amber-100 dark:bg-amber-900/40 text-amber-900 dark:text-amber-200'
                }`}
              >
                {isVerified ? '✓ 검증됨' : '⏳ 검증 대기'}
              </span>
              {networkInfo && (
                <span
                  className={`px-4 py-2 rounded-full text-sm font-semibold ${
                    networkInfo.isTestnet
                      ? 'bg-purple-100 dark:bg-purple-900/40 text-purple-800 dark:text-purple-200'
                      : 'bg-blue-100 dark:bg-blue-900/40 text-blue-800 dark:text-blue-200'
                  }`}
                >
                  {networkInfo.name}
                </span>
              )}
            </div>

            {/* 지갑 카드 */}
            <motion.div
              {...fadeInUp}
              transition={{ delay: 0.1 }}
              className="bg-gradient-to-br from-violet-700 to-pink-700 rounded-2xl p-6 text-white shadow-xl"
            >
              <div className="flex items-center gap-4 mb-6">
                <img
                  src="https://upload.wikimedia.org/wikipedia/commons/3/36/MetaMask_Fox.svg"
                  alt="MetaMask"
                  className="w-12 h-12"
                />
                <div>
                  <p className="text-sm text-white/90">지갑 주소</p>
                  <p className="font-mono font-semibold" title={walletAddress || ''}>
                    {shortAddress}
                  </p>
                </div>
              </div>

              {walletInfo && (
                <div className="grid grid-cols-2 gap-4 pt-4 border-t border-white/25">
                  <div>
                    <p className="text-sm text-white/90">잔액</p>
                    <p className="font-semibold">{walletInfo.balanceFormatted}</p>
                  </div>
                  <div>
                    <p className="text-sm text-white/90">수집한 NFT</p>
                    <p className="font-semibold">{walletInfo.nftCount}개</p>
                  </div>
                  <div>
                    <p className="text-sm text-white/90">네트워크</p>
                    <p className="font-semibold">{walletInfo.networkName}</p>
                  </div>
                  <div>
                    <p className="text-sm text-white/90">Chain ID</p>
                    <p className="font-semibold">{walletInfo.chainId}</p>
                  </div>
                </div>
              )}
            </motion.div>

            {/* 네트워크 정보 */}
            {networkInfo && (
              <motion.div
                {...fadeInUp}
                transition={{ delay: 0.2 }}
                className="bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl p-6 border border-gray-200/80 dark:border-gray-700/80"
              >
                <h4 className="font-semibold text-gray-900 dark:text-white mb-4">네트워크 정보</h4>
                <div className="space-y-3 text-sm">
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-300">컨트랙트</span>
                    <span className="font-mono text-gray-900 dark:text-white">
                      {networkInfo.contractAddress
                        ? `${networkInfo.contractAddress.slice(0, 10)}...${networkInfo.contractAddress.slice(-8)}`
                        : '미설정'}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-gray-600 dark:text-gray-300">통화</span>
                    <span className="text-gray-900 dark:text-white font-medium">
                      {networkInfo.currencySymbol}
                    </span>
                  </div>
                  {networkInfo.blockExplorerUrl && (
                    <a
                      href={networkInfo.blockExplorerUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center min-h-[40px] font-semibold text-violet-700 dark:text-violet-300 hover:underline"
                    >
                      블록 탐색기 열기 →
                    </a>
                  )}
                </div>
              </motion.div>
            )}

            {/* 액션 버튼 */}
            <motion.div {...fadeInUp} transition={{ delay: 0.3 }} className="space-y-3">
              <button
                type="button"
                onClick={() => navigate('/nft/map')}
                className="w-full min-h-[48px] py-3.5 bg-gradient-to-r from-violet-600 to-pink-600 text-white font-semibold rounded-xl hover:opacity-90 transition-opacity"
              >
                NFT 수집하러 가기
              </button>
              <button
                type="button"
                onClick={() => navigate('/nft/collection')}
                className="w-full min-h-[48px] py-3.5 bg-white dark:bg-gray-800 text-gray-900 dark:text-white font-semibold rounded-xl border border-gray-300 dark:border-gray-600 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
              >
                내 컬렉션 보기
              </button>
              <button
                type="button"
                onClick={handleDisconnect}
                className="w-full min-h-[48px] py-3.5 bg-red-100 dark:bg-red-900/30 text-red-700 dark:text-red-300 font-semibold rounded-xl hover:bg-red-200 dark:hover:bg-red-900/40 transition-colors"
              >
                연결 해제
              </button>
            </motion.div>
          </motion.div>
        )}

        {/* 안내 섹션 */}
        <motion.div
          {...fadeInUp}
          transition={{ delay: 0.4 }}
          className="mt-12 bg-white/90 dark:bg-gray-900/90 backdrop-blur-xl rounded-2xl p-6 border border-gray-200/80 dark:border-gray-700/80"
        >
          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            <span aria-hidden="true">💜</span> Polygon 네트워크란?
          </h3>
          <p className="text-gray-600 dark:text-gray-300 text-sm mb-6 leading-relaxed">
            Polygon은 이더리움과 호환되는 레이어2 블록체인으로, 빠른 트랜잭션 속도와 저렴한 가스비를
            제공합니다. Fryndo는 Polygon Amoy 테스트넷을 사용합니다.
          </p>

          <h3 className="text-lg font-semibold text-gray-900 dark:text-white mb-3 flex items-center gap-2">
            <span aria-hidden="true">🪙</span> 테스트넷 MATIC 받기
          </h3>
          <p className="text-gray-600 dark:text-gray-300 text-sm leading-relaxed">
            NFT를 민팅하려면 소량의 MATIC이 필요합니다.{' '}
            <a
              href="https://faucet.polygon.technology/"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-violet-700 dark:text-violet-300 hover:underline"
            >
              Polygon Faucet
            </a>
            에서 무료로 테스트넷 MATIC을 받을 수 있습니다.
          </p>
        </motion.div>
      </div>
    </div>
  );
};

export default WalletConnect;
