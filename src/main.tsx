import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.tsx';
import './index.css';
import './i18n';
import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AccessibilityProvider } from './lib/accessibility';

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class GlobalErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    console.error("[Brain Studio Global Error]", error, errorInfo);
  }

  handleReload = () => {
    window.location.reload();
  };

  handleReset = () => {
    try {
      localStorage.removeItem("brain_studio_user_v3");
    } catch {}
    window.location.reload();
  };

  render() {
    if (this.state.hasError) {
      return (
        <div style={{
          minHeight: '100dvh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '24px',
          backgroundColor: '#0f172a',
          color: '#f8fafc',
          fontFamily: 'system-ui, -apple-system, sans-serif',
          textAlign: 'center',
        }}>
          <div style={{
            maxWidth: '440px',
            backgroundColor: '#1e293b',
            borderRadius: '24px',
            padding: '32px',
            border: '1px solid #334155',
            boxShadow: '0 20px 25px -5px rgba(0, 0, 0, 0.5)',
          }}>
            <div style={{ fontSize: '48px', marginBottom: '16px' }}>⚡</div>
            <h1 style={{ fontSize: '20px', fontWeight: '800', marginBottom: '8px' }}>
              Recuperando Brain Studio
            </h1>
            <p style={{ fontSize: '13px', color: '#94a3b8', lineHeight: '1.6', marginBottom: '24px' }}>
              Ocorreu uma pequena oscilação no carregamento da interface. Toque no botão abaixo para recarregar com segurança.
            </p>
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              <button
                onClick={this.handleReload}
                style={{
                  padding: '14px 20px',
                  backgroundColor: '#059669',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '16px',
                  fontWeight: '700',
                  fontSize: '14px',
                  cursor: 'pointer',
                }}
              >
                Recarregar Aplicativo
              </button>
              <button
                onClick={this.handleReset}
                style={{
                  padding: '12px 20px',
                  backgroundColor: 'transparent',
                  color: '#94a3b8',
                  border: '1px solid #334155',
                  borderRadius: '16px',
                  fontWeight: '600',
                  fontSize: '12px',
                  cursor: 'pointer',
                }}
              >
                Limpar Cache e Reiniciar
              </button>
            </div>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

function isBenignAbortError(reason: unknown): boolean {
  if (!reason || typeof reason !== 'object') return false;
  const err = reason as { name?: string; message?: string };
  if (err.name === 'AbortError') return true;
  if (
    typeof err.message === 'string' &&
    (err.message.includes('The operation was aborted') ||
      err.message.includes('signal is aborted') ||
      err.message.includes('BodyStreamBuffer was aborted') ||
      err.message.includes('Fetch is aborted') ||
      err.message.includes('The play() request was interrupted'))
  ) {
    return true;
  }
  return false;
}

if (typeof window !== 'undefined') {
  window.addEventListener('unhandledrejection', (event) => {
    if (isBenignAbortError(event.reason)) {
      event.preventDefault();
    }
  });
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <GlobalErrorBoundary>
      <AccessibilityProvider>
        <App />
      </AccessibilityProvider>
    </GlobalErrorBoundary>
  </StrictMode>,
);

if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  // Em ambiente de desenvolvimento e containers do AI Studio, desregistra Service Worker
  // para evitar interceptação de módulos dinâmicos do Vite e colisões de scripts
  const isDevHost =
    window.location.hostname.includes('ais-dev') ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1';

  if (import.meta.env.PROD && !isDevHost) {
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('/sw.js').catch((err) => {
        console.warn('[SW] Registro do service worker:', err);
      });
    });
  } else {
    // Desregistra qualquer Service Worker legado ativo no navegador
    navigator.serviceWorker
      .getRegistrations()
      .then((registrations) => {
        for (const registration of registrations) {
          registration.unregister().catch(() => {});
        }
      })
      .catch(() => {});
    if (typeof caches !== 'undefined') {
      caches
        .keys()
        .then((keys) => {
          for (const k of keys) {
            if (k.includes('brain-studio')) {
              caches.delete(k).catch(() => {});
            }
          }
        })
        .catch(() => {});
    }
  }
}
