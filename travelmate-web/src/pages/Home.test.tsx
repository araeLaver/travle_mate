import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';
import { groupService } from '../services/groupService';
jest.mock('../services/groupService', () => ({ groupService: { getAllGroups: jest.fn() } }));
jest.mock('../components/ThemeToggle', () => () => null);
const renderHome = () =>
  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

it('shows actual recruitments and filters by destination', async () => {
  const shared = {
    startDate: new Date('2099-11-07'),
    endDate: new Date('2099-11-07'),
    createdAt: new Date(),
    status: 'recruiting',
    currentMembers: 1,
    maxMembers: 3,
    description: '저녁 식사 동행',
  };
  (groupService.getAllGroups as jest.Mock).mockResolvedValue([
    { ...shared, id: '42', name: '하카타 저녁', destination: '후쿠오카' },
    { ...shared, id: '43', name: '제주 산책', destination: '제주' },
  ]);
  renderHome();
  expect(await screen.findByRole('link', { name: /하카타 저녁/ })).toHaveAttribute(
    'href',
    '/groups/42'
  );
  fireEvent.change(screen.getByLabelText('여행지나 하고 싶은 일로 찾기'), {
    target: { value: '후쿠오카' },
  });
  expect(screen.queryByText('제주 산책')).not.toBeInTheDocument();
});
it('shows an honest empty state instead of example recruitments', async () => {
  (groupService.getAllGroups as jest.Mock).mockResolvedValue([]);
  renderHome();
  expect(await screen.findByText('아직 올라온 모집글이 없습니다.')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: '첫 동행 모집글 쓰기' })).toHaveAttribute(
    'href',
    '/groups/create'
  );
});
it('distinguishes a fetch failure from an empty community', async () => {
  (groupService.getAllGroups as jest.Mock).mockRejectedValue(new Error('offline'));
  renderHome();
  expect(await screen.findByRole('alert')).toHaveTextContent('모집글을 불러오지 못했습니다.');
  expect(screen.queryByText('아직 올라온 모집글이 없습니다.')).not.toBeInTheDocument();
});
it('offers a login return path when the server requires authentication', async () => {
  (groupService.getAllGroups as jest.Mock).mockRejectedValue({ status: 403 });
  renderHome();
  expect(await screen.findByRole('link', { name: '로그인하고 모집글 보기' })).toHaveAttribute(
    'href',
    '/login?next=%2Fgroups'
  );
  expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  expect(screen.queryByRole('searchbox')).not.toBeInTheDocument();
});
