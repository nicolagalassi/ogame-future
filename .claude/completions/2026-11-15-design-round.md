# 2026-11-15 Giro di design (0.3.85)

- impeccable audit su tutta l'interfaccia + Emil Kowalski + frontend-design + shadcn (solo riferimento) + animate.
- `STATE_COLORS` / `PAGE_TOKENS` in `core/sheet.ts`: un valore per ciano, verde ok (distinto dal deuterio), ambra, rosso.
- Finestre: apertura 200ms ease-out forte, chiusura istantanea, reduced-motion = solo dissolvenza. Pressione scale(0.97). Focus 2px.
- Diario: interruttore al posto della checkbox. Dashboard: chip «stimato» quieti.
- 0.3.86: 197 colori fissi → token (WINDOW_TOKENS sulle radici di ogni foglio, mai su body); Piano «mancano» in ambra. Restano ~390 hex unici (sfumature, rarità, bottoni).
