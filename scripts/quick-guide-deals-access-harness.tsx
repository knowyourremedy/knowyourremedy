import { createRoot } from 'react-dom/client';
import QuickGuide from '../components/app/QuickGuide';
import { queueGuide } from '../lib/account/guideStore';
import { seedFamilyForProof } from '../lib/account/familyStore';
import { notifyDealsAccessChanged } from '../lib/deals/dealsAccessEvent';

type HarnessWindow = Window & {
  __PLAN__?: string;
  __PLAN_DELAY_MS__?: number;
  __PLAN_READS__?: string[];
  __SESSION__?: { access_token: string; user: { id: string } } | null;
  __AUTH_LISTENERS__?: Array<(event: string, session: HarnessWindow['__SESSION__']) => void>;
  __setPlan?: (plan: string, delayMs?: number) => void;
  __signIn?: () => void;
  __queueGuide?: () => void;
  __notifyRedeem?: () => void;
};

const harness = window as HarnessWindow;
const userId = 'founder-user';

harness.__PLAN__ = 'trial';
harness.__PLAN_DELAY_MS__ = 0;
harness.__PLAN_READS__ = [];
harness.__SESSION__ = null;
harness.__AUTH_LISTENERS__ = [];
harness.__setPlan = (plan, delayMs = 0) => {
  harness.__PLAN__ = plan;
  harness.__PLAN_DELAY_MS__ = delayMs;
};
harness.__signIn = () => {
  harness.__SESSION__ = { access_token: 'token', user: { id: userId } };
  for (const listener of harness.__AUTH_LISTENERS__ ?? []) listener('SIGNED_IN', harness.__SESSION__);
};
harness.__queueGuide = () => queueGuide(`user:${userId}`);
harness.__notifyRedeem = () => notifyDealsAccessChanged();

seedFamilyForProof(userId, [], '');

createRoot(document.getElementById('root')!).render(<QuickGuide dealsPreview={false} />);
