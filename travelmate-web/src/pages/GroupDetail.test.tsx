import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import GroupDetail from './GroupDetail';
import { groupService } from '../services/groupService';
import { authService } from '../services/authService';
import { chatRestService } from '../services/chatRestService';
import { trackEvent } from '../utils/analytics';

jest.mock('../services/groupService', () => ({
  groupService: { getGroup: jest.fn(), joinGroup: jest.fn() },
}));
jest.mock('../services/authService', () => ({
  authService: { isAuthenticated: jest.fn(), getUser: jest.fn() },
}));
jest.mock('../services/chatRestService', () => ({
  chatRestService: { createChatRoom: jest.fn() },
}));
jest.mock('../utils/analytics', () => ({ trackEvent: jest.fn() }));

const group = {
  id: '42',
  name: '후쿠오카 저녁 동행',
  description: '하카타역에서 저녁',
  destination: '후쿠오카',
  startDate: new Date('2026-11-07'),
  endDate: new Date('2026-11-07'),
  maxMembers: 3,
  currentMembers: 1,
  status: 'recruiting',
  members: [{ id: '1', name: '모집자' }],
};
const renderPage = () =>
  render(
    <MemoryRouter initialEntries={['/groups/42']}>
      <Routes>
        <Route path="/groups/:groupId" element={<GroupDetail />} />
        <Route path="/chat/:roomId" element={<p>대화 화면</p>} />
      </Routes>
    </MemoryRouter>
  );

beforeEach(() => {
  jest.clearAllMocks();
  (groupService.getGroup as jest.Mock).mockResolvedValue(group);
  (authService.isAuthenticated as jest.Mock).mockReturnValue(false);
  (authService.getUser as jest.Mock).mockReturnValue(null);
});

it('lets a visitor read the recruitment and preserves it in the signup link', async () => {
  renderPage();
  await screen.findByRole('heading', { name: group.name });
  expect(trackEvent).toHaveBeenCalledWith('recruitment_viewed');
  expect(screen.getByRole('link', { name: '가입하고 이 동행에 참여하기' })).toHaveAttribute(
    'href',
    '/register?next=%2Fgroups%2F42'
  );
  expect(screen.getByLabelText('모집글 주소')).toHaveValue('http://localhost/groups/42');
});

it('copies a real recruitment link and reports clipboard failure without claiming success', async () => {
  const writeText = jest.fn().mockResolvedValue(undefined);
  Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } });
  renderPage();
  const button = await screen.findByRole('button', { name: '초대 문구와 링크 복사' });
  fireEvent.click(button);
  await screen.findByText(/초대 문구와 링크를 복사했어요/);
  expect(writeText).toHaveBeenCalledWith(expect.stringContaining('http://localhost/groups/42'));
  writeText.mockRejectedValueOnce(new Error('denied'));
  fireEvent.click(button);
  await screen.findByText(/아래 모집글 주소를 선택해 복사/);
});

it('joins the recruitment then starts a conversation with another member', async () => {
  (authService.isAuthenticated as jest.Mock).mockReturnValue(true);
  (authService.getUser as jest.Mock).mockReturnValue({ id: 2 });
  (groupService.joinGroup as jest.Mock).mockResolvedValue(true);
  (groupService.getGroup as jest.Mock)
    .mockResolvedValueOnce(group)
    .mockResolvedValue({
      ...group,
      currentMembers: 2,
      members: [...group.members, { id: '2', name: '참여자' }],
    });
  (chatRestService.createChatRoom as jest.Mock).mockResolvedValue({ id: '99' });
  renderPage();
  fireEvent.click(await screen.findByRole('button', { name: '이 동행에 참여하기' }));
  await waitFor(() => expect(groupService.joinGroup).toHaveBeenCalledWith('42'));
  fireEvent.click(await screen.findByRole('button', { name: '대화하기' }));
  await screen.findByText('대화 화면');
  expect(trackEvent).toHaveBeenCalledWith('chat_started', { source: 'group_detail' });
  expect(chatRestService.createChatRoom).toHaveBeenCalledWith({
    roomName: '모집자',
    roomType: 'PRIVATE',
    participantIds: ['1'],
  });
});
