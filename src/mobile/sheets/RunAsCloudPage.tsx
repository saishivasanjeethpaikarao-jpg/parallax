// The phone's Settings > Run as your cloud: the switch that makes this phone the machine another computer connects to.
//
// What it shows, in this order: the switch; while it runs, the address and the key once with the line to type them on the
// other computer; and the battery line, because Doze pauses a service on battery and the other computer then cannot
// reach this phone with nothing to explain it. The charge line is not advice, it is the difference between working and
// failing quietly.
import { useEffect, useState } from "react";

import { t } from "@/lib/i18n";
import { createRunAsCloud, RUN_AS_CLOUD_LINES, type RunAsCloudBridge, type RunAsCloudState } from "../../../apps/mobile/src/run-as-cloud";
import { Sheet } from "../Sheet";
import { SettingsSection, SettingsSwitch } from "./SettingsRow";

export function RunAsCloudPage({ onClose, bridge }: { onClose: () => void; bridge?: RunAsCloudBridge }) {
  const cloud = bridge ?? createRunAsCloud();
  const [state, setState] = useState<RunAsCloudState | null>(null);
  const [shown, setShown] = useState<{ address: string; key: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let live = true;
    cloud.state().then((now) => { if (live) setState(now); }).catch(() => { if (live) setState({ running: false }); });
    return () => { live = false; };
  }, [cloud]);

  const toggle = async (on: boolean) => {
    setBusy(true); setError(null);
    try {
      if (on) {
        const started = await cloud.start();
        setShown({ address: started.address, key: started.key });
        setState({ running: true, address: started.address, name: started.name, batteryExempt: started.batteryExempt });
      } else {
        await cloud.stop();
        setShown(null);
        setState({ running: false });
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    } finally { setBusy(false); }
  };

  const allowBattery = async () => {
    setError(null);
    try {
      const answer = await cloud.allowBattery();
      setState((now) => now ? { ...now, batteryExempt: answer.granted } : now);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : String(failure));
    }
  };

  return (
    <Sheet open onClose={onClose} title={t(RUN_AS_CLOUD_LINES.title)}>
      <div className="flex flex-col pb-6">
        <SettingsSection card hint={error ? <span role="alert" className="text-danger">{error}</span> : undefined}>
          <SettingsSwitch icon={null} label={t(RUN_AS_CLOUD_LINES.title)} detail={t(RUN_AS_CLOUD_LINES.body)}
            checked={Boolean(state?.running)} disabled={busy || state === null} onChange={(on) => void toggle(on)} data-run-as-cloud-switch="" />
        </SettingsSection>
        {state?.running && <SettingsSection card title={t("cloudOwn.dialogTitle")}>
          <div data-run-as-cloud-details="" className="flex flex-col gap-2 px-4 py-3">
            {shown ? <>
              <p className="text-[13px] leading-[18px] text-ink-secondary">{t("cloudOwn.typeOnOther")}</p>
              <label className="text-[12px] text-ink-secondary">{t("cloudOwn.address")}
                <code dir="ltr" data-run-as-cloud-address="" className="ms-2 select-all text-[14px] font-medium text-ink">{shown.address}</code>
              </label>
              <label className="text-[12px] text-ink-secondary">{t("cloudOwn.key")}
                <code dir="ltr" data-run-as-cloud-key="" className="ms-2 select-all break-all text-[14px] font-medium text-ink">{shown.key}</code>
              </label>
              <p className="text-[12px] leading-[17px] text-ink-secondary">{t(RUN_AS_CLOUD_LINES.keyOnce)}</p>
            </> : <p className="text-[13px] leading-[18px] text-ink-secondary">
              {state.address ? t("cloudOwn.atAddress", { address: state.address }) : t("cloudOwn.runningElsewhere")}
            </p>}
          </div>
        </SettingsSection>}
        {state?.running && state.batteryExempt === false && <SettingsSection card>
          <div data-run-as-cloud-battery="" className="flex flex-col items-start gap-2 px-4 py-3">
            <p className="text-[13px] leading-[18px] text-ink-secondary">{t(RUN_AS_CLOUD_LINES.batteryOff)}</p>
            <button type="button" data-run-as-cloud-allow="" className="ui-button" onClick={() => void allowBattery()}>{t(RUN_AS_CLOUD_LINES.batteryAllow)}</button>
          </div>
        </SettingsSection>}
        <p data-run-as-cloud-charge="" className="mt-4 px-4 text-[12px] leading-[17px] text-ink-secondary">{t(RUN_AS_CLOUD_LINES.body)}</p>
      </div>
    </Sheet>
  );
}
