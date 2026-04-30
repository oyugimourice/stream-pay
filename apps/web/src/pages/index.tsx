import Head from 'next/head'
import { useEffect, useMemo, useState } from 'react'
import type { FeedSummary } from '@streampay/shared'

type FeedState =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; feeds: FeedSummary[] }

export default function Home() {
  const gatewayUrl = process.env.NEXT_PUBLIC_GATEWAY_HTTP_URL || 'http://localhost:4000'
  const [feedState, setFeedState] = useState<FeedState>({ status: 'loading' })

  useEffect(() => {
    let cancelled = false

    async function loadFeeds() {
      try {
        const response = await fetch(`${gatewayUrl}/feeds`)
        if (!response.ok) {
          throw new Error(`Gateway returned ${response.status}`)
        }

        const payload = await response.json() as { feeds?: FeedSummary[] }
        if (!cancelled) {
          setFeedState({ status: 'ready', feeds: payload.feeds ?? [] })
        }
      } catch (error) {
        if (!cancelled) {
          setFeedState({
            status: 'error',
            message: error instanceof Error ? error.message : 'Unknown gateway error',
          })
        }
      }
    }

    loadFeeds()

    return () => {
      cancelled = true
    }
  }, [gatewayUrl])

  const totals = useMemo(() => {
    if (feedState.status !== 'ready') {
      return {
        feedCount: 0,
        activeSubscribers: 0,
        avgTickMs: 0,
      }
    }

    const activeSubscribers = feedState.feeds.reduce(
      (sum, feed) => sum + feed.activeSubscribers,
      0
    )
    const avgTickMs = feedState.feeds.length > 0
      ? Math.round(
          feedState.feeds.reduce((sum, feed) => sum + feed.tickIntervalMs, 0) /
          feedState.feeds.length
        )
      : 0

    return {
      feedCount: feedState.feeds.length,
      activeSubscribers,
      avgTickMs,
    }
  }, [feedState])

  return (
    <>
      <Head>
        <title>StreamPay — Pay-per-tick data streaming</title>
        <meta
          name="description"
          content="Production-minded pay-per-tick data streaming marketplace powered by Arc and Circle."
        />
      </Head>
      <main className="page-shell">
        <section className="hero">
          <div className="hero-copy">
            <p className="eyebrow">Arc + Circle Nanopayments</p>
            <h1>Pay for live data one tick at a time.</h1>
            <p className="hero-text">
              StreamPay turns real-time feeds into on-demand infrastructure.
              Subscribe instantly, meter every event, and pause automatically when balance runs out.
            </p>
          </div>
          <div className="hero-panel">
            <span className="hero-panel-label">Gateway</span>
            <code>{gatewayUrl}</code>
            <div className="hero-panel-grid">
              <StatCard label="Active feeds" value={totals.feedCount.toString()} />
              <StatCard label="Subscribers" value={totals.activeSubscribers.toString()} />
              <StatCard label="Avg tick rate" value={totals.avgTickMs ? `${totals.avgTickMs} ms` : '--'} />
            </div>
          </div>
        </section>

        <section className="section-head">
          <div>
            <p className="eyebrow">Marketplace</p>
            <h2>Available feeds</h2>
          </div>
          <p className="section-note">The homepage reads directly from the gateway REST API.</p>
        </section>

        {feedState.status === 'loading' && (
          <section className="empty-state">
            <h3>Loading feed catalog</h3>
            <p>Checking the gateway for active feeds and publisher metadata.</p>
          </section>
        )}

        {feedState.status === 'error' && (
          <section className="empty-state error-state">
            <h3>Gateway unavailable</h3>
            <p>{feedState.message}</p>
            <p>Start the gateway and seed the database to populate the marketplace.</p>
          </section>
        )}

        {feedState.status === 'ready' && (
          <>
            {feedState.feeds.length === 0 ? (
              <section className="empty-state">
                <h3>No feeds yet</h3>
                <p>The gateway is running, but there are no active feeds to display.</p>
              </section>
            ) : (
              <section className="feed-grid">
                {feedState.feeds.map((feed) => (
                  <article key={feed.id} className="feed-card">
                    <div className="feed-card-top">
                      <span className="feed-icon">{feed.iconEmoji}</span>
                      <div>
                        <p className="feed-category">{feed.category.replaceAll('_', ' ')}</p>
                        <h3>{feed.name}</h3>
                      </div>
                    </div>
                    <p className="feed-description">{feed.description}</p>
                    <dl className="feed-metrics">
                      <div>
                        <dt>Price</dt>
                        <dd>{feed.pricePerTickUsdc.toFixed(6)} USDC</dd>
                      </div>
                      <div>
                        <dt>Interval</dt>
                        <dd>{feed.tickIntervalMs} ms</dd>
                      </div>
                      <div>
                        <dt>Subscribers</dt>
                        <dd>{feed.activeSubscribers}</dd>
                      </div>
                      <div>
                        <dt>Publisher</dt>
                        <dd>{feed.publisher.displayName || feed.publisher.username}</dd>
                      </div>
                    </dl>
                  </article>
                ))}
              </section>
            )}
          </>
        )}
      </main>
    </>
  )
}

function StatCard({ label, value }: { label: string; value: string }) {
  return (
    <div className="stat-card">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )
}
