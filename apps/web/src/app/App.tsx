import { Route, Routes } from 'react-router'
import { AppLayout } from './AppLayout'
import { PlaceholderScreen } from '../shared/components/PlaceholderScreen'
import { EmergencyScreen } from '../features/emergency/EmergencyScreen'

// Screens are placeholders in Sprint 1; each is built in the sprint named below.
export default function App() {
  return (
    <Routes>
      <Route element={<AppLayout />}>
        <Route index element={<PlaceholderScreen titleKey="screens.home" sprint="Sprint 2–3" />} />
        <Route path="journey" element={<PlaceholderScreen titleKey="screens.journey" sprint="Sprint 3" />} />
        <Route path="guide" element={<PlaceholderScreen titleKey="screens.guide" sprint="Sprint 4" />} />
        <Route path="explore" element={<PlaceholderScreen titleKey="screens.explore" sprint="Sprint 5–7" />} />
        <Route path="profile" element={<PlaceholderScreen titleKey="screens.profile" sprint="Sprint 2 & 6" />} />
        <Route path="emergency" element={<EmergencyScreen />} />
        <Route path="*" element={<PlaceholderScreen titleKey="screens.notFound" />} />
      </Route>
    </Routes>
  )
}
