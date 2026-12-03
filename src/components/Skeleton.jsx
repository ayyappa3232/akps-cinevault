import { useLocation } from "react-router-dom";

/** One shimmering placeholder block. */
export const Skel = ({ w, h, r, className = "", style }) => (
  <span className={`skel ${className}`} style={{ width: w, height: h, borderRadius: r, ...style }} aria-hidden="true" />
);

const Hidden = ({ children }) => <span className="sr-only">{children}</span>;

/** A heading + one row of poster placeholders. */
export function RailSkeleton({ count = 7 }) {
  return (
    <>
      <div className="sec"><Skel w={190} h={28} /></div>
      <div className="rail">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="skel-item"><Skel className="skel-card" /><Skel w="80%" h={14} /><Skel w="50%" h={12} /></div>
        ))}
      </div>
    </>
  );
}

/** Mirrors the Home page: carousel, genre chips, two rails. */
export function HomeSkeleton() {
  return (
    <div role="status" aria-label="Loading movies">
      <Hidden>Loading movies…</Hidden>
      <div className="skel-hero"><Skel w="55%" h={46} /><Skel w="35%" h={16} /><Skel w="70%" h={14} /><Skel w="140px" h={42} r={12} /></div>
      <div className="chips">{[84, 96, 78, 110, 90, 70].map((w, i) => <Skel key={i} w={w} h={36} r={99} />)}</div>
      <RailSkeleton />
      <RailSkeleton />
    </div>
  );
}

/** Mirrors a list page: title + a grid of posters. */
export function GridSkeleton({ count = 12 }) {
  return (
    <div role="status" aria-label="Loading movies">
      <Hidden>Loading movies…</Hidden>
      <Skel w={260} h={42} style={{ marginBottom: 24 }} />
      <div className="grid">
        {Array.from({ length: count }, (_, i) => (
          <div key={i} className="skel-item"><Skel className="skel-card" /><Skel w="80%" h={14} /><Skel w="50%" h={12} /></div>
        ))}
      </div>
    </div>
  );
}

/** Picks the skeleton that matches the page being loaded. */
export function PageSkeleton() {
  const { pathname } = useLocation();
  return pathname === "/" ? <HomeSkeleton /> : <GridSkeleton />;
}

/** Admin dashboard placeholder. */
export function AdminSkeleton() {
  return (
    <div role="status" aria-label="Loading dashboard">
      <Hidden>Loading dashboard…</Hidden>
      <Skel w={260} h={42} style={{ marginBottom: 24 }} />
      <div className="kpis">{[0, 1, 2, 3].map((i) => <Skel key={i} h={130} r={18} />)}</div>
      <div className="dash-grid" style={{ marginTop: 20 }}><Skel h={260} r={18} /><Skel h={260} r={18} /></div>
    </div>
  );
}
