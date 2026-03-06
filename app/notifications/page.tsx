'use client'
import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { useRouter } from 'next/navigation'
import Link from 'next/link'

type Notification = {
  id: string
  type: string
  message: string
  trip_id: string
  read: boolean
  created_at: string
  trips: { name: string }
}

export default function NotificationsPage() {
  const [notifications, setNotifications] = useState<Notification[]>([])
  const [loading, setLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    loadNotifications()
  }, [])

  async function loadNotifications() {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) { router.push('/login'); return }

      const { data } = await supabase
        .from('notifications')
        .select('*, trips(name)')
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      setNotifications(data || [])
      setLoading(false)
    } catch (err) {
      console.error('Load error:', err)
      setLoading(false)
    }
  }

  async function acceptInvite(notificationId: string, tripId: string) {
    try {
      const { data: { user } } = await supabase.auth.getUser()
      if (!user) return

      // เพิ่มเป็นสมาชิก
      await supabase
        .from('trip_members')
        .insert({ trip_id: tripId, user_id: user.id })

      // ดึงข้อมูลทริปและชื่อผู้ใช้
      const { data: trip } = await supabase
        .from('trips')
        .select('owner_id, name')
        .eq('id', tripId)
        .single()

      const { data: profile } = await supabase
        .from('profiles')
        .select('display_name')
        .eq('id', user.id)
        .single()

      // ส่ง notification กลับไปหาเจ้าของทริป
      if (trip) {
        await supabase
          .from('notifications')
          .insert({
            user_id: trip.owner_id,
            trip_id: tripId,
            type: 'member_joined',
            message: `${profile?.display_name || 'มีคน'} ยอมรับเข้าร่วมทริป "${trip.name}" แล้ว`
          })
      }

      // ทำเครื่องหมายว่าอ่านแล้ว
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId)

      router.push(`/trips/${tripId}`)
    } catch (err: any) {
      console.error('Accept error:', err)
      alert(err.message || 'เกิดข้อผิดพลาด')
    }
  }

  async function declineInvite(notificationId: string) {
    try {
      await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', notificationId)

      loadNotifications()
    } catch (err: any) {
      console.error('Decline error:', err)
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-gray-950 flex items-center justify-center">
        <div className="text-white">กำลังโหลด...</div>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gray-950">
      <header className="border-b border-gray-800 bg-gray-900/50 backdrop-blur">
        <div className="max-w-4xl mx-auto px-4 py-4 flex items-center gap-4">
          <Link href="/dashboard" className="text-gray-400 hover:text-white transition-colors">
            ← กลับ
          </Link>
          <h1 className="text-xl font-bold text-white">การแจ้งเตือน</h1>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-8">
        {notifications.length === 0 ? (
          <div className="text-center py-16 text-gray-400">
            <div className="text-6xl mb-4">🔔</div>
            <h3 className="text-xl font-semibold text-white mb-2">ไม่มีการแจ้งเตือน</h3>
            <p>คุณจะได้รับแจ้งเตือนเมื่อมีคำเชิญเข้าร่วมทริป</p>
          </div>
        ) : (
          <div className="space-y-3">
            {notifications.map(notif => (
              <div
                key={notif.id}
                className={`bg-gray-900 border border-gray-800 rounded-2xl p-6 ${
                  !notif.read ? 'border-blue-500/30' : ''
                }`}
              >
                <div className="flex items-start gap-4">
                  <div className="text-3xl">
                    {notif.type === 'trip_invite' ? '✈️' : '✅'}
                  </div>
                  <div className="flex-1">
                    <p className="text-white mb-2">{notif.message}</p>
                    <div className="text-xs text-gray-500">
                      {new Date(notif.created_at).toLocaleDateString('th-TH', {
                        year: 'numeric',
                        month: 'long',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit'
                      })}
                    </div>
                  </div>
                  {!notif.read && notif.type === 'trip_invite' && (
                    <div className="flex gap-2">
                      <button
                        onClick={() => acceptInvite(notif.id, notif.trip_id)}
                        className="bg-green-500 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-green-600 transition-colors"
                      >
                        ยอมรับ
                      </button>
                      <button
                        onClick={() => declineInvite(notif.id)}
                        className="bg-gray-700 text-white px-4 py-2 rounded-lg text-sm font-semibold hover:bg-gray-600 transition-colors"
                      >
                        ปฏิเสธ
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}