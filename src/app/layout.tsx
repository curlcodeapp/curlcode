import type { Metadata } from 'next';
import '@fontsource-variable/manrope';
import '@fontsource-variable/bodoni-moda/wght-italic.css';
import './globals.css';
import {MotionBootstrap} from '@/components/MotionSettings';

export const metadata: Metadata = {
  title: 'Alerith',
  description: 'Personalized hair care, rooted in you.',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col"><MotionBootstrap/>{children}</body>
    </html>
  );
}
