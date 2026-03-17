'use client'
import { useState, useEffect } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Friend = {
  id: string
  user_id: string
  friend_id: string
  status: string
  profiles: { display_name: string; id: string }
}

export default function FriendsPage() {
  const [currentUser, setCurrentUser] = useState<any>(null)
  const [searchEmail, setSearchEmail] = useState('')
  const [searchResult, setSearchResult] = useState<any>(null)
  const [searching, setSearching] = useState(false)
  const [friends, setFriends] = useState<Friend[]>([])
  const [pendingRequests, setPendingRequests] = useState<Friend[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    loadData()
  }, [])

  async function loadData() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }
      setCurrentUser(user)

      const { data: friendsData } = await supabase
        .from('friends')
        .select('*, profiles!friends_friend_id_fkey(display_name, id, deleted_at)')
        .eq('user_id', user.id)
        .eq('status', 'accepted')
        .is('profiles.deleted_at', null)

      setFriends(friendsData || [])

      const { data: requestsData } = await supabase
        .from('friends')
        .select('*, profiles!friends_user_id_fkey(display_name, id)')
        .eq('friend_id', user.id)
        .eq('status', 'pending')

      setPendingRequests(requestsData || [])
      setLoading(false)
    } catch (err) {
      console.error('Load error:', err)
      setLoading(false)
    }
  }

  async function searchUser() {
    if (!searchEmail.trim()) return
    setSearching(true)
    setError('')
    setSearchResult(null)

    try {
      // Search using an RPC function that looks up user by email (to avoid exposing the entire profiles table)
      const { data: users, error: searchError } = await supabase
        .rpc('get_user_by_email', { user_email: searchEmail.trim() })

      if (searchError) throw searchError

      if (!users || users.length === 0) {
        setError('No user found with this email')
        setSearching(false)
        return
      }

      const user = users[0]

      if (user.user_id === currentUser.id) {
        setError('You cannot add yourself as a friend')
        setSearching(false)
        return
      }

      // Check if they are already friends
      const { data: existingFriend } = await supabase
        .from('friends')
        .select('*')
        .or(`and(user_id.eq.${currentUser.id},friend_id.eq.${user.user_id}),and(user_id.eq.${user.user_id},friend_id.eq.${currentUser.id})`)
        .maybeSingle()

      setSearchResult({ 
        id: user.user_id, 
        display_name: user.display_name,
        existingFriend 
      })
      setSearching(false)
    } catch (err) {
      console.error('Search error:', err)
      setError('An error occurred while searching for the user')
      setSearching(false)
    }
  }

  async function sendFriendRequest(friendId: string) {
    try {
      const { error } = await supabase
        .from('friends')
        .insert({
          user_id: currentUser.id,
          friend_id: friendId,
          status: 'pending'
        })

      if (error) throw error

      alert('Friend request sent!')
      setSearchResult(null)
      setSearchEmail('')
    } catch (err: any) {
      console.error('Send request error:', err)
      alert(err.message || 'An error occurred')
    }
  }

  async function acceptRequest(requestId: string) {
    try {
      const { error } = await supabase
        .from('friends')
        .update({ status: 'accepted' })
        .eq('id', requestId)

      if (error) throw error

      const request = pendingRequests.find(r => r.id === requestId)
      if (request) {
        await supabase
          .from('friends')
          .insert({
            user_id: currentUser.id,
            friend_id: request.user_id,
            status: 'accepted'
          })
      }

      loadData()
    } catch (err: any) {
      console.error('Accept error:', err)
      alert(err.message || 'An error occurred')
    }
  }

  async function rejectRequest(requestId: string) {
    try {
      const { error } = await supabase
        .from('friends')
        .delete()
        .eq('id', requestId)

      if (error) throw error
      loadData()
    } catch (err: any) {
      console.error('Reject error:', err)
      alert(err.message || 'An error occurred')
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-white">Loading...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
            ← Back
          </Link>
          <h1 className="text-xl font-bold text-white">Friends</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {/* Search Section */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
          <h2 className="text-lg font-bold text-white mb-4">Add Friend</h2>
          <div className="flex gap-3">
            <input
              type="email"
              value={searchEmail}
              onChange={e => setSearchEmail(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && searchUser()}
              placeholder="Enter friend's email (e.g., friend@email.com)"
              className="flex-1 bg-gray-800 border border-gray-700 rounded-xl px-4 py-3 text-white placeholder-gray-500 outline-none focus:border-blue-500 transition-colors"
            />
            <button
              onClick={searchUser}
              disabled={searching}
              className="bg-blue-500 text-white px-6 py-3 rounded-xl font-semibold hover:bg-blue-600 transition-colors disabled:opacity-50"
            >
              {searching ? 'Searching...' : 'Search'}
            </button>
          </div>

          {error && (
            <div className="mt-4 bg-red-500/10 border border-red-500/30 rounded-xl px-4 py-3 text-red-400 text-sm">
              {error}
            </div>
          )}

          {searchResult && (
            <div className="mt-4 bg-gray-800 border border-gray-700 rounded-xl p-4 flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                  {searchResult.display_name?.charAt(0).toUpperCase()}
                </div>
                <div>
                  <div className="font-semibold text-white">{searchResult.display_name}</div>
                  <div className="text-xs text-gray-400">{searchEmail}</div>
                </div>
              </div>
              {searchResult.existingFriend ? (
                <span className="text-sm text-gray-400">
                  {searchResult.existingFriend.status === 'accepted' ? '✓ Already friends' : '⏳ Pending acceptance'}
                </span>
              ) : (
                <button
                  onClick={() => sendFriendRequest(searchResult.id)}
                  className="bg-green-500 text-white px-4 py-2 rounded-lg font-semibold hover:bg-green-600 transition-colors text-sm"
                >
                  + Add Friend
                </button>
              )}
            </div>
          )}
        </div>

        {/* Pending Requests */}
        {pendingRequests.length > 0 && (
          <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6 mb-6">
            <h2 className="text-lg font-bold text-white mb-4">
              Friend Requests ({pendingRequests.length})
            </h2>
            <div className="space-y-3">
              {pendingRequests.map(request => (
                <div key={request.id} className="bg-gray-800 border border-gray-700 rounded-xl p-4 flex items-center justify-between">
                  <div className="font-semibold text-white">{request.profiles?.display_name}</div>
                  <div className="flex gap-2">
                    <button
                      onClick={() => acceptRequest(request.id)}
                      className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-600 transition-colors"
                    >
                      Accept
                    </button>
                    <button
                      onClick={() => rejectRequest(request.id)}
                      className="bg-gray-700 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-600 transition-colors"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Friends List */}
        <div className="bg-gray-900 border border-gray-800 rounded-2xl p-6">
          <h2 className="text-lg font-bold text-white mb-4">
            My Friends ({friends.length})
          </h2>
          {friends.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <div className="text-4xl mb-2">👥</div>
              <p>You have no friends yet. Try searching and adding some!</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {friends.map(friend => (
                <div key={friend.id} className="bg-gray-800 border border-gray-700 rounded-xl p-4 flex items-center gap-3">
                  <div className="w-10 h-10 rounded-full bg-gradient-to-br from-blue-500 to-purple-500 flex items-center justify-center text-white font-bold">
                    {friend.profiles?.display_name?.charAt(0).toUpperCase()}
                  </div>
                  <div className="font-semibold text-white">{friend.profiles?.display_name}</div>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  )
}