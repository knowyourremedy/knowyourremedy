import type { Metadata, Viewport } from 'next'
import { Playfair_Display, Inter } from 'next/font/google'
import UpdateAvailableBanner from '@/components/UpdateAvailableBanner'
import BeforeYouStart from '@/components/app/BeforeYouStart'
import LastActive from '@/components/app/LastActive'
import QuickGuide from '@/components/app/QuickGuide'
import GradeMeanings from '@/components/app/GradeMeanings'
import './globals.css'

const playfair = Playfair_Display({
  subsets: ['latin'],
  variable: '--font-playfair',
  display: 'swap',
})

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

export const viewport: Viewport = {
  themeColor: '#2d4a3e',
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
}

export const metadata: Metadata = {
  applicationName: 'KnowYourRemedy',
  title: 'KnowYourRemedy — From the shelf to the root and everything in between',
  description: 'Clean ratings for everyday medicines, supplements, and remedies — plus essential oil safety. Honest always. No agenda.',
  appleWebApp: {
    capable: true,
    title: 'KnowYourRemedy',
    statusBarStyle: 'default',
  },
}

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className={`${playfair.variable} ${inter.variable}`}>
     <body style={{
        margin: 0,
        padding: 0,
        backgroundColor: '#faf7f2',
        fontFamily: 'var(--font-inter), sans-serif',
        color: '#2d2d2d',
        lineHeight: '1.6'
      }}>
        <UpdateAvailableBanner />
        <LastActive />
        <QuickGuide dealsPreview={process.env.VERCEL_ENV === 'preview'} />
        <BeforeYouStart />
        <GradeMeanings />
        {children}
      </body>
    </html>
  )
}