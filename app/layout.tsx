import type { Metadata, Viewport } from 'next'
import { Inter, DM_Sans } from 'next/font/google'
import { HelpBox } from '@/components/help-box'
import { SafeAnalytics } from '@/components/safe-analytics'
import { WizardProvider } from '@/lib/wizard-store'
import { AuthProvider } from '@/lib/auth-context'
import { COVERED_PLACES } from '@/lib/coverage'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
})

const dmSans = DM_Sans({
  subsets: ['latin'],
  variable: '--font-dm-sans',
})

export const metadata: Metadata = {
  title: 'Magifin | Estimez votre impôt et vérifiez votre déclaration',
  description:
    `Estimez gratuitement votre impôt ${COVERED_PLACES}, sans créer de compte, et vérifiez votre déclaration avant de l'envoyer.`,
  generator: 'v0.app',
  icons: {
    icon: [
      {
        url: '/icon-light-32x32.png',
        media: '(prefers-color-scheme: light)',
      },
      {
        url: '/icon-dark-32x32.png',
        media: '(prefers-color-scheme: dark)',
      },
      {
        url: '/icon.svg',
        type: 'image/svg+xml',
      },
    ],
    apple: '/apple-icon.png',
  },
}

export const viewport: Viewport = {
  themeColor: '#126b4c',
  width: 'device-width',
  initialScale: 1,
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html lang="fr">
      <body className={`${inter.variable} ${dmSans.variable} font-sans antialiased`}>
        <AuthProvider>
          <WizardProvider>
            {children}
            <HelpBox />
          </WizardProvider>
        </AuthProvider>
        <SafeAnalytics />
      </body>
    </html>
  )
}
