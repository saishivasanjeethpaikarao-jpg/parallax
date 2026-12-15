// What the "Your cloud" card shows once a machine of the person's own is connected: its name, its address, what runs
// there, when it last answered, and the one action that ends it. Disconnect forgets the key on this computer and touches
// nothing on the machine, which is why the card says so rather than leaving a person to guess.
import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { friendlyError } from "@/lib/plain-error";
import { announceOwnCloud, checkOwnCloud, disconnectOwnCloud, readOwnCloud, subscribeOwnCloud, type OwnCloudView } from "@/lib/own-cloud";

const time = (at: number, now: number) => {
  const seconds = Math.round((now - at) / 1000);
  if (seconds < 90) return t("remote.time.justNow");
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return t("remote.time.minutes", { count: minutes });
  const hours = Math.round(minutes / 60);
  if (hours < 24) return t("remote.time.hours", { count: hours });
  return t("remote.time.days", { count: Math.round(hours / 24) });
};

/** The connection this computer keeps, kept current while the card is on screen. Null when there is none. */
export function useOwnCloud(read: typeof readOwnCloud = readOwnCloud): OwnCloudView | null {
  const [machine, setMachine] = useState<OwnCloudView | null>(null);
  useEffect(() => {
    let alive = true;
    const load = () => { void read().then((next) => { if (alive) setMachine(next); }, () => {}); };
    load();
    const stop = subscribeOwnCloud(load);
    return () => { alive = false; stop(); };
  }, [read]);
  return machine;
}

export interface OwnCloudMachineCardProps {
  machine: OwnCloudView;
  check?: typeof checkOwnCloud;
  disconnect?: typeof disconnectOwnCloud;
  now?: number;
}

export function OwnCloudMachineCard({ machine, check = checkOwnCloud, disconnect = disconnectOwnCloud, now = Date.now() }: OwnCloudMachineCardProps) {
  const [state, setState] = useState(machine);
  const [busy, setBusy] = useState<"check" | "disconnect" | null>(null);
  const [said, setSaid] = useState<string | null>(null);
  useEffect(() => setState(machine), [machine]);

  const run = async (what: "check" | "disconnect") => {
    setBusy(what); setSaid(null);
    try {
      if (what === "disconnect") { await disconnect(); announceOwnCloud(); return; }
      const result = await check();
      if (result.state) setState(result.state);
      if (!result.ok) setSaid(result.said);
    } catch (failure) {
      setSaid(friendlyError(failure));
    } finally { setBusy(null); }
  };

  const names = state.bots.map((bot) => bot.name);
  const listed = names.slice(0, 3).join(", ") + (names.length > 3 ? ` +${names.length - 3}` : "");
  return <div data-own-cloud-machine="" className="flex flex-col items-start gap-2">
    <div className="flex flex-wrap items-center gap-2">
      <span className="rounded-full bg-accent/[0.12] px-2.5 py-0.5 text-[12px] font-medium text-accent-text">{t("cloudOwn.machineConnected")}</span>
      <span data-own-cloud-name="" className="text-[15px] font-medium text-ink">{state.name}</span>
    </div>
    <p data-own-cloud-address="" dir="ltr" className="font-mono text-[12px] text-ink-secondary">{state.origin}</p>
    <p className="text-[13px] text-ink">{names.length ? t("cloudOwn.machineBots", { names: listed }) : t("cloudOwn.machineNoBots")}</p>
    <p className="text-[12px] text-ink-secondary">{state.lastSeenAt ? t("cloudOwn.machineLastSeen", { when: time(state.lastSeenAt, now) }) : t("cloudOwn.machineNever")}</p>
    {!state.remembered && <p role="status" className="text-[12px] text-ink-secondary">{t("cloudOwn.machineNotRemembered")}</p>}
    {said && <p role="alert" data-own-cloud-said="" className="text-[13px] text-danger">{t("cloudOwn.machineCheckFailed", { said })}</p>}
    <div className="flex flex-wrap gap-2">
      <button type="button" disabled={busy !== null} className="ui-button" data-own-cloud-check="" onClick={() => void run("check")}>{t("cloudOwn.check")}</button>
      <button type="button" disabled={busy !== null} className="ui-button" data-own-cloud-disconnect="" onClick={() => void run("disconnect")}>{t("cloudOwn.disconnect")}</button>
    </div>
    <p className="text-[12px] text-ink-secondary">{t("cloudOwn.disconnectHint")}</p>
  </div>;
}
