import React from 'react';
import { Link } from 'react-router-dom';
import SEOHead from '../components/SEOHead';

const About: React.FC = () => (
  <main className="mx-auto max-w-2xl px-6 py-12 text-ink dark:text-white">
    <Link to="/" className="text-sm underline">
      두리메이트 홈
    </Link>
    <SEOHead
      title="두리메이트 소개"
      description="여행지에서 함께 밥 먹고, 카페에 가고, 짧은 일정을 함께할 사람을 찾는 동행 게시판입니다."
      canonical="https://doorimate.co.kr/about"
    />
    <h1 className="mt-10 text-3xl font-semibold">여행 중 짧은 약속을 함께할 사람</h1>
    <p className="mt-6 leading-8">
      혼자 여행해도 모든 시간을 혼자 보낼 필요는 없습니다. 두리메이트에서는 같은 여행지에 있는
      사람과 식사, 카페, 반나절 일정을 함께할 수 있도록 동행 모집글을 올리고 참여할 수 있습니다.
    </p>
    <h2 className="mt-10 text-xl font-semibold">이렇게 이용하세요</h2>
    <ol className="mt-4 list-decimal space-y-3 pl-6 leading-7">
      <li>여행지와 날짜가 맞는 모집글을 찾아보세요.</li>
      <li>마음에 드는 글에 참여하거나 직접 모집글을 올리세요.</li>
      <li>참여자와 대화하며 만날 장소와 비용을 정하세요.</li>
    </ol>
    <p className="mt-6 leading-7">
      동행 모집과 참여는 무료입니다. 처음 만날 때는 공공장소에서 약속하고, 비용과 일정은 미리
      확인해주세요. 만 18세 이상 이용할 수 있습니다.
    </p>
    <div className="mt-8 flex flex-wrap gap-6">
      <Link to="/#recruitments" className="underline">
        모집글 보기
      </Link>
      <Link to="/groups/create" className="underline">
        동행 모집글 쓰기
      </Link>
      <Link to="/business" className="underline">
        제휴·광고 문의
      </Link>
    </div>
    <p className="mt-12 border-t pt-6 text-sm">
      이용 문의:{' '}
      <a href="mailto:kdowndan@gmail.com" className="underline">
        kdowndan@gmail.com
      </a>
    </p>
  </main>
);
export default About;
