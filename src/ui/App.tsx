import { HashRouter, Route, Routes } from 'react-router-dom';
import { Home } from './screens/Home';
import { ChooseMapping } from './screens/ChooseMapping';
import { MappingOverview } from './screens/MappingOverview';
import { HangScreen } from './screens/HangScreen';
import { PickupScreen } from './screens/PickupScreen';
import { Register } from './screens/Register';
import { Mappings } from './screens/Mappings';
import { TestPanel } from './screens/TestPanel';
import { Customers } from './screens/Customers';
import { HallEditor } from './screens/HallEditor';
import { RulesSettings } from './screens/RulesSettings';
import { lazy, Suspense } from 'react';
const QrSheet = lazy(() => import('./screens/QrSheet').then((m) => ({ default: m.QrSheet })));

// HashRouter: works on GitHub Pages without server-side rewrites.
export function App() {
  return (
    <HashRouter>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/monteur" element={<ChooseMapping />} />
        <Route path="/mapping/:id" element={<MappingOverview />} />
        <Route path="/mapping/:id/ophangen" element={<HangScreen />} />
        <Route path="/mapping/:id/ophalen" element={<PickupScreen />} />
        <Route path="/register" element={<Register />} />
        <Route path="/mappingen" element={<Mappings />} />
        <Route path="/klanten" element={<Customers />} />
        <Route path="/hal/:id" element={<HallEditor />} />
        <Route path="/instellingen" element={<RulesSettings />} />
        <Route path="/test" element={<TestPanel />} />
        <Route path="/test/qr" element={<Suspense fallback={null}><QrSheet /></Suspense>} />
        <Route path="*" element={<Home />} />
      </Routes>
    </HashRouter>
  );
}
