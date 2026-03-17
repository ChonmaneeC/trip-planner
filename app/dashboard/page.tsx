import { createClient } from '@/lib/supabase/server'
import { redirect } from 'next/navigation'
import Link from 'next/link'
import DeleteTripButton from '@/components/DeleteTripButton'
import ThemeToggle from '@/components/ThemeToggle'

export default async function DashboardPage() {
  const supabase = await createClient()
  
  const { data: { user } } = await supabase.auth.getUser()
  if (!user) redirect('/login')

  const { data: profile } = await supabase
    .from('profiles')
    .select('display_name')
    .eq('id', user.id)
    .single()

  // Load all trips you are a member of (including those you own)
  const { data: memberTrips } = await supabase
    .from('trip_members')
    .select('trip_id')
    .eq('user_id', user.id)

  const tripIds = memberTrips?.map(m => m.trip_id) || []

  let myTrips: any[] = []
  if (tripIds.length > 0) {
    const { data } = await supabase
      .from('trips')
      .select('id, name, created_at, owner_id, selected_months')
      .in('id', tripIds)
      .order('created_at', { ascending: false })
    
    myTrips = data || []
  }

  // Calculate progress for each trip
  const tripsWithProgress = await Promise.all(
    myTrips.map(async (trip: any) => {
      const { count: memberCount } = await supabase
        .from('trip_members')
        .select('*', { count: 'exact', head: true })
        .eq('trip_id', trip.id)

      let totalDays = 0
      if (trip.selected_months && Array.isArray(trip.selected_months)) {
        trip.selected_months.forEach((ym: any) => {
          const days = new Date(ym.year, ym.month + 1, 0).getDate()
          totalDays += days
        })
      }

      const totalSlots = (memberCount || 0) * totalDays

      const { count: filledCount } = await supabase
        .from('availability')
        .select('*', { count: 'exact', head: true })
        .eq('trip_id', trip.id)

      const progress = totalSlots > 0 ? Math.round(((filledCount || 0) / totalSlots) * 100) : 0

      return {
        ...trip,
        memberCount: memberCount || 0,
        progress
      }
    })
  )

  // Load unread notifications
  const { data: unreadNotifications } = await supabase
    .from('notifications')
    .select('id')
    .eq('user_id', user.id)
    .eq('read', false)

  const unreadCount = unreadNotifications?.length || 0

  // Loading friend requests that are awaiting a response
  const { data: friendRequests } = await supabase
    .from('friends')
    .select('id')
    .eq('friend_id', user.id)
    .eq('status', 'pending')

  const pendingCount = friendRequests?.length || 0

  return (
    <div className="min-h-screen bg-gray-950">
      {/* Header */}
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="max-w-6xl mx-auto px-4 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-2xl">🌴</span>
            <h1 className="text-xl font-bold text-white">Let's plan a trip</h1>
          </div>
          <div className="flex items-center gap-4">
            <ThemeToggle />
            <Link href="/notifications" className="relative">
              <button className="text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-2">
                🔔 Notification
                {unreadCount > 0 && (
                  <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {unreadCount}
                  </span>
                )}
              </button>
            </Link>
            <Link href="/friends" className="relative">
              <button className="text-sm text-gray-400 hover:text-white transition-colors flex items-center gap-2">
                👥 Friends
                {pendingCount > 0 && (
                  <span className="bg-red-500 text-white text-xs rounded-full w-5 h-5 flex items-center justify-center">
                    {pendingCount}
                  </span>
                )}
              </button>
            </Link>
            <Link href="/settings" className="text-gray-400 text-sm hover:text-white transition-colors">
              Hello, {profile?.display_name || 'You'}
            </Link>
            <form action="/api/auth/logout" method="POST">
              <button className="text-sm text-gray-400 hover:text-white transition-colors">
                Sign Out
              </button>
            </form>
          </div>
        </div>
      </header>

      {/* Main */}
      <main className="max-w-6xl mx-auto px-4 py-8">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-2xl font-bold text-white">My Trips</h2>
          <Link
            href="/trips/new"
            className="bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-4 py-2 rounded-xl font-semibold hover:opacity-90 transition-opacity"
          >
            + Create New Trip
          </Link>
        </div>

        {/* Trip List */}
        {tripsWithProgress.length === 0 ? (
          <div className="text-center py-16">
            <div className="text-6xl mb-4">✈️</div>
            <h3 className="text-xl font-semibold text-white mb-2">You don't have any trips yet</h3>
            <p className="text-gray-400 mb-6">Create your first trip now!</p>
            <Link
              href="/trips/new"
              className="inline-block bg-gradient-to-r from-blue-500 to-indigo-500 text-white px-6 py-3 rounded-xl font-semibold hover:opacity-90 transition-opacity"
            >
              + Create New Trip
            </Link>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {tripsWithProgress.map((trip: any) => (
              <div key={trip.id} className="bg-gray-900 border border-gray-800 rounded-2xl p-6 hover:border-gray-700 transition-all group relative">
                {/* Delete button - Show only to the owner */}
                {trip.owner_id === user.id && (
                  <div className="absolute top-4 right-4">
                    <DeleteTripButton tripId={trip.id} tripName={trip.name} />
                  </div>
                )}

                <Link href={`/trips/${trip.id}`} className="block">
                  <h3 className="text-lg font-bold text-white mb-3 group-hover:text-blue-400 transition-colors pr-8">
                    {trip.name}
                  </h3>
                  
                  <div className="flex items-center gap-4 text-sm text-gray-400 mb-4">
                    <span className="flex items-center gap-1">
                      👥 {trip.memberCount} people
                    </span>
                    <span className="flex items-center gap-1">
                      {trip.owner_id === user.id ? '🔑 Owner' : '👤 Member'}
                    </span>
                  </div>

                  {/* Progress Bar */}
                  <div className="mb-3">
                    <div className="flex items-center justify-between text-xs mb-1">
                      <span className="text-gray-500">Progress</span>
                      <span className={`font-semibold ${
                        trip.progress === 100 ? 'text-green-400' :
                        trip.progress >= 50 ? 'text-yellow-400' :
                        'text-gray-400'
                      }`}>
                        {trip.progress}%
                      </span>
                    </div>
                    <div className="h-2 bg-gray-800 rounded-full overflow-hidden">
                      <div 
                        className={`h-full transition-all rounded-full ${
                          trip.progress === 100 ? 'bg-gradient-to-r from-green-500 to-emerald-500' :
                          trip.progress >= 50 ? 'bg-gradient-to-r from-yellow-500 to-orange-500' :
                          'bg-gradient-to-r from-blue-500 to-indigo-500'
                        }`}
                        style={{ width: `${trip.progress}%` }}
                      />
                    </div>
                  </div>

                  <div className="text-xs text-gray-500">
                    Created on {new Date(trip.created_at).toLocaleDateString('th-TH', { 
                      year: 'numeric', 
                      month: 'short', 
                      day: 'numeric' 
                    })}
                  </div>
                </Link>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}