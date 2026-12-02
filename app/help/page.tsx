import { AppShell } from '@/components/app/AppChrome';
import HelpCenter from '@/components/help/HelpCenter';

export const metadata = {
  title: 'Help | KnowYourRemedy',
  description: 'App and grading help for Know Your Remedy. Not medical advice.',
};

export default function HelpPage() {
  return <AppShell><HelpCenter /></AppShell>;
}
