// Connecting this desktop to a machine of the person's own: one box for the code the machine printed, or the address and
// the key typed separately, then the three checks in the order they happen (reachable, key accepted, a bot there). Each
// check shows the machine's own words, so a refusal reads as what the machine said rather than as "failed".
//
// Nothing here is bought and nobody signs in. The key is handed to the machine once and dropped, and the session token the
// machine gives back is kept in main (electron/own-cloud.mjs), never here: this screen only shows what the checks said.
import { useState } from "react";

import { parseConnectCode, type ConnectOutcome, type ConnectStepId, type CloudTarget } from "@/lib/cloud-connect";
import { friendlyError } from "@/lib/plain-error";
import { announceOwnCloud, connectOwnCloud } from "@/lib/own-cloud";
import type { LocaleKey } from "@/locales";
import { t } from "@/lib/i18n";

const CHECK_LABEL: Record<ConnectStepId, LocaleKey> = { reachable: "cloudConnect.checkReachable", key: "cloudConnect.checkKey", bot: "cloudConnect.checkBot" };

export interface ConnectOwnCloudSheetProps {
  /** Told once all three checks pass. It carries no token: the session token is kept in main and never reaches the page. */
  onConnected?: (connected: { origin: string; name: string }) => void;
  connect?: typeof connectOwnCloud;
}

export function ConnectOwnCloudSheet({ onConnected, connect = connectOwnCloud }: ConnectOwnCloudSheetProps = {}) {
  const [code, setCode] = useState("");
  const [address, setAddress] = useState("");
  const [key, setKey] = useState("");
  const [busy, setBusy] = useState(false);
  const [outcome, setOutcome] = useState<ConnectOutcome | null>(null);
  const [error, setError] = useState<string | null>(null);

  const join = async () => {
    setError(null); setOutcome(null);
    const typed = code.trim();
    const parsed = typed ? parseConnectCode(typed) : parseConnectCode(address, key);
    if ("error" in parsed) { setError(parsed.error); return; }
    const target: CloudTarget = parsed;
    setBusy(true);
    try {
      const result = await connect(target);
      setOutcome(result);
      if (result.ok && result.name) {
        announceOwnCloud();
        onConnected?.({ origin: target.origin, name: result.name });
      }
    } catch (failure) {
      setError(friendlyError(failure));
    } finally { setBusy(false); }
  };

  return (
    <section data-connect-own-cloud="" className="flex flex-col gap-3">
      <p className="text-[13px] leading-relaxed text-ink-secondary">{t("cloudConnect.lead")}</p>
      <label className="flex flex-col gap-1 text-[12px] text-ink-secondary">{t("cloudConnect.code")}
        <input data-connect-own-code="" dir="ltr" value={code} onChange={(event) => setCode(event.target.value)}
          placeholder="http://192.168.1.20:18799  key" className="ui-field font-mono text-[13px]" autoComplete="off" spellCheck={false} />
      </label>
      <div className="flex flex-col gap-2 sm:flex-row">
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-[12px] text-ink-secondary">{t("cloudConnect.address")}
          <input data-connect-own-address="" dir="ltr" value={address} onChange={(event) => setAddress(event.target.value)}
            placeholder="192.168.1.20:18799" className="ui-field font-mono text-[13px]" autoComplete="off" spellCheck={false} />
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1 text-[12px] text-ink-secondary">{t("cloudConnect.key")}
          <input data-connect-own-key="" dir="ltr" value={key} onChange={(event) => setKey(event.target.value)}
            className="ui-field font-mono text-[13px]" autoComplete="off" spellCheck={false} />
        </label>
      </div>
      <button type="button" disabled={busy} className="ui-button ui-button-primary self-start" data-connect-own-go="" onClick={() => void join()}>
        {busy ? t("cloudConnect.working") : t("cloudConnect.connect")}
      </button>
      {error && <p role="alert" data-connect-own-error="" className="text-[13px] text-danger">{error}</p>}
      {outcome && <ol data-connect-own-steps="" className="flex flex-col gap-1">
        {outcome.steps.map((step) => (
          <li key={step.id} data-connect-own-step={step.id} data-ok={step.ok ? "true" : "false"} className={step.ok ? "text-[13px] text-ink" : "text-[13px] text-danger"}>
            <span aria-hidden="true" className="me-1.5">{step.ok ? "✓" : "×"}</span>
            <span className="font-medium">{t(CHECK_LABEL[step.id])}</span>
            {step.detail ? <span className="text-ink-secondary"> — {step.detail}</span> : null}
          </li>
        ))}
      </ol>}
      {outcome?.ok && outcome.name && <p role="status" data-connect-own-done="" className="text-[13px] text-ink">
        {t("cloudConnect.done", { name: outcome.name })}
      </p>}
    </section>
  );
}
