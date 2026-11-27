import { useMemo } from 'react';
import { CITY, EDGE_LIST, fastestPath, makeProjection, type CityKey, type Frame } from '../data/europe';

interface Props {
  frame: Frame;
  route: CityKey[];
  doneLegs?: number;
  current?: CityKey | null;
  pinLabels?: string[];
  showNetwork?: boolean;
  extraCities?: CityKey[];
  onTap?: (k: CityKey) => void;
  ariaLabel: string;
}

const C_ACCENT = '#C2410C';

export default function MapView({ frame, route, doneLegs, current, pinLabels, showNetwork, extraCities = [], onTap, ariaLabel }: Props) {
  const proj = useMemo(() => makeProjection(frame), [frame]);
  const W = proj.width;
  const H = proj.height;
  const P = (k: CityKey) => proj.project(CITY[k].lon, CITY[k].lat);
  const inView = (k: CityKey) => {
    const [x, y] = P(k);
    return x > -10 && x < W + 10 && y > -10 && y < H + 10;
  };

  const routeKeys = route.filter((k) => CITY[k]);
  const others = extraCities.filter((k) => CITY[k] && !routeKeys.includes(k) && inView(k));
  const done = doneLegs ?? routeKeys.length;

  // Segmentos de la ruta siguiendo la red (si hay camino) o en línea recta
  const segments = useMemo(() => {
    const segs: { pts: [number, number][]; done: boolean }[] = [];
    for (let i = 0; i + 1 < routeKeys.length; i++) {
      const a = routeKeys[i];
      const b = routeKeys[i + 1];
      const path = fastestPath(a, b);
      const keys: CityKey[] = [a];
      if (path) {
        let cur = a;
        for (const e of path.edges) { cur = e.a === cur ? e.b : e.a; keys.push(cur); }
      } else keys.push(b);
      segs.push({ pts: keys.map(P), done: i < done });
    }
    return segs;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKeys.join(','), done, proj]);

  const network = showNetwork ? EDGE_LIST.filter((e) => inView(e.a) || inView(e.b)) : [];

  // Etiquetas con un reparto sencillo para que no se pisen
  const labels = useMemo(() => {
    type Box = { x: number; y: number; w: number; h: number };
    const placed: Box[] = [];
    const dots: (Box & { k: CityKey })[] = [
      ...routeKeys.map((k) => { const [x, y] = P(k); return { k, x: x - 10, y: y - 10, w: 20, h: 20 }; }),
      ...others.map((k) => { const [x, y] = P(k); return { k, x: x - 4.5, y: y - 4.5, w: 9, h: 9 }; })
    ];
    const overlaps = (r: Box, o: Box) => r.x < o.x + o.w && r.x + r.w > o.x && r.y < o.y + o.h && r.y + r.h > o.y;
    const cost = (r: Box, self: CityKey) => {
      const [sx, sy] = P(self);
      const near = (bx: number, by: number) => Math.min(Math.hypot(r.x - bx, r.y + r.h / 2 - by), Math.hypot(r.x + r.w - bx, r.y + r.h / 2 - by), Math.hypot(r.x + r.w / 2 - bx, r.y + r.h / 2 - by));
      const own = near(sx, sy);
      // Penaliza si la etiqueta queda más cerca de otra ciudad de la ruta que de la suya
      const confusing = routeKeys.some((k) => { if (k === self) return false; const [x, y] = P(k); return near(x, y) < own - 2; });
      return (r.x < 2 || r.x + r.w > W - 2 || r.y < 2 || r.y + r.h > H - 2 ? 100 : 0) +
        placed.filter((o) => overlaps(r, o)).length * 10 +
        dots.filter((o) => o.k !== self && overlaps(r, o)).length * 5 +
        (confusing ? 4 : 0);
    };
    const out: { k: CityKey; x: number; y: number; anchor: 'start' | 'end' | 'middle'; strong: boolean }[] = [];
    const items = [...routeKeys.map((k) => ({ k, strong: true })), ...others.map((k) => ({ k, strong: false }))];
    for (const { k, strong } of items) {
      const [x, y] = P(k);
      const fs = strong ? 11 : 9.5;
      const w = CITY[k].name.length * fs * 0.58;
      const h = fs + 2;
      const off = strong ? 14 : 7;
      const options: { r: { x: number; y: number; w: number; h: number }; tx: number; ty: number; anchor: 'start' | 'end' | 'middle' }[] = [
        { r: { x: x + off, y: y - h / 2, w, h }, tx: x + off, ty: y + fs * 0.36, anchor: 'start' },
        { r: { x: x - off - w, y: y - h / 2, w, h }, tx: x - off, ty: y + fs * 0.36, anchor: 'end' },
        { r: { x: x - w / 2, y: y - off - h, w, h }, tx: x, ty: y - off - 2, anchor: 'middle' },
        { r: { x: x - w / 2, y: y + off, w, h }, tx: x, ty: y + off + fs - 1, anchor: 'middle' }
      ];
      const scored = options.map((o) => ({ o, c: cost(o.r, k) })).sort((a, b) => a.c - b.c);
      const best = scored[0];
      if (best.c === 0 || (strong && best.c < 100)) {
        placed.push(best.o.r);
        out.push({ k, x: best.o.tx, y: best.o.ty, anchor: best.o.anchor, strong });
      }
    }
    return out;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeKeys.join(','), others.join(','), proj]);

  const toPoints = (pts: [number, number][]) => pts.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(' ');

  return (
    <div className="map">
      <svg viewBox={`0 0 ${W} ${H.toFixed(1)}`} role="img" aria-label={ariaLabel}>
        <path d={proj.landPath} fill="#FBFBF8" stroke="#AFBDC4" strokeWidth={0.8} strokeLinejoin="round" />
        {network.map((e) => {
          const [x1, y1] = P(e.a); const [x2, y2] = P(e.b);
          return <line key={e.id} x1={x1} y1={y1} x2={x2} y2={y2} stroke="#A3ACB3" strokeWidth={1.5} strokeLinecap="round" />;
        })}
        {segments.filter((s) => !s.done).map((s, i) => (
          <polyline key={'f' + i} points={toPoints(s.pts)} fill="none" stroke="#6B747C" strokeWidth={2.5} strokeDasharray="2 6" strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {segments.filter((s) => s.done).map((s, i) => (
          <polyline key={'c' + i} points={toPoints(s.pts)} fill="none" stroke="#FFFFFF" strokeWidth={8} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {segments.filter((s) => s.done).map((s, i) => (
          <polyline key={'d' + i} points={toPoints(s.pts)} fill="none" stroke={C_ACCENT} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round" />
        ))}
        {others.map((k) => {
          const [x, y] = P(k);
          return <circle key={k} cx={x} cy={y} r={3.5} fill="#fff" stroke="#13171C" strokeWidth={1.5} />;
        })}
        {routeKeys.map((k, i) => {
          const [x, y] = P(k);
          const isCur = k === current;
          const past = i <= done;
          const label = pinLabels?.[i] ?? String(i + 1);
          if (isCur) {
            return (
              <g key={k + i}>
                <circle cx={x} cy={y} r={19} fill={C_ACCENT} fillOpacity={0.18} />
                <circle cx={x} cy={y} r={12} fill={C_ACCENT} stroke="#fff" strokeWidth={2.5} />
                <text x={x} y={y + 3.5} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize={10} fontWeight={700} fill="#fff">{label}</text>
              </g>
            );
          }
          return past ? (
            <g key={k + i}>
              <circle cx={x} cy={y} r={10} fill={doneLegs === undefined ? C_ACCENT : '#13171C'} stroke="#fff" strokeWidth={2} />
              <text x={x} y={y + 3.5} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize={9.5} fontWeight={700} fill="#fff">{label}</text>
            </g>
          ) : (
            <g key={k + i}>
              <circle cx={x} cy={y} r={9.5} fill="#fff" stroke="#8A939B" strokeWidth={2} />
              <text x={x} y={y + 3.3} textAnchor="middle" fontFamily="JetBrains Mono, monospace" fontSize={9} fontWeight={700} fill="#4B535B">{label}</text>
            </g>
          );
        })}
        <g fontFamily="Inter, system-ui, sans-serif" stroke="#FBFBF8" strokeWidth={3} paintOrder="stroke" strokeLinejoin="round">
          {labels.map((l) => (
            <text key={l.k} x={l.x} y={l.y} textAnchor={l.anchor} fontSize={l.strong ? 11 : 9.5} fontWeight={l.strong ? 600 : 500}
              fill={l.k === current ? C_ACCENT : l.strong ? '#13171C' : '#4B535B'}>{CITY[l.k].name}</text>
          ))}
        </g>
      </svg>
      {onTap && [...routeKeys, ...others].map((k) => {
        const [x, y] = P(k);
        return (
          <button key={'b' + k} type="button" className="map-btn" aria-label={CITY[k].name} aria-pressed={routeKeys.includes(k)}
            style={{ left: `${(x / W) * 100}%`, top: `${(y / H) * 100}%` }} onClick={() => onTap(k)} />
        );
      })}
    </div>
  );
}
