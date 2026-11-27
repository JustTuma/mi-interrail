import { useStore } from './store';
import { TabBar, useRoute } from './ui';
import Welcome from './screens/Welcome';
import Home from './screens/Home';
import RouteScreen, { StopEditor } from './screens/Route';
import CityScreen from './screens/City';
import Planner from './screens/Planner';
import Assistant from './screens/Assistant';
import Pass from './screens/Pass';
import Expenses from './screens/Expenses';
import Docs from './screens/Docs';
import Diary from './screens/Diary';
import Packing from './screens/Packing';
import SettingsScreen from './screens/Settings';
import { CloudPrompts } from './components/Account';

const TAB_OF: Record<string, string> = {
  inicio: 'inicio', ruta: 'ruta', parada: 'ruta', ciudad: 'ruta', planificar: 'ruta', asistente: 'ruta',
  pase: 'pase', gastos: 'gastos', documentos: 'inicio', diario: 'inicio', mochila: 'inicio', ajustes: 'inicio'
};

export default function App() {
  const state = useStore();
  const [page, param] = useRoute();

  if (!state.started) return <div className="app"><Welcome /><CloudPrompts /></div>;

  let screen;
  switch (page) {
    case 'ruta': screen = <RouteScreen />; break;
    case 'parada': screen = <StopEditor id={param} />; break;
    case 'ciudad': screen = <CityScreen id={param} />; break;
    case 'planificar': screen = <Planner />; break;
    case 'asistente': screen = <Assistant />; break;
    case 'pase': screen = <Pass />; break;
    case 'gastos': screen = <Expenses />; break;
    case 'documentos': screen = <Docs />; break;
    case 'diario': screen = <Diary />; break;
    case 'mochila': screen = <Packing />; break;
    case 'ajustes': screen = <SettingsScreen />; break;
    default: screen = <Home />;
  }

  return (
    <div className="app">
      {screen}
      <TabBar active={TAB_OF[page] ?? 'inicio'} />
      <CloudPrompts />
    </div>
  );
}
