import Head from 'next/head'

export default function Home() {
  return (
    <>
      <Head>
        <title>StreamPay — Pay-per-tick data streaming</title>
      </Head>
      <main style={{ padding: '2rem', fontFamily: 'sans-serif' }}>
        <h1>StreamPay</h1>
        <p>Pay-per-tick live data streaming on Arc + Circle Nanopayments.</p>
        <p>Gateway: <code>{process.env.NEXT_PUBLIC_GATEWAY_HTTP_URL}</code></p>
      </main>
    </>
  )
}
