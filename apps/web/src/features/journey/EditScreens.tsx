import { Loading } from '../../shared/components/Loading'
import { useNavigate, useParams } from 'react-router'
import { useLiveQuery } from 'dexie-react-hooks'
import { RecordForm } from '../../shared/components/RecordForm'
import { db, LOCAL_JOURNEY_ID, type Flight, type Hotel, type ItineraryItem, type Journey } from '../../data/db'
import { removeRecord, saveRecord, updateJourney } from '../../data/repository'
import { useJourney } from '../../data/hooks'
import { detailsFields, flightFields, hotelFields, itineraryFields } from './forms'

type Values = Record<string, string | undefined>

function toValues(obj: object | undefined, defaults: Values = {}): Values {
  const out: Values = { ...defaults }
  if (obj) for (const [k, v] of Object.entries(obj)) if (typeof v === 'string') out[k] = v
  return out
}

export function JourneyDetailsEdit() {
  const navigate = useNavigate()
  const journey = useJourney()
  if (journey === undefined) return <Loading />
  return (
    <RecordForm
      titleKey="journey.details.edit"
      fields={detailsFields}
      initial={toValues(journey ?? undefined)}
      onSave={async (v) => {
        await updateJourney(v as Partial<Journey>)
        navigate('/journey')
      }}
      onCancel={() => navigate('/journey')}
    />
  )
}

type Kind = 'flights' | 'hotels' | 'itinerary'

const config = {
  flights: { fields: flightFields, title: 'journey.flights', defaults: { direction: 'outbound' } as Values },
  hotels: { fields: hotelFields, title: 'journey.hotels', defaults: { city: 'makkah' } as Values },
  itinerary: { fields: itineraryFields, title: 'journey.itinerary', defaults: {} as Values },
}

/** Add (id = "new") or edit one flight, hotel or itinerary item. */
export function RecordEdit({ kind }: { kind: Kind }) {
  const navigate = useNavigate()
  const { id = 'new' } = useParams()
  const isNew = id === 'new'
  const existing = useLiveQuery(
    () => (isNew ? Promise.resolve(null) : db.table(kind).get(id).then((r) => r ?? null)),
    [kind, id],
  ) as Flight | Hotel | ItineraryItem | null | undefined
  if (existing === undefined) return <Loading />
  const c = config[kind]
  const back = () => navigate('/journey')

  return (
    <RecordForm
      key={id}
      titleKey={`${c.title}.${isNew ? 'add' : 'edit'}`}
      fields={c.fields}
      initial={toValues(existing ?? undefined, c.defaults)}
      onSave={async (v) => {
        await saveRecord(kind, { ...v, id: isNew ? undefined : id, journeyId: LOCAL_JOURNEY_ID } as never)
        back()
      }}
      onCancel={back}
      onDelete={
        isNew
          ? undefined
          : async () => {
              await removeRecord(kind, id)
              back()
            }
      }
    />
  )
}
