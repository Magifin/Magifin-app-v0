import { redirect } from "next/navigation"
import { createClient } from "@/lib/supabase/server"
import { DraftSaver } from "@/components/dashboard/draft-saver"
import { DashboardSidebar } from "@/components/dashboard/sidebar"
import { DashboardMobileNav } from "@/components/dashboard/mobile-nav"

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode
}) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect("/auth/login")
  }

  return (
    <div className="flex min-h-screen bg-background">
      {/* Desktop sidebar */}
      <DashboardSidebar />

      {/* Main content */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Mobile nav */}
        <DashboardMobileNav />

        {/* The room at the end is for the help button */}
        <main className="flex-1 px-4 pt-6 pb-24 sm:px-6 sm:pt-8 lg:px-10">
          <div className="mx-auto max-w-6xl">
            <DraftSaver>{children}</DraftSaver>
          </div>
        </main>
      </div>
    </div>
  )
}
