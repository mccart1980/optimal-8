import React from 'react';
import {it,expect,afterEach} from 'vitest';
import {render,screen,cleanup} from '@testing-library/react';
import {createHash} from 'node:crypto';
import {createAdaptivePrescription} from './adaptive-prescription.js';
import {CoachManifestPreview} from './coach-manifest-preview-ui.jsx';
afterEach(cleanup);
it('discloses a requested but absent power emphasis outside the collapsed coach workout details',()=>{
 const manifest=createAdaptivePrescription({id:'test-plan',version:1,start:'2026-12-28',age:31,days:['mon','thu'],minutes:45,priority:'power',experience:'new',equipment:['space','dumbbells','bench-adjustable'],combat:{}});
 const plan={ref:'test-plan-v1',version:1,effective:manifest.effective,priority:manifest.profile.priority,days:manifest.profile.days,minutes:45,manifest,manifestSha256:createHash('sha256').update(JSON.stringify(manifest)).digest('hex')};
 render(<CoachManifestPreview plan={plan}/>);
 const warning=screen.getByText('No dedicated explosive power is prescribed. Change your choices before confirming.');
 expect(warning.closest('details')).toBeNull();
 expect(screen.getByText(/No dedicated explosive power blocks are prescribed/).closest('details')).toBeTruthy();
 expect(screen.getByText('Preview assigned workouts').closest('details')).not.toHaveAttribute('open');
});
