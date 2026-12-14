// app/layout.tsx
import type { ReactNode } from 'react';
import Providers from './providers';
import '@/styles/global.scss';

export const metadata = { title: 'Nutrition' };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
