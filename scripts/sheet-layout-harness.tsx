import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import AddDogModal from '../components/dog/AddDogModal';
import EditDogModal from '../components/dog/EditDogModal';
import AddFamilyMemberModal from '../components/account/AddFamilyMemberModal';
import SaveCabinetSheet from '../components/account/SaveCabinetSheet';
import IngredientDetailSheet from '../components/scan/IngredientDetailSheet';
import { AppTabBar } from '../components/app/AppChrome';

type SheetName = 'dog' | 'member' | 'edit' | 'save' | 'ingredient';

function Harness() {
  const [sheet, setSheet] = useState<SheetName | null>(null);
  const open = sheet != null;
  return (
    <main style={{ height: '100dvh', display: 'flex', flexDirection: 'column', overflow: 'hidden', position: 'relative' }}>
      <div style={{ flex: 1, minHeight: 0, overflow: 'auto', position: 'relative' }}>
        <p>Cabinet</p>
        <button type="button" onClick={() => setSheet('dog')}>Open dog</button>
        <button type="button" onClick={() => setSheet('member')}>Open member</button>
        <button type="button" onClick={() => setSheet('edit')}>Open edit</button>
        <button type="button" onClick={() => setSheet('save')}>Open save</button>
        <button type="button" onClick={() => setSheet('ingredient')}>Open ingredient</button>
      </div>
      {!open ? (
        <button type="button" aria-label="Tap to scan" style={{ position: 'absolute', right: 16, bottom: 72, zIndex: 4, width: 56, height: 56 }}>Scan</button>
      ) : null}
      <AppTabBar active="cabinet" onSelect={() => undefined} />
      {sheet === 'dog' ? <AddDogModal userId="check" onClose={() => setSheet(null)} onSaved={() => setSheet(null)} /> : null}
      {sheet === 'member' ? <AddFamilyMemberModal userId="check" profiles={[]} onClose={() => setSheet(null)} onSaved={() => setSheet(null)} /> : null}
      {sheet === 'edit' ? <EditDogModal userId="check" profileId="dog" name="Cali" weightLbs={22} onClose={() => setSheet(null)} /> : null}
      {sheet === 'save' ? <SaveCabinetSheet cabinets={[{ id: 'me', name: 'My' }]} onSave={() => setSheet(null)} onAddMember={() => setSheet('member')} onCancel={() => setSheet(null)} /> : null}
      {sheet === 'ingredient' ? <IngredientDetailSheet ingredient={{ name: 'Rice flour', riskLevel: 'cleared' }} onClose={() => setSheet(null)} /> : null}
    </main>
  );
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<Harness />);
