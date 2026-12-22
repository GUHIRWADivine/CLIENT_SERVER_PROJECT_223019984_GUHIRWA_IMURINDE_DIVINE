import Link from "next/link";
import type { Equipment } from "@/types";

export default function EquipmentCard({ item }: { item: Equipment }) {
  return (
    <article className="equipment-card">
      <Link
        href={`/equipment/${item.id}`}
        className="equipment-card__image"
        aria-label={`View ${item.name}`}
      >
        {item.image_url ? (
          <img src={item.image_url} alt={item.name} loading="lazy" />
        ) : (
          <span aria-hidden="true" className="equipment-card__fallback">
            🚜
          </span>
        )}
      </Link>
      <div className="equipment-card__content">
        <p className="eyebrow">{item.category || "Farm equipment"}</p>
        <h3>
          <Link href={`/equipment/${item.id}`}>{item.name}</Link>
        </h3>
        <p className="muted">{item.location || "Location not provided"}</p>
        <div className="equipment-card__footer">
          <p>
            <strong>${item.daily_rate}</strong>
            <span className="muted"> / day</span>
          </p>
          <Link className="text-link" href={`/equipment/${item.id}`}>
            View details <span aria-hidden="true">→</span>
          </Link>
        </div>
      </div>
    </article>
  );
}
