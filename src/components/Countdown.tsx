"use client";

import { useEffect, useState } from "react";

function breakdown(target: number) {
  const ms = Math.max(0, target - Date.now());
  const totalSec = Math.floor(ms / 1000);
  return {
    ms,
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

// Cuenta regresiva en vivo hasta `closesAt` (ISO string). Evita mismatch de
// hidratación renderizando un placeholder hasta montar en el cliente.
export function Countdown({ closesAt }: { closesAt: string }) {
  const target = new Date(closesAt).getTime();
  const [mounted, setMounted] = useState(false);
  const [, setTick] = useState(0);

  useEffect(() => {
    setMounted(true);
    const id = setInterval(() => setTick((t) => t + 1), 1000);
    return () => clearInterval(id);
  }, []);

  if (!mounted) {
    return <span className="font-medium tabular-nums text-muted-foreground">··:··:··</span>;
  }

  const t = breakdown(target);
  if (t.ms <= 0) {
    return <span className="text-sm font-medium text-muted-foreground">Cerrado para nuevos pedidos</span>;
  }

  return (
    <span className="font-medium tabular-nums">
      {t.days > 0 ? `${t.days}d ` : ""}
      {pad(t.hours)}:{pad(t.minutes)}:{pad(t.seconds)}
    </span>
  );
}
