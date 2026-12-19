import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useParams, useNavigate } from 'react-router-dom';
import { chatRestService } from '../services/chatRestService';
import { groupService, TravelGroup } from '../services/groupService';
import { authService } from '../services/authService';
import { authLink } from '../services/authDestination';
import { trackEvent } from '../utils/analytics';
import SEOHead from '../components/SEOHead';

export default function GroupDetail() {
  const { groupId } = useParams<{ groupId: string }>();
  const navigate = useNavigate();
  const [group, setGroup] = useState<TravelGroup | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [actionMessage, setActionMessage] = useState('');
  const [joining, setJoining] = useState(false);
  const [chatting, setChatting] = useState(false);
  const trackedViewId = useRef<string | null>(null);
  const isMember = group?.members.some(member => member.id === String(authService.getUser()?.id));
  const startConversation = async (id: string, name: string) => {
    if (chatting) return;
    setChatting(true);
    try {
      const room = await chatRestService.createChatRoom({
        roomName: name,
        roomType: 'PRIVATE',
        participantIds: [id],
      });
      trackEvent('chat_started', { source: 'group_detail' });
      navigate(`/chat/${room.id}`);
    } catch {
      setActionMessage('대화를 시작하지 못했어요. 잠시 후 다시 시도해주세요.');
    } finally {
      setChatting(false);
    }
  };
  const shareUrl = `${window.location.origin}/groups/${groupId}`;
  const copyInvite = async () => {
    if (!group) return;
    const invitation = `${group.name}\n${group.destination} · ${group.startDate.toLocaleDateString('ko-KR')} ~ ${group.endDate.toLocaleDateString('ko-KR')}\n함께할 동행을 모집해요. 상세 일정은 모집글에서 확인하세요.\n${shareUrl}`;
    try {
      await navigator.clipboard.writeText(invitation);
      setActionMessage('초대 문구와 링크를 복사했어요. 공유가 허용된 곳에 알려보세요.');
      trackEvent('group_invite_copied');
    } catch {
      setActionMessage('자동 복사가 어려워요. 아래 모집글 주소를 선택해 복사해주세요.');
    }
  };
  const join = async () => {
    if (!group || joining) return;
    setJoining(true);
    try {
      if (await groupService.joinGroup(group.id)) {
        setActionMessage('참여했어요. 아래 참여 멤버에게 대화를 걸어 약속을 맞춰보세요.');
        trackEvent('group_joined', { source: 'group_detail' });
        await load();
      } else setActionMessage('참여하지 못했어요. 모집 상태를 확인해주세요.');
    } catch {
      setActionMessage('참여하지 못했어요. 잠시 후 다시 시도해주세요.');
    } finally {
      setJoining(false);
    }
  };
  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const loadedGroup = await groupService.getGroup(groupId || '');
      setGroup(loadedGroup);
      if (loadedGroup && trackedViewId.current !== loadedGroup.id) {
        trackedViewId.current = loadedGroup.id;
        trackEvent('recruitment_viewed');
      }
    } catch {
      setError('그룹 정보를 불러오지 못했습니다. 잠시 후 다시 시도해주세요.');
    } finally {
      setLoading(false);
    }
  }, [groupId]);
  useEffect(() => {
    void load();
  }, [load]);
  return (
    <section className="max-w-3xl mx-auto p-6 light-surface" aria-busy={loading}>
      <Link to="/groups" className="text-primary-600">
        ← 그룹 목록
      </Link>
      {loading ? (
        <p role="status">그룹 정보를 불러오는 중...</p>
      ) : error ? (
        <div role="alert">
          <p>{error}</p>
          <button onClick={load}>다시 시도</button>
        </div>
      ) : !group ? (
        <p>그룹을 찾을 수 없습니다.</p>
      ) : (
        <>
          <h1 className="text-2xl font-bold mt-6">{group.name}</h1>
          <p className="mt-4 whitespace-pre-wrap">{group.description}</p>
          <dl className="my-6 space-y-2">
            <dt className="font-bold">여행지</dt>
            <dd>{group.destination}</dd>
            <dt className="font-bold">일정</dt>
            <dd>
              {group.startDate.toLocaleDateString('ko-KR')} ~{' '}
              {group.endDate.toLocaleDateString('ko-KR')}
            </dd>
            <dt className="font-bold">참여 인원</dt>
            <dd>
              {group.currentMembers} / {group.maxMembers}명
            </dd>
          </dl>
          <div className="my-6 rounded-2xl bg-sand-100 p-5">
            <h2 className="text-lg font-bold">함께할 사람에게 이 모집글을 알려주세요</h2>
            <p className="mt-2">
              밥 한 끼·카페·반나절 동행도 괜찮아요. 만날 시간과 장소는 참여자끼리 대화로 확인하세요.
            </p>
            <label className="mt-3 block text-sm font-bold" htmlFor="group-invite-url">
              모집글 주소
            </label>
            <input
              id="group-invite-url"
              readOnly
              value={shareUrl}
              onFocus={event => event.target.select()}
              className="mt-1 w-full rounded-lg border p-3"
            />
            <button
              onClick={copyInvite}
              className="mt-3 rounded-xl bg-primary-500 px-5 py-3 font-bold text-white"
            >
              초대 문구와 링크 복사
            </button>
            {actionMessage && (
              <p className="mt-3" role="status">
                {actionMessage}
              </p>
            )}
          </div>
          {!authService.isAuthenticated() ? (
            <Link
              to={authLink('/register', `/groups/${group.id}`)}
              className="inline-block rounded-xl bg-primary-500 px-5 py-3 font-bold text-white"
            >
              가입하고 이 동행에 참여하기
            </Link>
          ) : !isMember && group.status === 'recruiting' ? (
            <button
              onClick={join}
              disabled={joining}
              className="rounded-xl bg-primary-500 px-5 py-3 font-bold text-white disabled:opacity-50"
            >
              {joining ? '참여하는 중...' : '이 동행에 참여하기'}
            </button>
          ) : null}
          <h2 className="text-lg font-bold">참여 멤버</h2>
          <ul className="mt-3 space-y-2">
            {group.members.map(member => (
              <li key={member.id} className="flex items-center justify-between gap-3">
                <span>{member.name}</span>
                {isMember && member.id !== String(authService.getUser()?.id) && (
                  <button
                    disabled={chatting}
                    onClick={() => startConversation(member.id, member.name)}
                    className="rounded-lg border px-3 py-2 text-primary-600 disabled:opacity-50"
                  >
                    대화하기
                  </button>
                )}
              </li>
            ))}
          </ul>
          <SEOHead
            title={`${group.name} · ${group.destination} 동행 모집`}
            description={`${group.description || `${group.destination} 여행 동행 참여자를 모집합니다.`} 일정 ${group.startDate.toLocaleDateString('ko-KR')} ~ ${group.endDate.toLocaleDateString('ko-KR')}.`}
            canonical={`https://doorimate.co.kr/groups/${group.id}`}
          />
        </>
      )}
    </section>
  );
}
