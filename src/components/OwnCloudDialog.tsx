// What "add a cloud" opens in this build: a machine of the person's own, and nothing to buy.
//
// Every surface that offers a cloud dispatches the same `openCloudAdd` action, and `App.tsx` answers it with this sheet
// when the build is own-cloud-only instead of the plan-and-checkout dialog. That is deliberate: one place decides, so no
// menu, card or notice can lead a person to a price.
import { useStore } from "@/state/store";
import { t } from "@/lib/i18n";
import { ConnectOwnCloudSheet } from "./ConnectOwnCloudSheet";
import { DialogScrimLayer, DialogSheet } from "./ui/SheetMotion";
import { SHEET } from "./cloud-buy/parts";

export function OwnCloudDialog({ onConnected }: { onConnected?: (connected: { origin: string; name: string; token: string }) => void } = {}) {
  const { dispatch } = useStore();
  const close = () => dispatch({ type: "closeCloudAdd" });
  return (
    <DialogScrimLayer className="settings-scrim" style={{ zIndex: 61 }} onMouseDown={(event) => event.target === event.currentTarget && close()}>
      <div aria-hidden="true" className="settings-backdrop pointer-events-none" />
      <DialogSheet role="dialog" aria-modal="true" aria-labelledby="own-cloud-title" data-own-cloud-dialog tabIndex={-1}
        className={`settings-dialog ${SHEET}`} style={{ width: "min(540px, 100vw - 32px)", overflowY: "auto", overscrollBehavior: "contain", borderRadius: 14 }}>
        <h2 id="own-cloud-title" className="text-[17px] font-semibold leading-6 text-ink">{t("cloudOwn.dialogTitle")}</h2>
        <p className="mt-1 text-[13px] leading-5 text-ink-secondary">{t("cloudOwn.dialogBody")}</p>
        <div className="mt-4">
          <ConnectOwnCloudSheet {...(onConnected ? { onConnected } : {})} />
        </div>
        <div className="mt-4 flex justify-end">
          <button type="button" data-own-cloud-close="" className="ui-button" onClick={close}>{t("cloudOwn.dialogClose")}</button>
        </div>
      </DialogSheet>
    </DialogScrimLayer>
  );
}
