'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useParams, useRouter } from 'next/navigation'
import Link from 'next/link'

export default function JoinTripPage() {
  const params = useParams()
  const router = useRouter()
  const supabase = createClient()
  const inviteCode = params.code as string

  const [trip, setTrip] = useState<any>(null)
  const [loading, setLoading] = useState(true)
  const [joining, setJoining] = useState(false)
  const [error, setError] = useState('')
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [alreadyMember, setAlreadyMember] = useState(false)

  

  useEffect(() => {
    loadTripData()
  }, [inviteCode])

  async function loadTripData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) {
        // If not logged in, redirect to login with a callback
        router.push(`/login?redirect=/join/${inviteCode}`)
        return
      }
      setCurrentUser(user)

      // Find a trip using the invite code
      const { data: tripData, error: tripError } = await supabase
        .from('trips')
        .select('*, profiles!trips_owner_id_fkey(display_name)')
        .eq('invite_code', inviteCode)
        .single()

      if (tripError || !tripData) {
        setError('Trip not found. The invite code may be incorrect.')
        setLoading(false)
        return
      }

      setTrip(tripData)

      // Check if the user is already a member of the trip
      const { data: memberData } = await supabase
        .from('trip_members')
        .select('*')
        .eq('trip_id', tripData.id)
        .eq('user_id', user.id)
        .single()

      if (memberData) {
        setAlreadyMember(true)
      }

      setLoading(false)
    } catch (err) {
      console.error('Load error:', err)
      setError('An error occurred')
      setLoading(false)
    }
  }

  async function joinTrip() {
    if (!currentUser || !trip) return
    setJoining(true)
    setError('')

    try {
      // Add yourself as a member
      const { error: memberError } = await supabase
        .from('trip_members')
        .insert({
          trip_id: trip.id,
          user_id: currentUser.id
        })

      if (memberError) {
        if (memberError.code === '23505') {
          setError('You are already a member')
        } else {
          throw memberError
        }
        setJoining(false)
        return
      }

      // Create notification to notify the trip owner
      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', currentUser.id)
        .single()

      await supabase
        .from('notifications')
        .insert({
          user_id: trip.owner_id,
          trip_id: trip.id,
          type: 'member_joined',
          message: `${profile?.display_name || 'Someone'} has joined the trip "${trip.name}"`
        })

      // Redirect to the trip page
      router.push(`/trips/${trip.id}`)
    } catch (err: any) {
      console.error('Join error:', err)
      setError(err.message || 'An error occurred while joining the trip')
      setJoining(false)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    )
  }

  if (error && !trip) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 max-w-md w-full text-center">
          <div className="text-6xl mb-4">❌</div>
          <h2 className="text-xl font-bold text-white mb-2">Trip not found</h2>
          <p className="text-gray-400 mb-6">{error}</p>
          <Link
            href="/dashboard"
            className="inline-block bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity"
          >
            Back to Dashboard
          </Link>
        </div>
      </div>
    )
  }

  if (alreadyMember) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 max-w-md w-full text-center">
          <div className="text-6xl mb-4">✅</div>
          <h2 className="text-xl font-bold text-white mb-2">You are already a member</h2>
          <p className="text-gray-400 mb-6">You are already in the trip "{trip.name}"</p>
          <Link
            href={`/trips/${trip.id}`}
            className="inline-block bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity"
          >
            Go to Trip
          </Link>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950 flex items-center justify-center p-4">
      <div className="bg-gray-900 border border-gray-800 rounded-2xl p-8 max-w-md w-full">
        <div className="text-center mb-6">
          <div className="text-6xl mb-4">🌴</div>
          <h1 className="text-2xl font-bold text-white mb-2">You are invited!</h1>
          <p className="text-gray-400 text-sm">Join the trip with your friends</p>
        </div>

        <div className="bg-gray-800 border border-gray-700 rounded-xl p-6 mb-6">
          <div className="text-sm text-gray-400 mb-1">Trip Name</div>
          <div className="text-xl font-bold text-white mb-4">{trip.name}</div>

          <div className="text-sm text-gray-400 mb-1">Trip Owner</div>
          <div className="text-white">{trip.profiles?.display_name || 'Unknown'}</div>
        </div>

        {error && (
          <div className="bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm mb-6">
            {error}
          </div>
        )}

        <div className="flex gap-3">
          <Link
            href="/dashboard"
            className="flex-1 bg-gray-800 border border-gray-700 text-white py-3 rounded-xl font-semibold hover:bg-gray-750 transition-colors text-center"
          >
            Decline
          </Link>
          <button
            onClick={joinTrip}
            disabled={joining}
            className="flex-1 bg-gradient-to-r from-green-500 to-emerald-500 text-white py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity disabled:opacity-50"
          >
            {joining ? 'Joining...' : 'Join Trip ✨'}
          </button>
        </div>
      </div>
    </div>
  )
}