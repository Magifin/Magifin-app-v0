import { createServerClient } from '@supabase/ssr'
import { NextResponse, type NextRequest } from 'next/server'
import { INSURANCE_URL, PUBLIC_INSURANCE_URL } from '@/lib/offers'
import { USER_DATABASE_KEY, USER_DATABASE_URL } from '@/lib/supabase/config'

const DASHBOARD_CACHE_CONTROL = 'private, no-store'

function isDashboardPath(pathname: string) {
  return pathname === '/dashboard' || pathname.startsWith('/dashboard/')
}

/** Keeps any refreshed or cleared auth cookies, so browser and server stay in sync. */
function redirectWithCookies(url: URL, supabaseResponse: NextResponse) {
  const redirectResponse = NextResponse.redirect(url)
  supabaseResponse.cookies.getAll().forEach((cookie) => redirectResponse.cookies.set(cookie))
  redirectResponse.headers.set('Cache-Control', DASHBOARD_CACHE_CONTROL)
  return redirectResponse
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({
    request,
  })

  // With Fluid compute, don't put this client in a global environment
  // variable. Always create a new one on each request.
  const supabase = createServerClient(
    USER_DATABASE_URL,
    USER_DATABASE_KEY,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll()
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value),
          )
          supabaseResponse = NextResponse.next({
            request,
          })
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options),
          )
        },
      },
    },
  )

  // Do not run code between createServerClient and
  // supabase.auth.getUser(). A simple mistake could make it very hard to debug
  // issues with users being randomly logged out.

  // IMPORTANT: If you remove getUser() and you use server-side rendering
  // with the Supabase client, your users may be randomly logged out.
  const {
    data: { user },
  } = await supabase.auth.getUser()

  const { pathname, search } = request.nextUrl
  const isDashboard = isDashboardPath(pathname)

  if (isDashboard && !user) {
    const loginUrl = request.nextUrl.clone()
    loginUrl.pathname = '/auth/login'
    loginUrl.search = ''
    loginUrl.searchParams.set('redirect', `${pathname}${search}`)

    return redirectWithCookies(loginUrl, supabaseResponse)
  }

  // Someone who is signed in goes to the personal space, not to the page for visitors
  const signedInPath = { '/': '/dashboard', [PUBLIC_INSURANCE_URL]: INSURANCE_URL }[pathname]
  if (signedInPath && user) {
    const dashboardUrl = request.nextUrl.clone()
    dashboardUrl.pathname = signedInPath
    return redirectWithCookies(dashboardUrl, supabaseResponse)
  }

  if (isDashboard) {
    supabaseResponse.headers.set('Cache-Control', DASHBOARD_CACHE_CONTROL)
  }

  // IMPORTANT: You *must* return the supabaseResponse object as it is.
  // If you're creating a new response object with NextResponse.next() make sure to:
  // 1. Pass the request in it, like so:
  //    const myNewResponse = NextResponse.next({ request })
  // 2. Copy over the cookies, like so:
  //    myNewResponse.cookies.setAll(supabaseResponse.cookies.getAll())
  // 3. Change the myNewResponse object to fit your needs, but avoid changing
  //    the cookies!
  // 4. Finally:
  //    return myNewResponse
  // If this is not done, you may be causing the browser and server to go out
  // of sync and terminate the user's session prematurely!

  return supabaseResponse
}
