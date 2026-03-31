import type { Metadata } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'VS Distributor',
  description: '벤처스퀘어 자동 분배 엔진 모니터링',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="ko">
      <body className="bg-gray-50 text-gray-900 antialiased">
        {children}
      </body>
    </html>
  );
}
