'use client';

import { useEffect, useState } from 'react';
import { ArrowDownToLine, MoreVertical, Share, SquarePlus } from 'lucide-react';
import { mobilePlatform, type MobilePlatform } from '@/lib/pwa';
import './install-gate.css';

type InstallEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};
declare global {
  interface Window { gamehubInstallPrompt?: InstallEvent }
}

export function InstallGate({ children }: { children: React.ReactNode }) {
  const [platform, setPlatform] = useState<MobilePlatform | null>(null);
  const [continued, setContinued] = useState(false);
  const [prompt, setPrompt] = useState<InstallEvent>();
  const [installing, setInstalling] = useState(false);

  useEffect(() => {
    let active = true;
    const display = window.matchMedia('(display-mode: standalone)');
    const fullscreen = window.matchMedia('(display-mode: fullscreen)');
    const update = () => {
      const installed = display.matches || fullscreen.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
      setPlatform(installed ? 'other' : mobilePlatform(navigator.userAgent, navigator.platform, navigator.maxTouchPoints));
    };
    const ready = () => setPrompt(window.gamehubInstallPrompt);
    const installed = () => { window.gamehubInstallPrompt = undefined; setPlatform('other'); };
    window.addEventListener('gamehub-install-ready', ready);
    window.addEventListener('appinstalled', installed);
    display.addEventListener('change', update);
    fullscreen.addEventListener('change', update);
    queueMicrotask(() => {
      if (!active) return;
      try { setContinued(sessionStorage.getItem('gamehub-install-continue') === '1'); } catch { /* storage can be disabled */ }
      update();
      ready();
    });
    return () => {
      active = false;
      window.removeEventListener('gamehub-install-ready', ready);
      window.removeEventListener('appinstalled', installed);
      display.removeEventListener('change', update);
      fullscreen.removeEventListener('change', update);
    };
  }, []);

  async function install() {
    if (!prompt || installing) return;
    setInstalling(true);
    try {
      await prompt.prompt();
      await prompt.userChoice;
    } catch { /* The browser can withdraw its prompt. Show manual steps. */ }
    finally {
      window.gamehubInstallPrompt = undefined;
      setPrompt(undefined);
      setInstalling(false);
    }
  }
  function continueInBrowser() {
    try { sessionStorage.setItem('gamehub-install-continue', '1'); } catch { /* continue for this view */ }
    setContinued(true);
  }

  if (platform === null) return <div className="install-loading" aria-label="Loading Gamehub" />;
  if (platform === 'other' || continued) return <>{children}</>;
  return (
    <main className="install-screen">
      <div className="install-card">
        <img className="install-icon" src="/apple-touch-icon.png" alt="" width="96" height="96" />
        <span className="install-brand">GAMEHUB</span>
        <h1>Make room for play.</h1>
        <p className="install-intro">Add Gamehub to your home screen for a full-screen place to play.</p>
        {platform === 'ios' ? (
          <ol className="install-steps">
            <li><span className="install-step-icon"><Share size={22} /></span><span>Tap <strong>Share</strong> in your browser.</span></li>
            <li><span className="install-step-icon"><SquarePlus size={22} /></span><span>Choose <strong>Add to Home Screen</strong>, then tap <strong>Add</strong>.</span></li>
            <li><span className="install-step-number">3</span><span>Open <strong>Gamehub</strong> from your home screen.</span></li>
          </ol>
        ) : prompt ? (
          <button className="install-primary" onClick={install} disabled={installing}><ArrowDownToLine size={20} /> Install Gamehub</button>
        ) : (
          <ol className="install-steps">
            <li><span className="install-step-icon"><MoreVertical size={22} /></span><span>Open your browser’s <strong>menu</strong>.</span></li>
            <li><span className="install-step-icon"><SquarePlus size={22} /></span><span>Choose <strong>Install app</strong> or <strong>Add to Home screen</strong>.</span></li>
            <li><span className="install-step-number">3</span><span>Open <strong>Gamehub</strong> from your home screen.</span></li>
          </ol>
        )}
        <button className="install-continue" onClick={continueInBrowser}>Continue in browser</button>
      </div>
    </main>
  );
}
