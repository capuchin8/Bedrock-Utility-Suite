import { CustomForm, ObservableBoolean } from "@minecraft/server-ui";
import { t } from "../../core/lang";
import { registerAntiCheatModule } from "../../antiCheat/antiCheatRegistry";
import {
  ANTI_LAG_RULES,
  INTERVAL_RANGE,
  LIMIT_RANGE,
  RADIUS_RANGE,
  getAntiLag,
  updateAntiLag,
} from "../../antiCheat/antiLag/antiLagStore";
import { createGuard } from "../guard";
import { numberField } from "../numberField";
import { showForm } from "../openForm";

// Same permission as the Anti cheat hub: whoever can open Anti cheat can change this.
const KEY = "bus:anti_cheat";

registerAntiCheatModule({
  id: "bus:anti_lag",
  title: t("bus.section.anti_lag.title"),
  order: 20,
  open: (player, back) => {
    const guard = createGuard(player, KEY);
    if (!guard.check()) return;
    showForm(player, () => {
      const form = guard.attach(new CustomForm(player, t("bus.section.anti_lag.title")));
      const settings = getAntiLag();

      form.label(t("bus.anti_lag.intro"));

      const enabled = new ObservableBoolean(settings.enabled, { clientWritable: true });
      form.toggle(t("bus.anti_lag.enabled"), enabled, { description: t("bus.anti_lag.enabled.desc") });
      guard.on(enabled, (value: boolean) => updateAntiLag((s) => (s.enabled = value)));

      const alerts = new ObservableBoolean(settings.alerts, { clientWritable: true });
      form.toggle(t("bus.anti_lag.alerts"), alerts, {
        description: t("bus.anti_lag.alerts.desc"),
        visible: enabled,
      });
      guard.on(alerts, (value: boolean) => updateAntiLag((s) => (s.alerts = value)));

      numberField(
        form,
        guard,
        "bus.anti_lag.radius",
        settings.radius,
        RADIUS_RANGE.min,
        RADIUS_RANGE.max,
        (n) => updateAntiLag((s) => (s.radius = n)),
        { desc: "bus.anti_lag.radius.desc", visible: enabled }
      );
      numberField(
        form,
        guard,
        "bus.anti_lag.interval",
        settings.interval,
        INTERVAL_RANGE.min,
        INTERVAL_RANGE.max,
        (n) => updateAntiLag((s) => (s.interval = n)),
        { desc: "bus.anti_lag.interval.desc", visible: enabled }
      );

      for (const rule of ANTI_LAG_RULES) {
        const on = new ObservableBoolean(settings.rules[rule].enabled, { clientWritable: true });
        form.toggle(t(`bus.anti_lag.rule.${rule}`), on, {
          description: t(`bus.anti_lag.rule.${rule}.desc`),
          visible: enabled,
        });

        // The limit field shows only while both the master switch and this rule are on.
        const showLimit = new ObservableBoolean(settings.enabled && settings.rules[rule].enabled);
        enabled.subscribe((value) => showLimit.setData(value && on.getData()));
        on.subscribe((value) => showLimit.setData(value && enabled.getData()));
        guard.on(on, (value: boolean) => updateAntiLag((s) => (s.rules[rule].enabled = value)));

        numberField(
          form,
          guard,
          `bus.anti_lag.limit.${rule}`,
          settings.rules[rule].limit,
          LIMIT_RANGE.min,
          LIMIT_RANGE.max,
          (n) => updateAntiLag((s) => (s.rules[rule].limit = n)),
          { desc: "bus.anti_lag.limit.desc", visible: showLimit }
        );
      }

      form.button(t("bus.common.back"), () => {
        form.close();
        back();
      });
      return form.closeButton();
    });
  },
});
