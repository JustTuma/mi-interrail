import { update, exampleStops } from '../store';
import { go } from '../ui';
import { AccountCard } from '../components/Account';

export default function Welcome() {
  const start = (example: boolean) => {
    update((d) => {
      d.started = true;
      if (example) d.stops = exampleStops('2027-07-01');
    });
    go(example ? 'inicio' : 'ruta');
  };
  return (
    <main className="screen" style={{ justifyContent: 'center', paddingBottom: 40, paddingTop: 'calc(var(--safe-top) + 48px)' }}>
      <img src="./icon-192.png" alt="" width={72} height={72} style={{ borderRadius: 18 }} />
      <header className="header">
        <p className="eyebrow accent">Tu viaje en tren por Europa</p>
        <h1 className="h1 xl">Mi Interrail</h1>
        <p className="lead">Ruta, pase, gastos en cualquier moneda, documentos y diario. Todo se guarda en tu móvil y funciona sin conexión.</p>
      </header>
      <div className="stack">
        <button className="btn btn-primary" onClick={() => start(true)}>Empezar con una ruta de ejemplo</button>
        <button className="btn btn-outline" onClick={() => start(false)}>Empezar de cero</button>
        <p className="hint">La ruta de ejemplo va de Madrid a Budapest en julio de 2027. Puedes cambiarla o borrarla cuando quieras.</p>
      </div>
      <AccountCard compact />
    </main>
  );
}
