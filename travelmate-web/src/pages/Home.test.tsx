import React from 'react';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import Home from './Home';

const renderHome = () =>
  render(
    <MemoryRouter>
      <Home />
    </MemoryRouter>
  );

it('shows clear value proposition and immediate signup CTA without clutter', () => {
  renderHome();
  expect(screen.getByRole('heading', { name: /이번 주말 어디 갈지/ })).toBeInTheDocument();
  expect(screen.getByText('주말 코스 30초 추천')).toBeInTheDocument();
  expect(screen.getByText('카카오·네이버 지도 바로 출발')).toBeInTheDocument();
  expect(screen.getByText('직접 방문 GPS 배지 기록')).toBeInTheDocument();
  expect(screen.getByRole('link', { name: /무료로 시작하기/ })).toHaveAttribute(
    'href',
    '/register'
  );
  expect(screen.getByRole('link', { name: '로그인' })).toHaveAttribute('href', '/login');
});
