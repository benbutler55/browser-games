import { useEffect } from 'react'
import { Link } from 'react-router-dom'

export function NotFoundPage() {
  useEffect(() => {
    document.title = 'Page Not Found — Browser Games'
  }, [])

  return (
    <section className="panel not-found">
      <div className="section-heading">
        <h2>Page not found</h2>
        <p>That route does not exist yet. Head back to the arcade lounge and pick a game.</p>
      </div>
      <Link to="/" className="primary-button">
        Return home
      </Link>
    </section>
  )
}
