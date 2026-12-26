import React from 'react';

const ITEMS = [
  {
    q: 'Acute:Chronic Workload Ratio (ACWR)',
    a: '7-day session load (Duration × RPE) divided by the 28-day rolling weekly average. Requires four weeks of logged sessions to stabilize.',
  },
  {
    q: 'Digital Twin & What-If Simulator',
    a: 'Both modules produce heuristic planning estimates derived from session loads or impulse-response equations. They do not represent clinical diagnoses.',
  },
  {
    q: 'Performance Passport Visibility',
    a: 'Set visibility to Public, Scouts & Coaches, Academy Only, or Private. Contact email and biometric fields are toggled independently.',
  },
  {
    q: 'Session Review Workflow',
    a: 'New logs start as Pending Review. Coaches and Academy Admins can approve or flag entries with feedback, generating an instant notification.',
  },
];

export const HelpSupportView: React.FC = () => {
  return (
    <div className="space-y-6 max-w-3xl">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight text-white">Help & reference</h1>
        <p className="mt-1 text-xs text-slate-400">Metric definitions and platform rules</p>
      </div>

      <div className="rounded-xl border border-slate-800/80 bg-[#0c1425] divide-y divide-slate-800/70">
        {ITEMS.map((item) => (
          <div key={item.q} className="p-5">
            <h2 className="text-sm font-semibold text-white">{item.q}</h2>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">{item.a}</p>
          </div>
        ))}
      </div>
    </div>
  );
};
