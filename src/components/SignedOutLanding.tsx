import React from 'react';
import { HardDrive, Mail, Video, FileText, Bot, Radio } from 'lucide-react';

interface SignedOutLandingProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  notice?: string | null;
}

export const SignedOutLanding: React.FC<SignedOutLandingProps> = ({
  onSignIn,
  isSigningIn,
  notice,
}) => {
  return (
    <div className="flex h-screen w-screen items-center justify-center bg-[#090b12] px-6 py-8 text-slate-100">
      <div className="w-full max-w-2xl rounded-2xl border border-white/12 bg-[#0f131f] p-8 shadow-2xl">
        <div className="flex flex-col gap-6">
          <div>
            <div className="text-xs font-mono text-rose-400">
              Desktop Window Manager · Google Workspace Integration
            </div>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-white">
              Marin OS
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-slate-300">
              Sign in with your Google account to unlock Marin’s interactive 3D desktop window manager
              and connect your live Google Workspace tools with your permission.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="flex items-start gap-3 rounded-xl border border-white/8 bg-[#141928] p-3.5">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
              <div>
                <div className="text-xs font-semibold text-white">Gmail</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Read inbox messages and draft replies with confirmation before sending.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/8 bg-[#141928] p-3.5">
              <HardDrive className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
              <div>
                <div className="text-xs font-semibold text-white">Google Drive</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Browse, read, create, and update Drive files right from your desktop.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/8 bg-[#141928] p-3.5">
              <Video className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
              <div>
                <div className="text-xs font-semibold text-white">Google Meet</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Launch live Google Meet spaces for meetings or co-hosted streams.
                </div>
              </div>
            </div>
            <div className="flex items-start gap-3 rounded-xl border border-white/8 bg-[#141928] p-3.5">
              <FileText className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
              <div>
                <div className="text-xs font-semibold text-white">Google Forms</div>
                <div className="mt-0.5 text-xs text-slate-400">
                  Create forms, inspect questions, and check live form responses.
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-4 border-t border-white/8 pt-4 text-xs text-slate-400">
            <span className="flex items-center gap-1.5">
              <Bot className="h-3.5 w-3.5 text-rose-400" />
              6 Autonomous Robot Modes
            </span>
            <span aria-hidden="true">·</span>
            <span className="flex items-center gap-1.5">
              <Radio className="h-3.5 w-3.5 text-red-400" />
              Solo & Co-Host Live Streams
            </span>
            <span aria-hidden="true">·</span>
            <span>9 Interactive 3D Rooms</span>
          </div>

          {notice && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-4 py-2.5 text-xs text-amber-200">
              {notice}
            </div>
          )}

          <div className="flex items-center justify-between gap-4 pt-1">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              className="gsi-material-button inline-flex items-center gap-3 rounded-md border border-[#747775] bg-white px-4 py-2.5 text-sm font-medium text-[#1f1f1f] shadow-sm transition hover:bg-[#f7f8f8] disabled:opacity-60"
            >
              <span className="gsi-material-button-icon h-5 w-5 shrink-0">
                <svg
                  version="1.1"
                  xmlns="http://www.w3.org/2000/svg"
                  viewBox="0 0 48 48"
                  style={{ display: 'block' }}
                >
                  <path
                    fill="#EA4335"
                    d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                  />
                  <path
                    fill="#4285F4"
                    d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                  />
                  <path
                    fill="#FBBC05"
                    d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                  />
                  <path
                    fill="#34A853"
                    d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                  />
                  <path fill="none" d="M0 0h48v48H0z" />
                </svg>
              </span>
              <span className="gsi-material-button-contents whitespace-nowrap">
                {isSigningIn ? 'Signing in...' : 'Sign in with Google'}
              </span>
            </button>

            <span className="text-[11px] text-slate-500">
              Your Workspace data stays private and requires confirmation for edits or sends.
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};
