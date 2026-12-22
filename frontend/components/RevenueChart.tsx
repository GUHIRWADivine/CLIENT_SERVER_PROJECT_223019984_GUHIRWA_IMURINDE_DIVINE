import type { RevenueRow } from "@/types";

export default function RevenueChart({ rows }: { rows: RevenueRow[] }) {
  const topRows = [...rows]
    .sort((a, b) => Number(b.revenue) - Number(a.revenue))
    .slice(0, 8);
  const maximum = Math.max(...topRows.map((row) => Number(row.revenue)), 1);

  if (topRows.length === 0) {
    return <p className="empty-state">No confirmed rentals to chart yet.</p>;
  }

  return (
    <div className="chart-list" role="img" aria-label="Estimated revenue by equipment">
      {topRows.map((row) => {
        const amount = Number(row.revenue);
        return (
          <div className="chart-row" key={row.equipment_id}>
            <div className="chart-row__label">
              <span>{row.equipment_name}</span>
              <strong>${amount.toLocaleString(undefined, { maximumFractionDigits: 2 })}</strong>
            </div>
            <div
              className="chart-track"
              aria-label={`${row.equipment_name}: estimated $${amount.toFixed(2)}`}
            >
              <span style={{ width: `${Math.max((amount / maximum) * 100, 2)}%` }} />
            </div>
          </div>
        );
      })}
    </div>
  );
}
