"use client";

import { useEffect } from "react";

interface PrivyState {
  ready: boolean;
  authenticated: boolean;
  user: {
    twitter?: { username?: string; subject?: string; profilePictureUrl?: string };
  } | null;
  login: () => void;
  logout: () => void;
}

/**
 * Thin wrapper over `usePrivy` that gracefully no-ops when the Privy provider
 * isn't mounted (NEXT_PUBLIC_PRIVY_APP_ID unset). Lets the create wizard
 * fall through to a plain text input in dev.
 */
export function usePrivyOptional(): PrivyState | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
    const { usePrivy } = require("@privy-io/react-auth") as any;
    // eslint-disable-next-line react-hooks/rules-of-hooks
    return usePrivy();
  } catch {
    return null;
  }
}

interface Props {
  onConnected: (handle: string, verified: boolean) => void;
}

export default function PrivyXLogin({ onConnected }: Props) {
  const privy = usePrivyOptional();

  useEffect(() => {
    if (!privy?.authenticated) return;
    const username = privy.user?.twitter?.username;
    if (username) onConnected(username, true);
  }, [privy?.authenticated, privy?.user, onConnected]);

  if (!privy) return null;

  if (!privy.ready) {
    return (
      <button disabled className="btn-outline w-full opacity-60">
        Loading…
      </button>
    );
  }
  if (privy.authenticated && privy.user?.twitter?.username) {
    return (
      <div className="bg-bg2 rounded-lg p-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          {privy.user.twitter.profilePictureUrl && (
            <img
              src={privy.user.twitter.profilePictureUrl}
              alt=""
              className="w-8 h-8 rounded-full"
            />
          )}
          <div>
            <div className="text-sm">@{privy.user.twitter.username}</div>
            <div className="text-xs text-up">✓ X verified</div>
          </div>
        </div>
        <button
          onClick={() => privy.logout()}
          className="text-xs text-text2 hover:text-text1"
        >
          Switch
        </button>
      </div>
    );
  }
  return (
    <button onClick={() => privy.login()} className="btn-primary w-full">
      Continue with X
    </button>
  );
}
