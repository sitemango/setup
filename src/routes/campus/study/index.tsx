import { createFileRoute } from '@tanstack/react-router'

export const Route = createFileRoute('/campus/study/')({
  component: RouteComponent,
})

function RouteComponent() {
  return <div>Hello "/campus/study/"!</div>
}
