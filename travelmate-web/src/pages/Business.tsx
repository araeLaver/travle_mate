import React, { useState } from 'react';
import { Link } from 'react-router-dom';

const Business: React.FC = () => {
  const [company, setCompany] = useState('');
  const [contact, setContact] = useState('');
  const [message, setMessage] = useState('');
  const [notice, setNotice] = useState('');
  const body = `업체명: ${company}\n회신 연락처: ${contact}\n\n제휴 내용:\n${message}`;
  const email = `mailto:kdowndan@gmail.com?subject=${encodeURIComponent('[두리메이트] 제휴·광고 문의')}&body=${encodeURIComponent(body)}`;
  return (
    <main className="mx-auto max-w-xl px-6 py-12 text-ink dark:text-white">
      <Link to="/" className="text-sm underline">
        두리메이트 홈
      </Link>
      <h1 className="mt-10 text-3xl font-semibold">제휴·광고 문의</h1>
      <p className="mt-5 leading-7">
        여행지의 식당·카페·체험 운영자, 여행 커뮤니티와의 협업 제안을 받습니다. 지역과 제공할 수
        있는 혜택, 희망 기간을 알려주세요. 조건과 비용은 협의 후 결정합니다.
      </p>
      <form
        className="mt-8 space-y-5"
        onSubmit={event => {
          event.preventDefault();
          window.location.href = email;
          setNotice(
            '메일 앱에서 내용을 확인하고 보내주세요. 이 화면에서는 문의가 전송되지 않습니다.'
          );
        }}
      >
        <label className="block">
          업체·단체명
          <input
            required
            maxLength={100}
            value={company}
            onChange={event => setCompany(event.target.value)}
            className="mt-2 block w-full rounded border p-3 text-ink"
          />
        </label>
        <label className="block">
          회신 이메일
          <input
            required
            type="email"
            maxLength={200}
            value={contact}
            onChange={event => setContact(event.target.value)}
            className="mt-2 block w-full rounded border p-3 text-ink"
          />
        </label>
        <label className="block">
          제안 내용
          <textarea
            required
            maxLength={3000}
            rows={6}
            value={message}
            onChange={event => setMessage(event.target.value)}
            className="mt-2 block w-full rounded border p-3 text-ink"
          />
        </label>
        <p className="text-sm leading-6">
          입력한 내용으로 메일 앱을 엽니다. 메일 앱에서 직접 전송해주세요.
        </p>
        <button type="submit" className="rounded bg-ink px-5 py-3 font-semibold text-white">
          메일로 문의하기
        </button>
        <button
          type="button"
          className="ml-5 underline"
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(`받는 주소: kdowndan@gmail.com\n${body}`);
              setNotice('문의 내용을 복사했습니다. 이메일에 붙여넣어 보내주세요.');
            } catch {
              setNotice('복사하지 못했습니다. 아래 주소로 직접 보내주세요.');
            }
          }}
        >
          문의 내용 복사
        </button>
        {notice && (
          <p role="status" className="text-sm leading-6">
            {notice}
          </p>
        )}
      </form>
      <p className="mt-8 text-sm">
        이메일:{' '}
        <a href="mailto:kdowndan@gmail.com" className="underline">
          kdowndan@gmail.com
        </a>
      </p>
    </main>
  );
};
export default Business;
