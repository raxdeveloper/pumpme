"use client";

import { useMemo } from "react";
import {
  ConnectionProvider,
  WalletProvider,
} from "@solana/wallet-adapter-react";
import { WalletModalProvider } from "@solana/wallet-adapter-react-ui";
import { PhantomWalletAdapter } from "@solana/wallet-adapter-phantom";
import { clusterApiUrl } from "@solana/web3.js";
import "@solana/wallet-adapter-react-ui/styles.css";
import { PrivyProvider } from "@privy-io/react-auth";

/**
 * Provider stack: Privy (X OAuth + embedded wallets) wraps the Solana
 * wallet adapter chain. Privy gives us X handle + verified flag for the
 * Claude oracle; the wallet adapter handles transactions.
 *
 * If NEXT_PUBLIC_PRIVY_APP_ID is missing we render without Privy so the
 * dev environment still boots.
 */
export default function Providers({
  children,
}: {
  children: React.ReactNode;
}) {
  const endpoint =
    process.env.NEXT_PUBLIC_SOLANA_RPC ?? clusterApiUrl("devnet");
  const wallets = useMemo(() => [new PhantomWalletAdapter()], []);
  const privyAppId = process.env.NEXT_PUBLIC_PRIVY_APP_ID;

  const inner = (
    <ConnectionProvider endpoint={endpoint}>
      <WalletProvider wallets={wallets} autoConnect>
        <WalletModalProvider>{children}</WalletModalProvider>
      </WalletProvider>
    </ConnectionProvider>
  );

  if (!privyAppId) return inner;

  return (
    <PrivyProvider
      appId={privyAppId}
      config={{
        appearance: {
          theme: "dark",
          accentColor: "#9945FF",
          logo: "/logo-mark.svg",
          showWalletLoginFirst: false,
        },
        loginMethods: ["twitter", "wallet"],
        embeddedWallets: {
          createOnLogin: "off",
        },
      }}
    >
      {inner}
    </PrivyProvider>
  );
}
