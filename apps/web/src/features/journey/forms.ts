import type { FieldDef } from '../../shared/components/RecordForm'

export const detailsFields: FieldDef[] = [
  {
    name: 'travelType',
    labelKey: 'journey.fields.travelType',
    type: 'select',
    options: [
      { value: '', labelKey: 'journey.fields.notSet' },
      { value: 'agency', labelKey: 'onboarding.travelType.agency' },
      { value: 'diy', labelKey: 'onboarding.travelType.diy' },
      { value: 'unsure', labelKey: 'onboarding.travelType.unsure' },
    ],
  },
  {
    name: 'party',
    labelKey: 'journey.fields.party',
    type: 'select',
    options: [
      { value: '', labelKey: 'journey.fields.notSet' },
      { value: 'alone', labelKey: 'onboarding.party.alone' },
      { value: 'couple', labelKey: 'onboarding.party.couple' },
      { value: 'family', labelKey: 'onboarding.party.family' },
      { value: 'group', labelKey: 'onboarding.party.group' },
    ],
  },
  { name: 'departureDate', labelKey: 'journey.fields.departureDate', type: 'date' },
  { name: 'returnDate', labelKey: 'journey.fields.returnDate', type: 'date' },
  { name: 'agencyName', labelKey: 'journey.fields.agencyName', type: 'text' },
  { name: 'packageName', labelKey: 'journey.fields.packageName', type: 'text' },
  { name: 'agencyPhone', labelKey: 'journey.fields.agencyPhone', type: 'tel', autoComplete: 'off' },
  { name: 'notes', labelKey: 'journey.fields.notes', type: 'textarea' },
]

export const flightFields: FieldDef[] = [
  {
    name: 'direction',
    labelKey: 'journey.fields.direction',
    type: 'select',
    options: [
      { value: 'outbound', labelKey: 'journey.direction.outbound' },
      { value: 'return', labelKey: 'journey.direction.return' },
      { value: 'other', labelKey: 'journey.direction.other' },
    ],
  },
  { name: 'airline', labelKey: 'journey.fields.airline', type: 'text' },
  { name: 'flightNo', labelKey: 'journey.fields.flightNo', type: 'text' },
  { name: 'date', labelKey: 'journey.fields.date', type: 'date' },
  { name: 'time', labelKey: 'journey.fields.time', type: 'time' },
  { name: 'from', labelKey: 'journey.fields.from', type: 'text' },
  { name: 'to', labelKey: 'journey.fields.to', type: 'text' },
  { name: 'notes', labelKey: 'journey.fields.notes', type: 'textarea' },
]

export const hotelFields: FieldDef[] = [
  {
    name: 'city',
    labelKey: 'journey.fields.city',
    type: 'select',
    options: [
      { value: 'makkah', labelKey: 'journey.city.makkah' },
      { value: 'madinah', labelKey: 'journey.city.madinah' },
      { value: 'other', labelKey: 'journey.city.other' },
    ],
  },
  { name: 'name', labelKey: 'journey.fields.hotelName', type: 'text' },
  { name: 'address', labelKey: 'journey.fields.address', type: 'textarea' },
  { name: 'checkIn', labelKey: 'journey.fields.checkIn', type: 'date' },
  { name: 'checkOut', labelKey: 'journey.fields.checkOut', type: 'date' },
  { name: 'phone', labelKey: 'journey.fields.phone', type: 'tel' },
  { name: 'notes', labelKey: 'journey.fields.notes', type: 'textarea' },
]

export const itineraryFields: FieldDef[] = [
  { name: 'title', labelKey: 'journey.fields.activity', type: 'text', required: true },
  { name: 'date', labelKey: 'journey.fields.date', type: 'date' },
  { name: 'time', labelKey: 'journey.fields.time', type: 'time' },
  { name: 'location', labelKey: 'journey.fields.location', type: 'text' },
  { name: 'notes', labelKey: 'journey.fields.notes', type: 'textarea' },
]
