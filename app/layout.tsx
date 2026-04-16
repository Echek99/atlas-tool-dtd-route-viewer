'use client';

import './globals.css';
import { Inter, JetBrains_Mono } from 'next/font/google';
import { useState, useEffect } from 'react';
import { DataProvider } from '@/lib/data';
import Sidebar from '@/components/Sidebar';
import Header from '@/components/Header';

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-fira-sans',
});

const jetbrains = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-fira-code',
});

export default function RootLayout({ children }: { children: React.ReactNode }) {
  const [sideOpen, setSideOpen] = useState(false);

  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === '/' && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) {
        e.preventDefault();
        document.querySelector<HTMLInputElement>('header input')?.focus();
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, []);

  return (
    <html lang="en" className={`${inter.variable} ${jetbrains.variable}`}>
      <body className="font-sans text-slate-700 antialiased bg-slate-50">
        <DataProvider>
          <div className="h-screen grid grid-rows-[auto_1fr] grid-cols-1 lg:grid-cols-[300px_1fr]">
            <div className="col-span-full">
              <Header onToggleSidebar={() => setSideOpen(!sideOpen)} />
            </div>
            <div className={`
              hidden lg:block overflow-hidden
              ${sideOpen ? '!block fixed inset-y-14 left-0 z-[60] w-[300px] max-w-[85vw] shadow-2xl' : ''}
            `}>
              <Sidebar />
            </div>
            {sideOpen && (
              <div className="lg:hidden fixed inset-0 z-50 bg-black/20" onClick={() => setSideOpen(false)} />
            )}
            <main className="overflow-y-auto px-4 py-4 sm:px-6 sm:py-6 bg-slate-50">
              {children}
            </main>
          </div>
        </DataProvider>
      </body>
    </html>
  );
}
