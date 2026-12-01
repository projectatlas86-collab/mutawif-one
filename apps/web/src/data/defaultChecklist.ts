import type { ChecklistCategory } from './db'

/**
 * Built-in preparation checklist. Practical items only; requirements (visa, vaccines)
 * change, so the text tells users to confirm with their agency or official sources.
 * The "ihram" section is listed for qualified-reviewer check before release (Master Instruction 12.3).
 */
export const DEFAULT_CHECKLIST: { category: ChecklistCategory; textKey: string }[] = [
  { category: 'documents', textKey: 'passport' },
  { category: 'documents', textKey: 'visa' },
  { category: 'documents', textKey: 'ticket' },
  { category: 'documents', textKey: 'hotelBooking' },
  { category: 'documents', textKey: 'vaccineCert' },
  { category: 'documents', textKey: 'insurance' },
  { category: 'documents', textKey: 'copies' },
  { category: 'documents', textKey: 'icCard' },
  { category: 'packing', textKey: 'clothes' },
  { category: 'packing', textKey: 'shoes' },
  { category: 'packing', textKey: 'bag' },
  { category: 'packing', textKey: 'charger' },
  { category: 'packing', textKey: 'adapter' },
  { category: 'packing', textKey: 'bottle' },
  { category: 'packing', textKey: 'umbrella' },
  { category: 'packing', textKey: 'cash' },
  { category: 'ihram', textKey: 'ihramClothes' },
  { category: 'ihram', textKey: 'ihramBelt' },
  { category: 'ihram', textKey: 'sandals' },
  { category: 'ihram', textKey: 'unscented' },
  { category: 'ihram', textKey: 'learnSteps' },
  { category: 'health', textKey: 'medicine' },
  { category: 'health', textKey: 'prescription' },
  { category: 'health', textKey: 'checkup' },
  { category: 'health', textKey: 'firstAid' },
  { category: 'health', textKey: 'mask' },
  { category: 'health', textKey: 'walking' },
]

export const CHECKLIST_CATEGORIES: ChecklistCategory[] = ['documents', 'packing', 'ihram', 'health']
