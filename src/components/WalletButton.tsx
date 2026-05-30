"use client";
import { useEffect, useState } from "react";
import { useAccount, useConnect, useDisconnect } from "wagmi";
import { injected } from "wagmi/connectors";

export function WalletButton() {
  const { address, isConnected } = useAccount();
  const { connect } = useConnect();
  const { disconnect } = useDisconnect();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  if (!mounted || !isConnected || !address) {
    return (
      <button onClick={() => connect({ connector: injected() })}
        className="rounded-lg bg-emerald-600 px-3 py-2 text-sm font-medium">
        Connect MetaMask
      </button>
    );
  }
  return (
    <button onClick={() => disconnect()} className="rounded-lg bg-neutral-800 px-3 py-2 text-sm">
      {address.slice(0, 6)}…{address.slice(-4)}
    </button>
  );
}
