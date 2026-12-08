'use client'
import { useEffect } from 'react'
import { useRouter } from 'next/navigation'

// `/` -> `/dashboard` is handled as a CDN redirect in vercel.json, so this
// component only runs if that redirect is bypassed (e.g. `next dev`, or
// another static host). Static export cannot use the server-side redirect().
export default function Home() {
  const router = useRouter()
  useEffect(() => {
    router.replace('/dashboard')
  }, [router])

  return (
    <div className="min-h-screen bg-[#FDF8F5] flex items-center justify-center">
      <div className="text-5xl animate-pulse">🌸</div>
    </div>
  )
}
