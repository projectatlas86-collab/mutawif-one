import type { Translation } from './ms'

// English
export const en: Translation = {
  appName: 'Mutawif One',
  tagline: 'Your Complete Umrah Companion',
  nav: {
    label: 'Main navigation',
    home: 'Home',
    journey: 'Journey',
    guide: 'Guide',
    explore: 'Explore',
    profile: 'Profile',
  },
  emergency: 'Emergency',
  language: { switchTo: 'Bahasa Melayu', label: 'Switch language to Bahasa Melayu' },
  offline: 'You are offline. Saved content still opens.',
  update: {
    ready: 'A new version is available.',
    reload: 'Update now',
    later: 'Later',
    offlineReady: 'The app is ready to use without internet.',
    close: 'Close',
  },
  placeholder: {
    comingSoon: 'This screen will be built in {{sprint}}.',
  },
  screens: {
    home: 'Home',
    journey: 'My Journey',
    guide: 'Umrah Guide',
    explore: 'Explore Makkah & Madinah',
    profile: 'Profile',
    emergency: 'Emergency',
    notFound: 'Page not found',
  },
  emergencyNotice:
    'In a real emergency, contact local emergency services. This app does not replace emergency services.',
  backHome: 'Back to Home',
  welcome: {
    title: 'Assalamualaikum',
    intro: 'Guidance, preparation and emergency help for your Umrah journey, even without internet.',
    setup: 'Set Up My Umrah Journey',
    skip: 'Skip to Home',
    guestNote: 'No registration needed. Your information stays on this phone.',
  },
  onboarding: {
    back: 'Back',
    stepOf: 'Step {{step}} of {{total}}',
    optional: 'Optional. You can skip and change it later.',
    next: 'Next',
    finish: 'Finish',
    skipAll: 'Skip and go to Home',
    travelType: {
      title: 'How are you doing your Umrah?',
      agency: 'With an agency / package',
      diy: 'Independently (DIY)',
      unsure: 'Not sure yet',
    },
    date: {
      title: 'When do you depart?',
      hint: 'Optional. Leave empty if you have no ticket yet.',
      label: 'Departure date',
      clear: 'Clear date',
    },
    party: {
      title: 'Who is travelling with you?',
      alone: 'Alone',
      couple: 'With my spouse',
      family: 'With family',
      group: 'With a group',
    },
  },
  home: {
    greeting: 'Assalamualaikum',
    journey: {
      title: 'My Umrah Journey',
      empty: 'No travel details yet. You can still use all the guides.',
      setup: 'Set up my journey',
      edit: 'Edit details',
      daysLeft_one: '{{count}} day to go',
      daysLeft_other: '{{count}} days to go',
      today: 'Departing today',
      past: 'Departure date has passed',
      departure: 'Departure',
    },
    quick: {
      title: 'Quick access',
      guide: 'Umrah Guide',
      prepare: 'Preparation',
      doa: 'Doa & Zikir',
      emergency: 'Emergency',
    },
    install: {
      title: 'Install the app on your phone',
      ios: 'In Safari, tap the Share button (square with an arrow), then "Add to Home Screen".',
      android: 'In Chrome, tap ⋮ then "Install app" or "Add to Home screen".',
      why: 'An installed app is easier to open and keeps your data more reliably.',
    },
  },
  profile: {
    account: {
      title: 'Account',
      guest: 'You are using Guest Mode.',
      later: 'An optional account for backup and family journeys is coming later.',
    },
    language: 'Language',
    fontSize: {
      title: 'Text size',
      normal: 'Normal',
      large: 'Large',
      xlarge: 'Larger',
      hint: 'Text across the whole app will change.',
    },
    journey: { title: 'My journey', edit: 'Edit journey details' },
    storageNote:
      'Your data is stored on this phone. Browser storage is not a permanent backup; backup features come later.',
  },
}
