import { useEffect } from 'react';
import { useEngine } from './state/EngineContext';
import { Header } from './components/Header';
import { SystemView } from './components/views/SystemView';
import { OperationsView } from './components/views/OperationsView';
import { ImpactView } from './components/views/ImpactView';
import { Toasts } from './components/Toasts';
import { DetailPanel } from './components/panel/DetailPanel';
import { IntroCard } from './components/brand/IntroCard';
import { CinematicOverlay } from './components/cinematic/CinematicOverlay';
import { openCinema } from './state/cinema';

export default function App() {
  const { motionAllowed, view, stage } = useEngine();

  /* media-export hook: ?cinematic=export[&mode=loop] autoplays deterministically */
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.get('cinematic') === 'export') {
      const timer = window.setTimeout(() => {
        openCinema(q.get('mode') === 'loop' ? 'loop' : 'film', { exportMode: true });
      }, 350);
      return () => window.clearTimeout(timer);
    }
  }, []);

  return (
    <div className={`app${motionAllowed ? '' : ' reduce-motion'}`} data-stage={stage}>
      <Header />
      <div className="main">
        {view === 'system' ? (
          <SystemView />
        ) : view === 'ops' ? (
          <OperationsView />
        ) : (
          <ImpactView />
        )}
        <DetailPanel />
      </div>
      <Toasts />
      <IntroCard />
      <CinematicOverlay />
    </div>
  );
}
