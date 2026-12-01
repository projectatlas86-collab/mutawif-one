import { useEffect } from 'react'
import { Navigate, Route, Routes } from 'react-router'
import { AppLayout } from './AppLayout'
import { PlaceholderScreen } from '../shared/components/PlaceholderScreen'
import { EmergencyScreen } from '../features/emergency/EmergencyScreen'
import { WelcomeScreen } from '../features/onboarding/WelcomeScreen'
import { OnboardingScreen } from '../features/onboarding/OnboardingScreen'
import { HomeScreen } from '../features/home/HomeScreen'
import { ProfileScreen } from '../features/profile/ProfileScreen'
import { usePrefs } from '../shared/storage/prefs'
import { GuideScreen } from '../features/guide/GuideScreen'
import { TopicScreen } from '../features/guide/TopicScreen'
import { DoaScreen } from '../features/guide/DoaScreen'
import { ContactEdit } from '../features/emergency/ContactEdit'
import { BackupScreen } from '../features/profile/BackupScreen'
import { SummaryScreen } from '../features/profile/SummaryScreen'
import { ExploreScreen } from '../features/explore/ExploreScreen'
import { PlaceEdit } from '../features/explore/PlaceEdit'
import { AccountScreen } from '../features/account/AccountScreen'
import { ResetPasswordScreen } from '../features/account/ResetPasswordScreen'
import { ConflictsScreen } from '../features/account/ConflictsScreen'
import { FamilyScreen } from '../features/family/FamilyScreen'
import { JoinScreen } from '../features/family/JoinScreen'
import { ScrollToTop } from './ScrollToTop'
import { FeedbackScreen } from '../features/profile/FeedbackScreen'
import { JourneysScreen } from '../features/profile/JourneysScreen'
import { JourneyScreen } from '../features/journey/JourneyScreen'
import { ChecklistScreen } from '../features/journey/ChecklistScreen'
import { JourneyDetailsEdit, RecordEdit } from '../features/journey/EditScreens'

export default function App() {
  const prefs = usePrefs()

  // Apply the user's text size everywhere (base size scales all rem-based sizes).
  useEffect(() => {
    document.documentElement.style.setProperty('--font-scale', String(prefs.fontScale))
  }, [prefs.fontScale])

  return (
    <>
    <ScrollToTop />
    <Routes>
      <Route path="welcome" element={<WelcomeScreen />} />
      <Route path="onboarding" element={<OnboardingScreen />} />
      <Route element={<AppLayout />}>
        {/* First visit goes to Welcome; after that Home opens directly. */}
        <Route index element={prefs.onboarded ? <HomeScreen /> : <Navigate to="/welcome" replace />} />
        <Route path="journey" element={<JourneyScreen />} />
        <Route path="journey/checklist" element={<ChecklistScreen />} />
        <Route path="journey/details" element={<JourneyDetailsEdit />} />
        <Route path="journey/flights/:id" element={<RecordEdit kind="flights" />} />
        <Route path="journey/hotels/:id" element={<RecordEdit kind="hotels" />} />
        <Route path="journey/itinerary/:id" element={<RecordEdit kind="itinerary" />} />
        <Route path="guide" element={<GuideScreen />} />
        <Route path="guide/doa" element={<DoaScreen />} />
        <Route path="guide/:topicId" element={<TopicScreen />} />
        <Route path="explore" element={<ExploreScreen />} />
        <Route path="explore/places/:id" element={<PlaceEdit />} />
        <Route path="profile" element={<ProfileScreen />} />
        <Route path="emergency" element={<EmergencyScreen />} />
        <Route path="emergency/contacts/:id" element={<ContactEdit />} />
        <Route path="profile/backup" element={<BackupScreen />} />
        <Route path="profile/summary" element={<SummaryScreen />} />
        <Route path="account" element={<AccountScreen />} />
        <Route path="account/conflicts" element={<ConflictsScreen />} />
        <Route path="reset-password" element={<ResetPasswordScreen />} />
        <Route path="journey/family" element={<FamilyScreen />} />
        <Route path="join" element={<JoinScreen />} />
        <Route path="profile/feedback" element={<FeedbackScreen />} />
        <Route path="profile/journeys" element={<JourneysScreen />} />
        <Route path="*" element={<PlaceholderScreen titleKey="screens.notFound" />} />
      </Route>
    </Routes>
    </>
  )
}
