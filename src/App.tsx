import { useRoute } from './lib/router'
import { BookingEditor } from './screens/BookingEditor'
import { BookingList } from './screens/BookingList'
import { Settings } from './screens/Settings'

export default function App() {
  const route = useRoute()

  switch (route.name) {
    case 'new':
      return <BookingEditor />
    case 'booking':
      return <BookingEditor key={route.id} id={route.id} />
    case 'settings':
      return <Settings />
    case 'list':
      return <BookingList />
  }
}
