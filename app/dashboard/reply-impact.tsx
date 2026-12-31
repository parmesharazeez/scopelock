import { ArrowRight, CircleAlert, Minus, Plus, Ban } from "lucide-react";
import type { previewReply } from "../../lib/reply";
import { info, keys } from "../../lib/scope";
import s from "./reply-impact.module.css";

export function ReplyImpact({
  impact,
  score,
}: {
  impact: ReturnType<typeof previewReply>;
  score: number;
}) {
  const { labels } = info(impact.scope.items);
  const groups = [
    {
      label: "Added to checklist",
      rows: impact.added,
      Icon: Plus,
      style: s.add,
    },
    {
      label: "Removed from checklist",
      rows: impact.removed,
      Icon: Minus,
      style: s.remove,
    },
    {
      label: "New exclusions",
      rows: impact.excluded,
      Icon: Ban,
      style: s.exclude,
    },
  ];
  return (
    <section className={s.impact} aria-label="Brief changes" aria-live="polite">
      <div className={s.title}>
        <h3>Brief changes</h3>
        <span>
          {score}
          <ArrowRight aria-label="to" />
          {impact.confirmed} of {keys.length} confirmed
        </span>
      </div>
      {!!impact.reopened.length && (
        <div className={s.reopen}>
          <CircleAlert />
          <span>
            Reopened · {impact.reopened.map((k) => labels[k]).join(", ")}
          </span>
        </div>
      )}
      {!!impact.blocked.length && (
        <div className={s.reopen}>
          <CircleAlert />
          <span>
            Conflicts with an exclusion ·{" "}
            {impact.blocked.map((k) => labels[k]).join(", ")}
          </span>
        </div>
      )}
      {groups.map(
        ({ label, rows, Icon, style }) =>
          rows.length > 0 && (
            <div className={style} key={label}>
              <strong>{label}</strong>
              <ul>
                {rows.map((text, i) => (
                  <li key={i}>
                    <Icon />
                    {text}
                  </li>
                ))}
              </ul>
            </div>
          ),
      )}
      {groups.every((g) => !g.rows.length) && (
        <small>Checklist and exclusions stay the same.</small>
      )}
    </section>
  );
}
