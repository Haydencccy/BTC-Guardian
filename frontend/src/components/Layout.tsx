import type { ReactNode } from 'react';

export function Layout({ children }: { children: ReactNode }) {
  return (
    <div className="min-h-screen grid-bg">
      {/* Ambient gradient spots */}
      <div className="fixed inset-0 pointer-events-none z-0">
        <div className="absolute top-[-300px] left-[10%] w-[600px] h-[600px] bg-btc/[0.04] rounded-full blur-[120px]" />
        <div className="absolute bottom-[-200px] right-[15%] w-[500px] h-[500px] bg-btc/[0.03] rounded-full blur-[100px]" />
      </div>

      <main className="relative z-10 max-w-6xl mx-auto px-4 sm:px-6 py-8 sm:py-12">
        {children}
      </main>

      {/* Footer */}
      <footer className="relative z-10 text-center py-6 text-xs text-gray-600 tracking-wider">
        BTC GUARDIAN · HACKATHON BUILD · STARKNET SEPOLIA
      </footer>
    </div>
  );
}
