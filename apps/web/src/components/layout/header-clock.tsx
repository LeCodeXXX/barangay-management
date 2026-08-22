"use client";

import { useEffect, useState } from "react";

const desktopFormatter = new Intl.DateTimeFormat("en-PH", {
  weekday: "long",
  year: "numeric",
  month: "long",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
  timeZone: "Asia/Manila",
});

const compactFormatter = new Intl.DateTimeFormat("en-PH", {
  weekday: "short",
  month: "short",
  day: "numeric",
  hour: "numeric",
  minute: "2-digit",
  second: "2-digit",
  hour12: true,
  timeZone: "Asia/Manila",
});

export function HeaderClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const update = () => setNow(new Date());
    update();
    const timer = window.setInterval(update, 1000);
    return () => window.clearInterval(timer);
  }, []);

  return (
    <time dateTime={now?.toISOString()} className="truncate text-sm font-medium text-slate-800" aria-label="Current date and time">
      {now ? (
        <>
          <span className="hidden sm:inline">{desktopFormatter.format(now)}</span>
          <span className="sm:hidden">{compactFormatter.format(now)}</span>
        </>
      ) : "Loading date and time…"}
    </time>
  );
}
