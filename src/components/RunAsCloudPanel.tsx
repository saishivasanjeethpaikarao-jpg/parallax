// "Run this computer as your cloud": the action that turns this machine into the cloud the other one connects to,
// without a terminal. It is the same service `parallax machine` starts; this panel only asks for it and shows what the
// machine answers.
//
// The key is shown once, here, and never again: it comes back in the answer to Start and lives in this component's state
// until the panel goes away. Nothing on this panel buys anything or names a plan, because there is nothing to buy.
import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { machineAddressLine, readMachineState, startMachine, stopMachine, type MachineState } from "@/lib/machine-cloud";

interface Shown { address: string; key: string; name: string }

export interface RunAsCloudPanelProps {
  read?: typeof readMachineState;
  start?: typeof startMachine;
  stop?: typeof stopMachine;
}

export function RunAsCloudPanel({ read = readMachineState, start = startMachine, stop = stopMachine }: RunAsCloudPanelProps = {}) {
  const [state, setState] = useState<MachineState | null>(null);
  const [shown, setShown] = useState<Shown | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    read().then((now) => { if (live) setState(now); }).catch(() => { if (live) setState({ running: false }); });
    return () => { live = false; };
  }, [read]);

  const begin = async () => {
    setBusy(true); setError(null);
    try {
      const started = await start();
      setShown(started);
      setState({ running: true, address: started.address, name: started.name });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally { setBusy(false); }
  };

  const end = async () => {
    setBusy(true); setError(null);
    try {
      await stop();
      setShown(null);
      setState({ running: false });
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally { setBusy(false); }
  };

  return (
    <section data-run-as-cloud="" className="mt-3 flex flex-col items-start gap-2 border-t border-ink/10 pt-3">
      <h3 className="text-[14px] font-medium text-ink">{t("cloudOwn.runTitle")}</h3>
      {state === null && <p role="status" className="text-[13px] text-ink-secondary">{t("cloudOwn.checking")}</p>}
      {state && !state.running && <>
        <p className="text-[13px] leading-relaxed text-ink-secondary">{t("cloudOwn.runBody")}</p>
        <button type="button" disabled={busy} className="ui-button" data-run-as-cloud-start="" onClick={() => void begin()}>{t("cloudOwn.run")}</button>
      </>}
      {state?.running && <>
        <p role="status" className="text-[13px] text-ink">{t("cloudOwn.running")}</p>
        {shown ? <div data-run-as-cloud-shown="" className="flex flex-col gap-1">
          <p className="text-[12px] text-ink-secondary">{t("cloudOwn.typeOnOther")}</p>
          <label className="text-[12px] text-ink-secondary">{t("cloudOwn.address")}
            <code dir="ltr" data-run-as-cloud-address="" className="ms-2 select-all text-[14px] font-medium text-ink">{machineAddressLine(shown.address)}</code>
          </label>
          <label className="text-[12px] text-ink-secondary">{t("cloudOwn.key")}
            <code dir="ltr" data-run-as-cloud-key="" className="ms-2 select-all break-all text-[14px] font-medium text-ink">{shown.key}</code>
          </label>
          <p className="text-[12px] text-ink-secondary">{t("cloudOwn.keyOnce")}</p>
        </div> : <p className="text-[13px] text-ink-secondary">
          {state.address ? t("cloudOwn.atAddress", { address: machineAddressLine(state.address) }) : t("cloudOwn.runningElsewhere")}
        </p>}
        <button type="button" disabled={busy} className="ui-button" data-run-as-cloud-stop="" onClick={() => void end()}>{t("cloudOwn.stop")}</button>
      </>}
      {error && <p role="alert" data-run-as-cloud-error="" className="text-[13px] text-danger">{error}</p>}
    </section>
  );
}
