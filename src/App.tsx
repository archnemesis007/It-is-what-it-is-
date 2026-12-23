import { createHashRouter, RouterProvider } from 'react-router'
import { EditorScreen } from './features/editor/EditorScreen'
import { HomeScreen } from './features/home/HomeScreen'

// Hash routes work on any static host and inside a native shell without server rewrites.
const router = createHashRouter([
  { path: '/', element: <HomeScreen /> },
  { path: '/edit/:projectId', element: <EditorScreen /> },
  { path: '*', element: <HomeScreen /> },
])

export function App() {
  return <RouterProvider router={router} />
}
